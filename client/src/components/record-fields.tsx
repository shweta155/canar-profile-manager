import { useState, useId, useRef } from "react";
import { ChevronDown, Calendar } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CGPA_SCALES,
  EMPLOYMENT_TYPES,
  MAX_DESCRIPTION_WORDS,
  PROFICIENCY_LEVELS,
  countWords,
  hasDuplicateTechnologies,
  isValidDateString,
  isValidGitHubRepoUrl,
  limitWords,
  normalize,
  records,
  safeLink,
  todayIsoDate,
  type Section,
} from "@shared/profile";

const degrees =
  "High School / 10th|Higher Secondary / 12th|Diploma|ITI|B.A.|B.Sc.|B.Com.|BCA|BBA|B.E.|B.Tech.|B.Ed.|B.Pharm.|LLB|MBBS|BHMS|BAMS|BDS|M.A.|M.Sc.|M.Com.|MCA|MBA|M.E.|M.Tech.|M.Ed.|M.Pharm.|LLM|M.Phil.|Ph.D.|Other".split(
    "|",
  );
const skills = [
  "React",
  "React.js",
  "React Native",
  "React Router",
  "React Hooks",
  "React Query",
  "React Testing Library",
  "JavaScript",
  "Java",
  "Python",
  "TypeScript",
  "C++",
  "C#",
  "Go",
  "Rust",
  "PHP",
  "Kotlin",
  "Swift",
  "Ruby",
  "HTML",
  "CSS",
  "SQL",
  "Angular",
  "Vue.js",
  "Django",
  "Next.js",
  "Node.js",
  "Express",
  "Spring Boot",
  "Tailwind CSS",
  "Flutter",
  "GraphQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "SQLite",
  "AWS",
  "Microsoft Azure",
  "Google Cloud",
  "Docker",
  "Kubernetes",
  "Git",
  "Jenkins",
  "CI/CD",
  "Terraform",
  "Linux",
  "Jest",
  "Playwright",
  "Cypress",
  "Selenium",
  "Testing",
  "Quality Assurance",
  "Machine Learning",
  "Artificial Intelligence",
  "Deep Learning",
  "PyTorch",
  "TensorFlow",
  "Data Analysis",
  "Excel",
  "Power BI",
  "Business Analysis",
  "Project Management",
  "Sales",
  "Marketing",
  "Leadership",
  "Teamwork",
  "Communication",
  "Public Speaking",
  "Creative Writing",
  "Copywriting",
  "Design",
  "Figma",
  "Problem Solving",
  "Time Management",
  "Recruiting",
  "Negotiation",
];
export type Row = Record<string, any>;
type Change = (data: Row) => void;

const selectStyle =
  "appearance-none block h-10 w-full rounded-md border border-input pl-3 pr-8 bg-white text-sm";
const errorSelectStyle =
  "appearance-none block h-10 w-full rounded-md border border-red-500 pl-3 pr-8 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500";
const invalidInputClass = "border-red-500 focus-visible:ring-red-500";

function FieldLabel({
  htmlFor,
  label,
  required = false,
}: {
  htmlFor?: string;
  label: string;
  required?: boolean;
}) {
  return (
    <div className="flex items-baseline gap-1 mb-1">
      <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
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
  );
}

function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs text-red-600 mt-1">
      {message}
    </p>
  );
}

function Combo({
  label,
  value,
  options,
  choose,
  required = false,
  error,
  onTouch,
}: {
  label: string;
  value: string;
  options: string[];
  choose: (v: string) => void;
  required?: boolean;
  error?: string | null;
  onTouch?: () => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, focus] = useState(-1);
  const query = normalize(value).replaceAll(".", "");
  const score = (s: string) => {
    const normalized = normalize(s).replaceAll(".", "");
    const index = normalized.indexOf(query);
    return index < 0 ? Number.POSITIVE_INFINITY : (index === 0 ? 0 : 1) * 1000 + index;
  };
  const matches = options
    .filter((x) => score(x) !== Number.POSITIVE_INFINITY)
    .sort((a, b) => score(a) - score(b) || a.localeCompare(b));
  function select(val: string) {
    choose(val);
    setOpen(false);
    focus(-1);
    onTouch?.();
  }
  return (
    <div className="relative">
      <FieldLabel htmlFor={id} label={label} required={required} />
      <Input
        id={id}
        value={value}
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={id + "list"}
        aria-activedescendant={open && active >= 0 ? id + active : undefined}
        aria-invalid={!!error}
        className={error ? invalidInputClass : undefined}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          onTouch?.();
        }}
        onChange={(e) => {
          choose(e.target.value);
          setOpen(true);
          focus(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (open && e.key === "Enter" && matches[active]) {
            e.preventDefault();
            select(matches[active]);
          }
          if (matches.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            setOpen(true);
            const i = (active + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
            focus(i);
            requestAnimationFrame(() =>
              document.getElementById(id + i)?.scrollIntoView({ block: "nearest" }),
            );
          }
        }}
      />
      <FieldError message={error} />
      {open && (
        <ul
          id={id + "list"}
          role="listbox"
          className="mt-1 max-h-48 overflow-y-auto w-full bg-white shadow-lg border rounded z-10"
        >
          {matches.map((option, i) => (
            <li
              role="option"
              id={id + i}
              key={option}
              aria-selected={active === i}
              className={
                "cursor-pointer px-3 py-2 hover:bg-blue-50 " + (active === i ? "bg-blue-100" : "")
              }
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(option)}
            >
              {option}
            </li>
          ))}
          {!matches.length && <li className="p-3">No matches. Keep your custom entry.</li>}
        </ul>
      )}
    </div>
  );
}

function Year({
  label,
  value,
  onChange,
  disabled = false,
  disabledMessage,
  min,
  required = false,
  error,
}: {
  label: string;
  value?: number;
  onChange: (v: number | null) => void;
  disabled?: boolean;
  disabledMessage?: string;
  min?: number;
  required?: boolean;
  error?: string | null;
}) {
  const id = useId();
  const last = new Date().getFullYear() + (label === "End Year" ? 10 : 0);
  return (
    <div>
      <FieldLabel htmlFor={id} label={label} required={required} />
      <div className="relative">
        <select
          id={id}
          className={
            (error ? errorSelectStyle : selectStyle) +
            (disabled ? " cursor-not-allowed bg-slate-100 text-slate-400 opacity-75" : "")
          }
          disabled={disabled}
          title={disabled ? disabledMessage : undefined}
          aria-invalid={!!error}
          value={value || ""}
          onChange={(e) => onChange(+e.target.value || null)}
        >
          <option value="">Select year</option>
          {value != null && (value < 1900 || value > last) && <option>{value}</option>}
          {Array.from({ length: last - 1899 }, (_, i) => last - i)
            .filter((year) => min == null || year >= min)
            .map((year) => (
              <option key={year}>{year}</option>
            ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"
        />
      </div>
      {disabled && disabledMessage && (
        <p className="text-xs text-slate-500 mt-1">{disabledMessage}</p>
      )}
      <FieldError message={error} />
    </div>
  );
}

function getFieldError(
  section: Section,
  row: Row,
  rows: Row[],
  key: string,
  touched: boolean,
): string | null {
  const raw = row[key];
  const str = typeof raw === "string" ? raw : "";
  const trimmed = str.trim();

  if (section === "skills") {
    if (key === "name") {
      if (!trimmed) return touched ? "Skill name is required" : null;
      if (trimmed.length > 50) return "Skill name must be at most 50 characters";
      if (rows.some((r) => r !== row && normalize(r.name) === normalize(trimmed))) {
        return "Duplicate skill (case-insensitive)";
      }
    }
    if (key === "proficiency" && trimmed) {
      if (!(PROFICIENCY_LEVELS as readonly string[]).includes(trimmed)) {
        return "Select a valid proficiency level";
      }
    }
    return null;
  }

  if (section === "education") {
    if (key === "degree") {
      if (!trimmed) return touched ? "Degree is required" : null;
      if (trimmed.length > 100) return "Degree must be at most 100 characters";
    }
    if (key === "university") {
      if (!trimmed) return touched ? "Institution name is required" : null;
      if (trimmed.length < 2) return "Institution name must be at least 2 characters";
      if (trimmed.length > 150) return "Institution name must be at most 150 characters";
    }
    if (key === "specialization" && trimmed.length > 100) {
      return "Field of study must be at most 100 characters";
    }
    if (key === "startYear") {
      if (!row.startYear) return touched ? "Start year is required" : null;
      if (row.startYear > new Date().getFullYear()) return "Start year cannot be in the future";
    }
    if (key === "endYear" && !row.pursuing) {
      if (row.endYear && row.startYear && row.endYear < row.startYear) {
        return "End year cannot be earlier than start year";
      }
    }
    if (key === "cgpa" && trimmed) {
      const num = Number(trimmed);
      const scale = Number(row.cgpaScale || "10");
      if (Number.isNaN(num) || !Number.isFinite(num) || num < 0 || num > scale) {
        return `CGPA must be between 0 and ${scale}`;
      }
    }
    if (key === "percentage" && trimmed) {
      const num = Number(trimmed);
      if (Number.isNaN(num) || !Number.isFinite(num) || num < 0 || num > 100) {
        return "Percentage must be between 0 and 100";
      }
    }
    return null;
  }

  if (section === "experiences") {
    const today = todayIsoDate();
    if (key === "role") {
      if (!trimmed) return touched ? "Job title is required" : null;
      if (trimmed.length < 2) return "Job title must be at least 2 characters";
      if (trimmed.length > 100) return "Job title must be at most 100 characters";
    }
    if (key === "company") {
      if (!trimmed) return touched ? "Company name is required" : null;
      if (trimmed.length < 2) return "Company name must be at least 2 characters";
      if (trimmed.length > 150) return "Company name must be at most 150 characters";
    }
    if (key === "employmentType" && trimmed) {
      if (!(EMPLOYMENT_TYPES as readonly string[]).includes(trimmed)) {
        return "Select a valid employment type";
      }
    }
    if (key === "location" && trimmed.length > 150) {
      return "Location must be at most 150 characters";
    }
    if (key === "startDate") {
      if (!trimmed && !row.duration?.trim()) return touched ? "Start date is required" : null;
      if (trimmed) {
        if (!isValidDateString(trimmed)) return "Enter a valid date";
        if (trimmed > today) return "Start date cannot be in the future";
      }
    }
    if (key === "endDate" && !row.currentlyWorking && trimmed) {
      if (!isValidDateString(trimmed)) return "Enter a valid date";
      if (trimmed > today) return "End date cannot be in the future";
      if (row.startDate && trimmed < row.startDate) {
        return "End date cannot be before start date";
      }
    }
    if (key === "duration" && trimmed.length > 100) {
      return "Duration must be at most 100 characters";
    }
    if (key === "description" && countWords(str) > MAX_DESCRIPTION_WORDS) {
      return `Maximum ${MAX_DESCRIPTION_WORDS} words`;
    }
    return null;
  }

  if (section === "projects") {
    if (key === "name") {
      if (!trimmed) return touched ? "Project name is required" : null;
      if (trimmed.length < 2) return "Project name must be at least 2 characters";
      if (trimmed.length > 150) return "Project name must be at most 150 characters";
    }
    if (key === "role") {
      if (!trimmed) return touched ? "Project role is required" : null;
      if (trimmed.length > 100) return "Project role must be at most 100 characters";
    }
    if (key === "technologies") {
      if (!trimmed) return touched ? "Technologies are required" : null;
      if (trimmed.length > 500) return "Technologies must be at most 500 characters";
      if (hasDuplicateTechnologies(trimmed)) return "Remove duplicate technologies";
    }
    if (key === "link" && trimmed && !safeLink(trimmed)) {
      return "Enter a valid HTTP or HTTPS URL";
    }
    if (key === "githubUrl" && trimmed && !isValidGitHubRepoUrl(trimmed)) {
      return "Enter a valid GitHub repository URL (e.g. https://github.com/user/repo)";
    }
    if (key === "startDate") {
      if (!trimmed) return touched ? "Start date is required" : null;
      if (!isValidDateString(trimmed)) return "Enter a valid date";
    }
    if (key === "endDate") {
      if (!trimmed) return touched ? "End date is required" : null;
      if (!isValidDateString(trimmed)) return "Enter a valid date";
      if (row.startDate && trimmed < row.startDate) {
        return "End date cannot be earlier than start date";
      }
    }
    if (key === "duration") {
      if (!trimmed) return touched ? "Duration is required" : null;
      if (trimmed.length > 100) return "Duration must be at most 100 characters";
    }
    if (key === "description") {
      if (!trimmed) return touched ? "Project description is required" : null;
      if (countWords(str) > MAX_DESCRIPTION_WORDS) return `Maximum ${MAX_DESCRIPTION_WORDS} words`;
    }
    return null;
  }

  // Fallback schema check
  void records;
  return null;
}

export function RecordFields({
  section,
  row,
  rows,
  change,
}: {
  section: Section;
  row: Row;
  rows: Row[];
  change: Change;
}) {
  const fieldId = useId();
  const [custom, setCustom] = useState(
    !!row.degree && (!degrees.includes(row.degree) || row.degree === "Other"),
  );
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const markTouched = (k: string) => setTouched((prev) => (prev[k] ? prev : { ...prev, [k]: true }));

  function field(
    key: string,
    label: string,
    options?: {
      wordLimit?: boolean;
      required?: boolean;
      type?: string;
      placeholder?: string;
      disabled?: boolean;
      max?: string;
      min?: string;
    },
  ) {
    const wordLimit = !!options?.wordLimit;
    const Tag = key === "description" ? Textarea : Input;
    const value = row[key] || "";
    const wordCount = wordLimit ? countWords(value) : 0;
    const err = getFieldError(section, row, rows, key, !!touched[key]);
    const invalid = !!err || (wordLimit && wordCount > MAX_DESCRIPTION_WORDS);
    const redBorder = invalid || (wordLimit && wordCount >= MAX_DESCRIPTION_WORDS);
    const isDate = options?.type === "date";
    return (
      <div className={key === "description" ? "sm:col-span-2" : ""}>
        <FieldLabel htmlFor={fieldId + key} label={label} required={options?.required} />
        <div className={isDate ? "relative" : undefined}>
          <Tag
            id={fieldId + key}
            type={key === "description" ? undefined : options?.type || "text"}
            value={value}
            disabled={options?.disabled}
            max={options?.max}
            min={options?.min}
            placeholder={options?.placeholder}
            aria-invalid={invalid}
            className={
              (redBorder ? invalidInputClass : "") +
              (isDate ? " cursor-pointer pr-9 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:cursor-pointer" : "")
            }
            onClick={(e: React.MouseEvent<HTMLElement>) => {
              if (isDate) {
                try {
                  (e.currentTarget as HTMLInputElement).showPicker?.();
                } catch {
                  // ignore if browser blocks showPicker
                }
              }
            }}
            onBlur={() => markTouched(key)}
            onChange={(e) => {
              markTouched(key);
              const next = wordLimit ? limitWords(e.target.value) : e.target.value;
              change({ [key]: next });
            }}
          />
          {isDate && (
            <Calendar
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"
            />
          )}
        </div>
        {wordLimit && (
          <span
            className={
              wordCount >= MAX_DESCRIPTION_WORDS
                ? "text-xs text-red-600 block mt-1"
                : "text-xs text-slate-500 block mt-1"
            }
          >
            {wordCount} / {MAX_DESCRIPTION_WORDS} words
          </span>
        )}
        <FieldError message={err} />
      </div>
    );
  }

  if (section === "skills") {
    const skillErr = getFieldError("skills", row, rows, "name", !!touched.name);
    const profErr = getFieldError("skills", row, rows, "proficiency", !!touched.proficiency);
    return (
      <>
        <Combo
          label="Skill"
          required
          value={row.name || ""}
          error={skillErr}
          onTouch={() => markTouched("name")}
          choose={(name) => change({ name })}
          options={skills.filter(
            (s) => !rows.some((r) => r !== row && normalize(r.name) === normalize(s)),
          )}
        />
        <div>
          <FieldLabel htmlFor={fieldId + "proficiency"} label="Proficiency" />
          <div className="relative">
            <select
              id={fieldId + "proficiency"}
              value={row.proficiency || ""}
              aria-invalid={!!profErr}
              className={profErr ? errorSelectStyle : selectStyle}
              onBlur={() => markTouched("proficiency")}
              onChange={(e) => {
                markTouched("proficiency");
                change({ proficiency: e.target.value });
              }}
            >
              <option value="">Select level</option>
              {row.proficiency &&
                !(PROFICIENCY_LEVELS as readonly string[]).includes(row.proficiency) && (
                  <option>{row.proficiency}</option>
                )}
              {PROFICIENCY_LEVELS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"
            />
          </div>
          <FieldError message={profErr} />
        </div>
      </>
    );
  }

  if (section === "education") {
    const degreeErr = getFieldError("education", row, rows, "degree", !!touched.degree);
    const startYearErr = getFieldError("education", row, rows, "startYear", !!touched.startYear);
    const endYearErr = getFieldError("education", row, rows, "endYear", !!touched.endYear);
    return (
      <>
        <Combo
          label="Degree"
          required
          value={custom ? "Other" : row.degree || ""}
          options={degrees}
          error={custom ? null : degreeErr}
          onTouch={() => markTouched("degree")}
          choose={(degree) => {
            setCustom(degree === "Other");
            change({ degree: degree === "Other" ? "" : degree });
          }}
        />
        {custom && field("degree", "Custom degree", { required: true })}
        {field("university", "Institution", { required: true })}
        {field("specialization", "Specialization")}
        {row.duration && !row.startYear && (
          <p className="sm:col-span-2 text-xs text-slate-500">Previous duration · {row.duration}</p>
        )}
        <Year
          label="Start Year"
          required
          value={row.startYear}
          error={startYearErr}
          onChange={(startYear) => {
            markTouched("startYear");
            change({
              startYear,
              ...(startYear && row.endYear && row.endYear < startYear ? { endYear: null } : {}),
            });
          }}
        />
        <Year
          label="End Year"
          value={row.endYear}
          disabled={!!row.pursuing}
          disabledMessage="Disabled while Currently Pursuing is selected"
          min={row.startYear}
          error={endYearErr}
          onChange={(endYear) => {
            markTouched("endYear");
            change({ endYear });
          }}
        />
        <div className="grid grid-cols-2 gap-2">
          {field("cgpa", "CGPA", { placeholder: "e.g. 8.5" })}
          <div>
            <FieldLabel htmlFor={fieldId + "cgpaScale"} label="Grading Scale" />
            <div className="relative">
              <select
                id={fieldId + "cgpaScale"}
                className={selectStyle}
                value={row.cgpaScale || "10"}
                onChange={(e) => change({ cgpaScale: e.target.value })}
              >
                {CGPA_SCALES.map((scale) => (
                  <option key={scale} value={scale}>
                    Out of {scale}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"
              />
            </div>
          </div>
        </div>
        {field("percentage", "Percentage", { placeholder: "0 - 100" })}
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={!!row.pursuing}
            onChange={(e) => change({ pursuing: e.target.checked, endYear: null })}
          />
          Currently Pursuing
        </label>
      </>
    );
  }

  if (section === "projects") {
    return (
      <>
        {field("name", "Project name", { required: true })}
        {field("role", "Project role", { required: true, placeholder: "e.g. Lead Developer" })}
        {field("link", "Project URL", { placeholder: "https://example.com" })}
        {field("githubUrl", "GitHub URL", { placeholder: "https://github.com/user/repo" })}
        {field("technologies", "Technologies", {
          required: true,
          placeholder: "React, TypeScript, Node.js",
        })}
        {field("duration", "Duration", { required: true, placeholder: "e.g. 1 year, 2 years 6 months" })}
        {field("startDate", "Start Date", { type: "date", required: true })}
        {field("endDate", "End Date", { type: "date", required: true, min: row.startDate || undefined })}
        {field("description", "Project description", { required: true, wordLimit: true })}
      </>
    );
  }

  const today = todayIsoDate();
  const empTypeErr = getFieldError("experiences", row, rows, "employmentType", !!touched.employmentType);
  return (
    <>
      {field("role", "Job title", { required: true })}
      {field("company", "Company", { required: true })}
      <div>
        <FieldLabel htmlFor={fieldId + "employmentType"} label="Employment Type" />
        <div className="relative">
          <select
            id={fieldId + "employmentType"}
            value={row.employmentType || ""}
            aria-invalid={!!empTypeErr}
            className={empTypeErr ? errorSelectStyle : selectStyle}
            onBlur={() => markTouched("employmentType")}
            onChange={(e) => {
              markTouched("employmentType");
              change({ employmentType: e.target.value });
            }}
          >
            <option value="">Select type</option>
            {EMPLOYMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500"
          />
        </div>
        <FieldError message={empTypeErr} />
      </div>
      {field("location", "Location", { placeholder: "e.g. Bengaluru, India" })}
      {field("startDate", "Start Date", { type: "date", max: today, required: true })}
      {!row.currentlyWorking &&
        field("endDate", "End Date", {
          type: "date",
          min: row.startDate || undefined,
          max: today,
        })}
      {field("duration", "Employment duration", { placeholder: "e.g. 1 year, 2 years 6 months" })}
      <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
        <input
          type="checkbox"
          checked={!!row.currentlyWorking}
          onChange={(e) =>
            change({
              currentlyWorking: e.target.checked,
              ...(e.target.checked ? { endDate: "" } : {}),
            })
          }
        />
        Currently Working
      </label>
      {field("description", "Key responsibilities & achievements", { wordLimit: true })}
    </>
  );
}
