import { useState } from "react";
import { safeLink } from "@shared/profile";
import { ExpandableText } from "@/components/expandable-text";
import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Briefcase,
  GraduationCap,
  Code,
  Award,
  Mail,
  ExternalLink,
  FileText,
  Eye,
  Download,
  ArrowLeft,
  User,
} from "lucide-react";

export interface PublicProfileData {
  phone?: string;
  location?: string;
  title?: string;
  website?: string;
  github?: string;
  linkedin?: string;
  name?: string;
  email?: string;
  bio?: string;
  photoUrl?: string;
  cvUrl?: string;
  shareSlug?: string;
  education: Array<{
    id: string;
    specialization?: string;
    degree: string;
    university: string;
    duration: string;
  }>;
  projects: Array<{
    id: string;
    name: string;
    description: string;
    link: string;
    duration: string;
  }>;
  skills: Array<{
    id: string;
    name: string;
    proficiency: string;
  }>;
  experiences: Array<{
    id: string;
    role: string;
    company: string;
    duration: string;
    description: string;
  }>;
}

export default function PublicProfilePage() {
  const [, params] = useRoute("/profile/share/:shareSlug");
  const shareSlug = params?.shareSlug;

  const {
    data: profile,
    isLoading,
    error,
    refetch,
  } = useQuery<PublicProfileData>({
    queryKey: [`/api/profile/share/${shareSlug}`],
    enabled: !!shareSlug,
    staleTime: 0,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <User className="h-14 w-14 text-slate-300 mb-4" />
        <h1 className="text-2xl font-bold text-slate-900">Profile Not Found</h1>
        <p className="text-slate-600 mt-2 mb-6">
          This shared profile link may be invalid or no longer available.
        </p>
        <Button onClick={() => refetch()}>Retry</Button>
        <Link href="/">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Button>
        </Link>
      </div>
    );
  }

  return <Preview profile={profile} shared />;
}

export function Preview({ profile, shared = false }: { profile: PublicProfileData; shared?: boolean }) {
  const [viewResume, setViewResume] = useState(false);
  const cvUrl = profile.cvUrl?.startsWith("/uploads/") ? profile.cvUrl : "";
  const isPdf = /\.pdf$/i.test(cvUrl);
  return (
    <div className="break-words min-w-0 bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {shared && (
          <div className="flex items-center justify-between">
            <Link href="/profile">
              <Button variant="ghost" size="sm" className="text-slate-600 hover:text-slate-900">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Builder
              </Button>
            </Link>
            <Badge variant="secondary" className="text-xs">
              Public Profile
            </Badge>
          </div>
        )}

        {/* Hero Card */}
        <Card className="overflow-hidden border-slate-200 shadow-sm">
          <div className="h-24 bg-gradient-to-r from-blue-600 to-indigo-600" />
          <CardContent className="pt-0 pb-6 px-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10">
              <div className="flex flex-col sm:flex-row sm:items-end gap-4 min-w-0">
                <div className="shrink-0 h-24 w-24 rounded-full border-4 border-white bg-slate-200 overflow-hidden shadow-md flex items-center justify-center">
                  {profile.photoUrl ? (
                    <img
                      src={profile.photoUrl}
                      alt={profile.name || "Profile"}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-10 w-10 text-slate-400" />
                  )}
                </div>
                <div className="pt-3 pb-1 min-w-0">
                  <h1 className="text-2xl font-bold text-slate-900">
                    {profile.name || "Name not added"}
                  </h1>
                  <p>{profile.title}</p>
                  {profile.email && (
                    <p className="text-sm text-slate-600 flex items-center gap-1.5 mt-0.5">
                      <Mail className="h-3.5 w-3.5" />
                      {profile.email}
                    </p>
                  )}
                </div>
              </div>

              {cvUrl && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => setViewResume(true)}
                  >
                    <Eye className="h-4 w-4" />
                    View Resume
                  </Button>
                  <a href={cvUrl} target="_blank" rel="noopener noreferrer" download>
                    <Button variant="outline" size="sm" className="gap-2">
                      <Download className="h-4 w-4" />
                      Download Resume / CV
                    </Button>
                  </a>
                </div>
              )}
            </div>

            <p>{[profile.phone, profile.location].filter(Boolean).join(" · ")}</p>
            <div className="flex gap-4 flex-wrap">
              {(["website", "github", "linkedin"] as const).map(
                (k) =>
                  safeLink(profile[k]) && (
                    <a
                      key={k}
                      className="capitalize text-blue-700 underline"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={safeLink(profile[k])}
                    >
                      {k}
                    </a>
                  ),
              )}
            </div>
            <ExpandableText text={profile.bio || "No bio added yet."} limit={50} />
          </CardContent>
        </Card>

        {!shared &&
          [profile.education, profile.projects, profile.skills, profile.experiences].every(
            (rows) => !rows.length,
          ) && <p>Add education, projects, skills or experience in Edit Profile.</p>}
        {/* Experience */}
        {profile.experiences?.length > 0 && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Briefcase className="h-5 w-5 text-primary" />
                Work Experience
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {profile.experiences.map((exp) => (
                <div key={exp.id} className="border-l-2 border-blue-200 pl-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{exp.role || "Role"}</h3>
                    {exp.duration && <span className="text-xs text-slate-500">{exp.duration}</span>}
                  </div>
                  {exp.company && <p className="text-sm text-slate-600">{exp.company}</p>}
                  {exp.description && <ExpandableText text={exp.description} limit={50} />}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Education */}
        {profile.education?.length > 0 && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <GraduationCap className="h-5 w-5 text-primary" />
                Education
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {profile.education.map((edu) => (
                <div
                  key={edu.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 border-b last:border-b-0 pb-3 last:pb-0"
                >
                  <div>
                    <h3 className="font-semibold text-slate-900">{edu.degree || "Degree"}</h3>
                    <p className="text-sm text-slate-600">
                      {[edu.university, edu.specialization].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {edu.duration && <span className="text-xs text-slate-500">{edu.duration}</span>}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Projects */}
        {profile.projects?.length > 0 && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Code className="h-5 w-5 text-primary" />
                Projects
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profile.projects.map((proj) => (
                <div key={proj.id} className="border border-slate-200 rounded-lg p-4 bg-white">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-semibold text-slate-900">{proj.name || "Project"}</h3>
                    {safeLink(proj.link) && (
                      <a
                        href={safeLink(proj.link)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Visit ${proj.name || "project"} project link`}
                        className="text-blue-700 underline flex items-center gap-1 text-xs shrink-0"
                      >
                        Visit <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {proj.duration && <p className="text-xs text-slate-500 mt-0.5">{proj.duration}</p>}
                  {proj.description && <ExpandableText text={proj.description} limit={50} />}
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Resume / CV */}
        {cvUrl && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-5 w-5 text-primary" />
                Resume / CV
              </CardTitle>
              <div className="flex flex-wrap gap-2">
                {isPdf && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setViewResume(true)}
                  >
                    <Eye className="h-4 w-4" />
                    Full Preview
                  </Button>
                )}
                <a href={cvUrl} target="_blank" rel="noopener noreferrer" download>
                  <Button size="sm" className="gap-1.5">
                    <Download className="h-4 w-4" />
                    Download Resume / CV
                  </Button>
                </a>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-600">
                File: <span className="font-medium text-slate-900">{cvUrl.split("/").pop()}</span>
              </p>
            </CardContent>
          </Card>
        )}

        {/* Skills */}
        {profile.skills?.length > 0 && (
          <Card className="border-slate-200 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Award className="h-5 w-5 text-primary" />
                Skills
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <Badge key={skill.id} variant="outline" className="px-3 py-1 text-sm">
                  {skill.name}
                  {skill.proficiency ? ` · ${skill.proficiency}` : ""}
                </Badge>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
      {cvUrl && viewResume && (
        <Dialog open onOpenChange={(open) => !open && setViewResume(false)}>
          <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[90vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Resume / CV Preview
              </DialogTitle>
              <DialogDescription>
                {isPdf
                  ? "Previewing your uploaded PDF resume."
                  : "Inline preview is only supported for PDF files. Use Download to open this document."}
              </DialogDescription>
            </DialogHeader>
            {isPdf ? (
              <iframe
                title="Resume Preview"
                src={cvUrl + "?inline=1"}
                className="w-full h-[65vh] rounded border bg-slate-100"
              />
            ) : (
              <div className="py-8 text-center text-sm text-slate-600">
                Browser preview is not available for DOC/DOCX files.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              {isPdf && (
                <a href={cvUrl + "?inline=1"} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <ExternalLink className="h-4 w-4" />
                    Open in New Tab
                  </Button>
                </a>
              )}
              <a href={cvUrl} target="_blank" rel="noopener noreferrer" download>
                <Button size="sm" className="gap-1.5">
                  <Download className="h-4 w-4" />
                  Download
                </Button>
              </a>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
