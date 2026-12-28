import { ZodError } from "zod";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, Trash2, Share, FileText, User, CheckCircle2, Eye, Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PhotoUpload, CVUpload } from "@/components/file-upload";
import { CreditTopupModal, useBalance } from "@/components/modals/credit-topup-modal";
import { ShareProfileModal } from "@/components/modals/share-profile-modal";
import { RecordFields, type Row } from "@/components/record-fields";
import { useToast } from "@/hooks/use-toast";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient, RequestError } from "@/lib/queryClient";
import {
  COUNTRY_CODES,
  MAX_DESCRIPTION_WORDS,
  countWords,
  formatPhone,
  limitWords,
  parsePhone,
  sections,
  personalSchema,
  PROFILE_SAVE_COST,
  type Section,
} from "@shared/profile";
import {
  hasChanges,
  rowKey,
  sectionPayload,
  startDraft,
  visibleRows,
  type Draft,
} from "@/lib/section-draft";
import { Preview, type PublicProfileData } from "./public-profile-page";

const titles = {
  education: "Education",
  projects: "Projects",
  skills: "Skills",
  experiences: "Work Experience",
  profile: "Personal Information",
};
type Key = Section | "profile";

function validateProfile(data: PublicProfileData) {
  if (
    !data ||
    typeof data.email !== "string" ||
    sections.some((key) => !Array.isArray(data[key]) || data[key].some((row) => !row?.id))
  )
    throw Error("Incomplete profile response. Please retry.");
  return data;
}
const personalFieldsMeta: Array<{
  key: keyof typeof personalSchema.shape;
  label: string;
  required?: boolean;
  type?: string;
  placeholder?: string;
}> = [
  { key: "name", label: "Full name", required: true, placeholder: "e.g. Priya Sharma" },
  { key: "email", label: "Email", required: true, type: "email", placeholder: "you@example.com" },
  { key: "title", label: "Professional title", placeholder: "e.g. Senior Software Engineer" },
  { key: "phone", label: "Phone", required: true, placeholder: "10-digit mobile number" },
  { key: "location", label: "Location", placeholder: "e.g. Bengaluru, India" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
  { key: "github", label: "GitHub", placeholder: "https://github.com/username" },
  { key: "website", label: "Website", placeholder: "https://yourportfolio.com" },
];
function getPersonalFieldError(key: keyof typeof personalSchema.shape, value: string): string | null {
  const schema = personalSchema.shape[key];
  if (!schema) return null;
  const res = schema.safeParse(value);
  return res.success ? null : res.error.issues[0]?.message || "Invalid value";
}
function recordLabel(key: Section, row: Row) {
  const parts =
    key === "education"
      ? [row.degree, row.university, row.duration]
      : key === "experiences"
        ? [row.role, row.company, row.duration]
        : key === "projects"
          ? [row.name, row.link]
          : [row.name, row.proficiency];
  return parts.filter(Boolean).join(" · ") || titles[key] + " " + row.id;
}

export default function ProfileBuilderPage() {
  const { user, logoutMutation } = useAuth();
  const [path, go] = useLocation();
  const edit = path === "/profile/edit";
  const { toast } = useToast();
  const profileKey = ["/api/profile", user!.id];
  const profile = useQuery<PublicProfileData>({
    queryKey: profileKey,
    enabled: !!user,
    staleTime: 0,
    refetchOnMount: "always",
    select: validateProfile,
  });
  const balance = useBalance();
  const [drafts, setDrafts] = useState<Partial<Record<Section, Draft>>>({});
  const [sectionErrors, setSectionErrors] = useState<Partial<Record<Section, string>>>({});
  const [patch, setPatch] = useState<Row>({});
  const originalPersonal = useRef<Row>({});
  const [conflict, setConflict] = useState<Key | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [busy, setBusy] = useState("");
  const [cvFileName, setCvFileName] = useState("");
  const [previewCv, setPreviewCv] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [billing, setBilling] = useState(false);
  const [share, setShare] = useState("");
  const [error, setError] = useState("");
  const retries = useRef(new Map<Key, { body: string; id: string }>());
  const locked = useRef(false);
  const dirty = Object.keys(patch).length > 0 || sections.some((key) => !!drafts[key]);
  const canLeave = useUnsavedChanges(dirty && !logoutMutation.isPending, !!busy);
  const data = profile.data;
  if (profile.isLoading || (profile.isFetching && !profile.isFetchedAfterMount && !dirty))
    return (
      <p role="status" className="p-10">
        Loading profile…
      </p>
    );
  if (!data || profile.error)
    return (
      <main className="p-10">
        <p role="alert">Could not load your profile. {profile.error?.message}</p>
        <Button
          onClick={() => {
            profile.refetch();
          }}
        >
          Retry
        </Button>
      </main>
    );
  const info = balance.data;
  const personal: Row = { ...data, ...patch };
  function changePersonal(field: string, value: string) {
    if (!Object.hasOwn(originalPersonal.current, field))
      originalPersonal.current[field] = (data as Row)[field] ?? null;
    if (value === (originalPersonal.current[field] ?? "")) {
      delete originalPersonal.current[field];
      setPatch((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    } else setPatch((prev) => ({ ...prev, [field]: value }));
  }
  function sectionDraft(key: Section): Draft {
    return drafts[key] || startDraft(data![key]);
  }
  function stage(key: Section, draft: Draft) {
    setDrafts((prev) => ({ ...prev, [key]: hasChanges(key, draft) ? draft : undefined }));
    setSectionErrors((prev) => ({ ...prev, [key]: undefined }));
  }
  function report(e: unknown, key?: Key) {
    const message =
      e instanceof ZodError
        ? e.issues[0].path.join(".") + " · " + e.issues[0].message
        : e instanceof Error
          ? e.message
          : "Request failed. Please try again.";
    if (key && key !== "profile") setSectionErrors((prev) => ({ ...prev, [key]: message }));
    else setError(message);
    toast({ title: message, variant: "destructive" });
  }
  async function save(key: Key) {
    if (locked.current || busy) return;
    if (key === "profile" ? !Object.keys(patch).length : !drafts[key]) return;
    const removals = key === "profile" ? [] : sectionDraft(key).deleted;
    if (key !== "profile" && removals.length > 1) {
      const names = sectionDraft(key)
        .rows.filter((row) => removals.includes(row.id))
        .map((row) => recordLabel(key, row));
      if (
        !confirm(
          `Remove all ${removals.length} selected entries from ${titles[key]}?\n\n${names.join("\n")}`,
        )
      )
        return;
    }
    if (key === "profile" && !String(personal.phone || "").trim()) {
      setPhoneTouched(true);
      report(new Error("Phone number is required"), "profile");
      return;
    }
    locked.current = true;
    setBusy(key);
    if (key !== "profile") setSectionErrors((prev) => ({ ...prev, [key]: undefined }));
    setError("");
    try {
      const body =
        key === "profile"
          ? { ...personalSchema.parse(patch), expected: originalPersonal.current }
          : sectionPayload(key, sectionDraft(key), titles[key]);
      const serialized = JSON.stringify(body);
      if (retries.current.get(key)?.body !== serialized)
        retries.current.set(key, { body: serialized, id: crypto.randomUUID() });
      const res = await apiRequest("PUT", "/api/" + key, body, retries.current.get(key)!.id);
      const saved = await res.json();
      validateProfile(saved.profile);
      if (!mounted.current) {
        await queryClient.invalidateQueries({ queryKey: profileKey });
        await queryClient.invalidateQueries({ queryKey: ["/api/credits", user!.id] });
        return;
      }
      await Promise.all([
        queryClient.cancelQueries({ queryKey: profileKey }),
        queryClient.cancelQueries({ queryKey: ["/api/credits", user!.id] }),
      ]);
      queryClient.setQueryData(profileKey, saved.profile);
      queryClient.setQueryData(["/api/credits", user!.id], saved.balance);
      retries.current.delete(key);
      if (key === conflict) setConflict(null);
      if (key === "profile") {
        originalPersonal.current = {};
        setPatch({});
      } else setDrafts((prev) => ({ ...prev, [key]: undefined }));
      toast({
        title: titles[key] + " saved",
        description: saved.balance.creditsRemaining + " credits remaining",
      });
    } catch (e) {
      if (key !== "profile" && removals.length) {
        // Keep the complete draft, but never carry a failed removal into a later save.
        stage(key, { ...sectionDraft(key), deleted: [] });
      }
      if (e instanceof RequestError && e.code === "STALE") setConflict(key);
      if (e instanceof RequestError && ["CREDITS", "PLAN"].includes(e.code || "")) {
        await balance.refetch();
        setBilling(true);
      }
      report(
        removals.length
          ? new Error(
              "Could not confirm removal from " +
                titles[key] +
                ". Restored the entries in your draft. " +
                (e instanceof Error ? e.message : "Please retry."),
            )
          : e,
        key,
      );
    } finally {
      locked.current = false;
      setBusy("");
    }
  }
  async function upload(file: File, kind: "photo" | "cv") {
    setBusy("upload");
    setError("");
    try {
      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(Error("Could not read file"));
        reader.readAsDataURL(file);
      });
      const { url } = await (
        await apiRequest("POST", "/api/upload", { filename: file.name, kind, dataBase64 })
      ).json();
      changePersonal(kind + "Url", url);
      if (kind === "cv") setCvFileName(file.name);
      toast({ title: "File ready. Save Personal Information to apply it." });
    } catch (e) {
      report(e);
    } finally {
      setBusy("");
    }
  }
  async function publish() {
    setBusy("share");
    try {
      const { shareSlug } = await (await apiRequest("POST", "/api/profile/share", {})).json();
      setShare(location.origin + "/profile/share/" + shareSlug);
      toast({
        title: "Public share link ready",
        description:
          "Anyone with the link can view your saved profile, including email, photo, and CV.",
      });
    } catch (e) {
      report(e);
    } finally {
      setBusy("");
    }
  }
  const completion = Math.round(
    (100 *
      [
        data.name,
        data.email,
        data.bio,
        data.photoUrl,
        ...sections.map((k) => data[k].length),
      ].filter(Boolean).length) /
      8,
  );
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white shadow-sm">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center gap-3 p-4">
          <a href="/" className="text-primary font-bold text-2xl mr-auto">
            Canar
          </a>
          <Button
            variant="outline"
            disabled={!!busy}
            onClick={() => {
              const target = edit ? "/profile" : "/profile/edit";
              if (canLeave(() => go(target))) go(target);
            }}
          >
            {edit ? "Preview" : "Edit Profile"}
          </Button>
          <Button
            variant="outline"
            disabled={!!busy}
            onClick={() => {
              if (canLeave(() => go("/subscription"))) go("/subscription");
            }}
          >
            {info?.planType || "Plans"}
          </Button>
          <Button
            variant="ghost"
            disabled={!!busy || logoutMutation.isPending}
            onClick={() => {
              if (canLeave(() => logoutMutation.mutate())) logoutMutation.mutate();
            }}
          >
            Log out
          </Button>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold mr-auto">{edit ? "Edit Profile" : "My Profile"}</h1>
          {balance.error ? (
            <Button variant="outline" onClick={() => balance.refetch()}>
              Retry loading credits
            </Button>
          ) : !info ? (
            <span role="status">Loading credits…</span>
          ) : (
            <span className="rounded-full bg-blue-100 text-blue-900 px-4 py-2">
              {info.creditsRemaining} credits
            </span>
          )}
          <Button disabled={!!busy || !info || balance.isError} onClick={() => setBilling(true)}>
            {info?.hasSubscription ? "Buy Credits" : "Choose a plan"}
          </Button>
          <Button variant="outline" disabled={!!busy} onClick={publish}>
            <Share className="w-4 mr-2" />
            Share
          </Button>
          <Button
            variant="outline"
            disabled={!!busy}
            onClick={() =>
              import("@/lib/pdf-generator").then((m) => m.generateProfilePDF(data)).catch(report)
            }
          >
            <FileText className="w-4 mr-2" />
            Export PDF
          </Button>
        </div>
        {info?.demo && (
          <p className="text-sm text-slate-600 mt-3">Demo subscription · {info.status}</p>
        )}
        {error && (
          <p role="alert" className="text-red-700 mt-3 break-words">
            {error}
          </p>
        )}
        {conflict && (
          <Button
            variant="outline"
            disabled={!!busy}
            onClick={async () => {
              if (
                !confirm(
                  "Discard your unsaved changes to " + titles[conflict] + " and load saved values?",
                )
              )
                return;
              setBusy("reload");
              const result = await profile.refetch();
              setBusy("");
              if (result.isError) return;
              if (conflict === "profile") {
                originalPersonal.current = {};
                setPatch({});
              } else {
                setDrafts((prev) => ({ ...prev, [conflict]: undefined }));
                setSectionErrors((prev) => ({ ...prev, [conflict]: undefined }));
              }
              retries.current.delete(conflict);
              setConflict(null);
              setError("");
            }}
          >
            Reload saved {titles[conflict]}
          </Button>
        )}
        {!edit ? (
          <Preview profile={data} />
        ) : (
          <>
            <p className="text-slate-600 my-4">
              Save each changed section for {PROFILE_SAVE_COST} credits. Deletions alone are free. Share and PDF use
              the saved version.
            </p>
            <div className="grid lg:grid-cols-[minmax(0,1fr)_275px] gap-6 items-start">
              <fieldset disabled={!!busy} className="space-y-6 min-w-0">
                <Card className="p-5 space-y-5">
                  <h2 className="text-xl font-semibold">{titles.profile}</h2>
                  <PhotoUpload
                    onUpload={(file) => upload(file, "photo")}
                    currentPhoto={personal.photoUrl}
                    disabled={!!busy}
                  />
                  <div className="grid sm:grid-cols-2 gap-4">
                    {personalFieldsMeta.map(({ key: k, label, required, type, placeholder }) => {
                      const val = String(personal[k] || "");
                      const showErr =
                        Object.hasOwn(patch, k) || !!val || (k === "phone" && phoneTouched);
                      const fieldErr = showErr ? getPersonalFieldError(k, val) : null;
                      if (k === "phone") {
                        const { countryCode, localNumber } = parsePhone(val);
                        const countrySpec = COUNTRY_CODES.find((c) => c.code === countryCode);
                        const maxDigits = countrySpec?.maxDigits ?? 10;
                        return (
                          <div key={k}>
                            <div className="flex items-baseline gap-1 mb-1">
                              <label htmlFor="personal-phone" className="text-sm font-medium text-slate-700">
                                {label}
                              </label>
                              <span aria-hidden="true" className="text-red-500 text-xs">
                                *
                              </span>
                            </div>
                            <div className="flex gap-2">
                              <select
                                aria-label="Country code"
                                className="h-10 rounded-md border border-input bg-white px-2 text-sm shrink-0"
                                value={countryCode}
                                onChange={(e) => {
                                  const nextSpec = COUNTRY_CODES.find((c) => c.code === e.target.value);
                                  const nextMax = nextSpec?.maxDigits ?? 10;
                                  changePersonal(
                                    "phone",
                                    formatPhone(e.target.value, localNumber.slice(0, nextMax)),
                                  );
                                }}
                              >
                                {COUNTRY_CODES.map((c) => (
                                  <option key={c.code} value={c.code}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                              <Input
                                id="personal-phone"
                                type="tel"
                                inputMode="numeric"
                                maxLength={maxDigits}
                                placeholder={placeholder}
                                value={localNumber}
                                aria-invalid={!!fieldErr}
                                className={fieldErr ? "border-red-500 focus-visible:ring-red-500" : undefined}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, "").slice(0, maxDigits);
                                  changePersonal("phone", formatPhone(countryCode, digits));
                                }}
                              />
                            </div>
                            {fieldErr && (
                              <p role="alert" className="text-xs text-red-600 mt-1">
                                {fieldErr}
                              </p>
                            )}
                          </div>
                        );
                      }
                      return (
                        <div key={k}>
                          <div className="flex items-baseline gap-1 mb-1">
                            <label htmlFor={"personal-" + k} className="text-sm font-medium text-slate-700">
                              {label}
                            </label>
                            {required ? (
                              <span aria-hidden="true" className="text-red-500 text-xs">
                                *
                              </span>
                            ) : (
                              <span aria-hidden="true" className="text-slate-400 text-xs">
                                (Optional)
                              </span>
                            )}
                          </div>
                          <Input
                            id={"personal-" + k}
                            type={type || "text"}
                            placeholder={placeholder}
                            value={val}
                            aria-invalid={!!fieldErr}
                            className={fieldErr ? "border-red-500 focus-visible:ring-red-500" : undefined}
                            onChange={(e) => {
                              const next =
                                k === "name"
                                  ? e.target.value.replace(/[^A-Za-z\s]/g, "")
                                  : e.target.value;
                              changePersonal(k, next);
                            }}
                          />
                          {fieldErr && (
                            <p role="alert" className="text-xs text-red-600 mt-1">
                              {fieldErr}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="block">
                    <div className="flex items-baseline gap-1 mb-1">
                      <label htmlFor="professional-bio" className="text-sm font-medium text-slate-700">
                        Professional bio
                      </label>
                      <span aria-hidden="true" className="text-slate-400 text-xs">
                        (Optional)
                      </span>
                    </div>
                    <Textarea
                      id="professional-bio"
                      aria-label="Professional bio"
                      rows={5}
                      aria-invalid={countWords(personal.bio || "") > MAX_DESCRIPTION_WORDS}
                      className={
                        countWords(personal.bio || "") >= MAX_DESCRIPTION_WORDS
                          ? "border-red-500 focus-visible:ring-red-500"
                          : undefined
                      }
                      value={personal.bio || ""}
                      onChange={(e) => changePersonal("bio", limitWords(e.target.value))}
                    />
                    <span
                      className={
                        countWords(personal.bio || "") >= MAX_DESCRIPTION_WORDS
                          ? "text-xs text-red-600 block mt-1"
                          : "text-xs text-slate-500 block mt-1"
                      }
                    >
                      {countWords(personal.bio || "")} / {MAX_DESCRIPTION_WORDS} words
                    </span>
                    {countWords(personal.bio || "") > MAX_DESCRIPTION_WORDS && (
                      <span role="alert" className="text-xs text-red-600 block mt-1">
                        Maximum {MAX_DESCRIPTION_WORDS} words.
                      </span>
                    )}
                  </div>
                  <CVUpload disabled={!!busy} onUpload={(file) => upload(file, "cv")} />
                  {personal.cvUrl?.startsWith("/uploads/") && (
                    <div className="space-y-2 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-900">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                          <span className="truncate font-medium">
                            Current Resume: {cvFileName || personal.cvUrl.split("/").pop()}
                          </span>
                          {Object.hasOwn(patch, "cvUrl") && (
                            <span className="text-xs text-amber-700 shrink-0">
                              (Save Personal Information to apply)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {/\.pdf$/i.test(personal.cvUrl) && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 bg-white"
                              onClick={() => setPreviewCv(true)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Preview Resume
                            </Button>
                          )}
                          <a href={personal.cvUrl} download>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-7 gap-1 bg-white"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download CV
                            </Button>
                          </a>
                        </div>
                      </div>
                    </div>
                  )}
                  <Button
                    disabled={!Object.keys(patch).length || !!busy}
                    aria-busy={busy === "profile"}
                    onClick={() => save("profile")}
                  >
                    {busy === "profile" ? "Saving…" : "Save Personal Information"}
                  </Button>
                </Card>
                {sections.map((key) => {
                  const draft = sectionDraft(key);
                  const rows = visibleRows(draft);
                  const touched = !!drafts[key];
                  return (
                    <Card key={key} className="p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h2 className="text-xl font-semibold">{titles[key]}</h2>
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={"Add " + titles[key]}
                          onClick={() =>
                            stage(key, {
                              ...draft,
                              rows: [...draft.rows, { localId: crypto.randomUUID() }],
                            })
                          }
                        >
                          <Plus className="w-4 mr-1" />
                          Add
                        </Button>
                      </div>
                      {!rows.length && !draft.deleted.length && (
                        <p className="text-slate-500">No entries yet.</p>
                      )}
                      {rows.map((row, i) => {
                        const id = rowKey(row);
                        function change(values: Row) {
                          stage(key, {
                            ...draft,
                            rows: draft.rows.map((r) =>
                              rowKey(r) === id ? { ...r, ...values } : r,
                            ),
                          });
                        }
                        function remove() {
                          if (!row.id) {
                            stage(key, {
                              ...draft,
                              rows: draft.rows.filter((r) => rowKey(r) !== id),
                            });
                            return;
                          }
                          if (
                            !confirm(
                              "Remove “" +
                                recordLabel(key, row) +
                                "” when you save " +
                                titles[key] +
                                "?",
                            )
                          )
                            return;
                          stage(key, { ...draft, deleted: [...draft.deleted, row.id] });
                        }
                        return (
                          <div key={id} className="p-4 bg-slate-50 rounded-lg border">
                            <div className="flex justify-between items-center mb-2">
                              <h3 className="text-sm font-semibold">
                                {titles[key]} · {i + 1}
                              </h3>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={"Remove " + titles[key] + " " + (i + 1)}
                                onClick={remove}
                              >
                                <Trash2 className="w-4 text-red-700" />
                              </Button>
                            </div>
                            <div className="grid sm:grid-cols-2 gap-4">
                              <RecordFields section={key} row={row} rows={rows} change={change} />
                            </div>
                          </div>
                        );
                      })}
                      {!!draft.deleted.length && (
                        <p role="status" className="break-words">
                          {draft.deleted.length} pending removal ·{" "}
                          {draft.rows
                            .filter((row) => draft.deleted.includes(row.id))
                            .map((row) => recordLabel(key, row))
                            .join(", ")}{" "}
                          <button
                            className="underline"
                            onClick={() => stage(key, { ...draft, deleted: [] })}
                          >
                            Undo removals
                          </button>
                        </p>
                      )}
                      {sectionErrors[key] && (
                        <p role="alert" className="text-red-700 break-words">
                          {sectionErrors[key]}
                        </p>
                      )}
                      <Button
                        disabled={!touched || !!busy}
                        aria-busy={busy === key}
                        onClick={() => save(key)}
                      >
                        {busy === key ? "Saving…" : "Save " + titles[key]}
                      </Button>
                    </Card>
                  );
                })}
              </fieldset>
              <Card className="p-5 space-y-4 break-words min-w-0">
                {data.photoUrl ? (
                  <img
                    className="w-20 h-20 rounded-full object-cover"
                    src={data.photoUrl}
                    alt="Profile"
                  />
                ) : (
                  <User className="w-12 h-12 text-slate-400" />
                )}
                <h2 className="font-semibold text-lg">{data.name || "Name not added"}</h2>
                <p>{data.email}</p>
                <p>Profile completion · {completion}%</p>
                <div className="bg-slate-100 rounded">
                  <div className="bg-primary rounded h-2" style={{ width: completion + "%" }} />
                </div>
                {sections.map((k) => (
                  <p key={k} className="flex justify-between">
                    {titles[k]}
                    <span>{data[k].length}</span>
                  </p>
                ))}
              </Card>
            </div>
          </>
        )}
      </main>
      {billing && <CreditTopupModal onClose={() => setBilling(false)} />}
      <ShareProfileModal open={!!share} onClose={() => setShare("")} shareUrl={share} />
      {previewCv && personal.cvUrl?.startsWith("/uploads/") && (
        <Dialog open onOpenChange={(open) => !open && setPreviewCv(false)}>
          <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Resume / CV Preview
              </DialogTitle>
              <DialogDescription>
                {cvFileName || personal.cvUrl.split("/").pop()}
              </DialogDescription>
            </DialogHeader>
            <iframe
              title="Resume Full Preview"
              src={personal.cvUrl + "?inline=1"}
              className="w-full h-[65vh] rounded border bg-slate-100"
            />
            <div className="flex justify-end gap-2 pt-2">
              <a href={personal.cvUrl} download>
                <Button size="sm" className="gap-1.5">
                  <Download className="h-4 w-4" />
                  Download CV
                </Button>
              </a>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
