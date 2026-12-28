import { z } from "zod";

export const sections = ["education", "projects", "skills", "experiences"] as const;
export type Section = (typeof sections)[number];
/** Successful profile or section saves consume this many credits. */
export const PROFILE_SAVE_COST = 5;
export const personalFields = [
  "name",
  "email",
  "title",
  "phone",
  "location",
  "bio",
  "website",
  "linkedin",
  "github",
  "photoUrl",
  "cvUrl",
] as const;

export const PROFICIENCY_LEVELS = ["Beginner", "Intermediate", "Advanced", "Expert"] as const;
export const EMPLOYMENT_TYPES = [
  "Full-time",
  "Part-time",
  "Internship",
  "Contract",
  "Freelance",
] as const;
export const CGPA_SCALES = ["10", "4"] as const;

export const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)", minDigits: 10, maxDigits: 10 },
  { code: "+1", label: "US / Canada (+1)", minDigits: 10, maxDigits: 10 },
  { code: "+44", label: "UK (+44)", minDigits: 10, maxDigits: 11 },
  { code: "+61", label: "Australia (+61)", minDigits: 9, maxDigits: 9 },
  { code: "+49", label: "Germany (+49)", minDigits: 10, maxDigits: 11 },
  { code: "+33", label: "France (+33)", minDigits: 9, maxDigits: 9 },
  { code: "+65", label: "Singapore (+65)", minDigits: 8, maxDigits: 8 },
  { code: "+971", label: "UAE (+971)", minDigits: 9, maxDigits: 9 },
  { code: "+81", label: "Japan (+81)", minDigits: 10, maxDigits: 10 },
] as const;

export const normalize = (value = "") => value.trim().replace(/\s+/g, " ").toLowerCase();

export function parsePhone(phone?: string | null): { countryCode: string; localNumber: string } {
  const raw = (phone || "").trim();
  if (!raw) return { countryCode: "+91", localNumber: "" };
  const sorted = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);
  for (const entry of sorted) {
    if (raw.startsWith(entry.code + " ")) {
      return { countryCode: entry.code, localNumber: raw.slice(entry.code.length + 1).trim() };
    }
    if (raw.startsWith(entry.code)) {
      return { countryCode: entry.code, localNumber: raw.slice(entry.code.length).trim() };
    }
  }
  return { countryCode: "+91", localNumber: raw };
}

export function formatPhone(countryCode: string, localNumber: string): string {
  const clean = localNumber.trim();
  if (!clean) return "";
  return `${countryCode} ${clean}`;
}

export function validatePhone(value?: string | null): boolean {
  const raw = (value || "").trim();
  if (!raw) return true;
  const { countryCode, localNumber } = parsePhone(raw);
  if (!/^\d+$/.test(localNumber)) return false;
  if (countryCode === "+91") {
    return /^\d{10}$/.test(localNumber);
  }
  const spec = COUNTRY_CODES.find((c) => c.code === countryCode);
  if (spec) {
    return localNumber.length >= spec.minDigits && localNumber.length <= spec.maxDigits;
  }
  return localNumber.length >= 7 && localNumber.length <= 15;
}

export function safeLink(input?: string | null) {
  const text = input?.trim();
  if (
    !text ||
    /[\s\\]/.test(text) ||
    (/^[^/]*:/.test(text) && !/^https?:\/\//i.test(text) && !/^[\w.-]+\.\w+:\d+(\/|$)/.test(text))
  )
    return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      !url.hostname.includes(".") ||
      url.hostname.split(".").some((x) => !x || /^-|-$/.test(x))
    )
      return "";
    return url.href;
  } catch {
    return "";
  }
}

export function isValidLinkedInUrl(input?: string | null): boolean {
  const href = safeLink(input);
  if (!input?.trim()) return true;
  if (!href) return false;
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    if (host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return false;
    return /^\/(in|pub)\/[^/]+/i.test(url.pathname);
  } catch {
    return false;
  }
}

export function isValidGitHubProfileUrl(input?: string | null): boolean {
  const href = safeLink(input);
  if (!input?.trim()) return true;
  if (!href) return false;
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") return false;
    const parts = url.pathname.split("/").filter(Boolean);
    return parts.length === 1 && /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/.test(parts[0]);
  } catch {
    return false;
  }
}

export function isValidGitHubRepoUrl(input?: string | null): boolean {
  const href = safeLink(input);
  if (!input?.trim()) return true;
  if (!href) return false;
  try {
    const url = new URL(href);
    const host = url.hostname.toLowerCase();
    if (host !== "github.com" && host !== "www.github.com") return false;
    const parts = url.pathname.split("/").filter(Boolean);
    return parts.length >= 2 && /^[\w.-]+$/.test(parts[0]) && /^[\w.-]+$/.test(parts[1]);
  } catch {
    return false;
  }
}

export function isValidDateString(value?: string | null): boolean {
  if (!value?.trim()) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const [y, m, d] = value.trim().split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hasDuplicateTechnologies(value?: string | null): boolean {
  if (!value?.trim()) return false;
  const items = value
    .split(",")
    .map((s) => normalize(s))
    .filter(Boolean);
  return new Set(items).size !== items.length;
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 256) return "Password must be at most 256 characters";
  if (!/[A-Z]/.test(password)) return "Password must include at least one uppercase letter";
  if (!/[a-z]/.test(password)) return "Password must include at least one lowercase letter";
  if (!/[0-9]/.test(password)) return "Password must include at least one number";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password must include at least one special character";
  return null;
}

const label = z
  .string()
  .trim()
  .min(1, "This field is required")
  .max(255)
  .transform((s) => s.replace(/\s+/g, " "));
const personName = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(100, "Name must be at most 100 characters")
  .regex(/^[A-Za-z\s]+$/, "Use letters and spaces only")
  .transform((s) => s.replace(/\s+/g, " "));
const link = z
  .string()
  .trim()
  .max(500, "URL must be at most 500 characters")
  .refine((x) => !x || safeLink(x), "Enter a valid HTTP or HTTPS address")
  .transform(safeLink);
const notes = z.string().trim().max(100000, "Text is too long");
export const MAX_DESCRIPTION_WORDS = 200;
export const countWords = (value = "") => value.trim().split(/\s+/).filter(Boolean).length;
export function limitWords(value: string, maxWords = MAX_DESCRIPTION_WORDS): string {
  if (countWords(value) <= maxWords) return value;
  let words = 0;
  let inWord = false;
  for (let i = 0; i < value.length; i++) {
    const isSpace = /\s/.test(value[i]);
    if (!isSpace && !inWord) {
      words++;
      if (words > maxWords) return value.slice(0, i).trimEnd();
      inWord = true;
    } else if (isSpace) {
      inWord = false;
    }
  }
  return value;
}
export const notes1000 = notes.refine(
  (value) => countWords(value) <= MAX_DESCRIPTION_WORDS,
  `Maximum ${MAX_DESCRIPTION_WORDS} words`,
);
const upload = z.string().regex(/^$|^\/uploads\/[\w.-]+$/);
export const personalSchema = z
  .object({
    name: personName,
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(254, "Email must be at most 254 characters")
      .refine(
        (v) => v.toLowerCase().endsWith("@gmail.com"),
        "Only @gmail.com email addresses are allowed",
      ),
    title: z.string().trim().max(100, "Professional title must be at most 100 characters"),
    location: z.string().trim().max(150, "Location must be at most 150 characters"),
    phone: z
      .string()
      .trim()
      .min(1, "Phone number is required")
      .max(40, "Phone number is too long")
      .refine(
        validatePhone,
        "Enter a valid 10-digit phone number for +91",
      ),
    bio: notes1000,
    website: link,
    linkedin: link.refine(
      isValidLinkedInUrl,
      "Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/username)",
    ),
    github: link.refine(
      isValidGitHubProfileUrl,
      "Enter a valid GitHub profile URL (e.g. https://github.com/username)",
    ),
    photoUrl: upload,
    cvUrl: upload,
  })
  .partial()
  .strict();

const year = z.number().int().min(1900);
const optionalDate = z
  .string()
  .trim()
  .max(20)
  .refine(isValidDateString, "Enter a valid date (YYYY-MM-DD)");

export const records = {
  skills: z
    .object({
      name: label.pipe(
        z
          .string()
          .min(1, "Skill name is required")
          .max(50, "Skill name must be at most 50 characters"),
      ),
      proficiency: z
        .string()
        .trim()
        .max(50)
        .refine(
          (v) => !v || (PROFICIENCY_LEVELS as readonly string[]).includes(v),
          "Select a valid proficiency level",
        )
        .default(""),
    })
    .strict(),
  projects: z
    .object({
      name: label.pipe(
        z
          .string()
          .min(2, "Project name must be at least 2 characters")
          .max(150, "Project name must be at most 150 characters"),
      ),
      role: z
        .string()
        .trim()
        .max(100, "Project role must be at most 100 characters")
        .optional()
        .default(""),
      description: notes1000.default(""),
      technologies: z
        .string()
        .trim()
        .max(500, "Technologies must be at most 500 characters")
        .refine(
          (v) => !hasDuplicateTechnologies(v),
          "Remove duplicate technologies (case-insensitive)",
        )
        .optional()
        .default(""),
      link: link.default(""),
      githubUrl: link
        .refine(
          isValidGitHubRepoUrl,
          "Enter a valid GitHub repository URL (e.g. https://github.com/user/repo)",
        )
        .optional()
        .default(""),
      startDate: optionalDate.optional().default(""),
      endDate: optionalDate.optional().default(""),
      duration: z.string().trim().max(100, "Duration must be at most 100 characters").default(""),
    })
    .strict()
    .refine(
      (x) => !x.startDate || !x.endDate || x.endDate >= x.startDate,
      "End date cannot be earlier than start date",
    )
    .transform((x) => ({
      ...x,
      duration:
        x.duration ||
        (x.startDate ? (x.endDate ? `${x.startDate} – ${x.endDate}` : `${x.startDate} – Present`) : ""),
    })),
  experiences: z
    .object({
      company: label.pipe(
        z
          .string()
          .min(2, "Company name must be at least 2 characters")
          .max(150, "Company name must be at most 150 characters"),
      ),
      role: label.pipe(
        z
          .string()
          .min(2, "Job title must be at least 2 characters")
          .max(100, "Job title must be at most 100 characters"),
      ),
      employmentType: z
        .string()
        .trim()
        .max(50)
        .refine(
          (v) => !v || (EMPLOYMENT_TYPES as readonly string[]).includes(v),
          "Select a valid employment type",
        )
        .optional()
        .default(""),
      location: z
        .string()
        .trim()
        .max(150, "Location must be at most 150 characters")
        .optional()
        .default(""),
      startDate: optionalDate
        .refine((v) => !v || v <= todayIsoDate(), "Start date cannot be in the future")
        .optional()
        .default(""),
      endDate: optionalDate
        .refine((v) => !v || v <= todayIsoDate(), "End date cannot be in the future")
        .optional()
        .default(""),
      currentlyWorking: z.boolean().optional().default(false),
      description: notes1000.default(""),
      duration: z.string().trim().max(100, "Duration must be at most 100 characters").default(""),
    })
    .strict()
    .refine(
      (x) => !!x.duration || !!x.startDate,
      "Provide a start date or employment duration",
    )
    .refine(
      (x) => x.currentlyWorking || !x.startDate || !x.endDate || x.endDate >= x.startDate,
      "End date cannot be earlier than start date",
    )
    .transform((x) => ({
      ...x,
      endDate: x.currentlyWorking ? "" : x.endDate,
      duration:
        x.duration ||
        (x.startDate
          ? `${x.startDate} – ${x.currentlyWorking ? "Present" : x.endDate || "Present"}`
          : ""),
    })),
  education: z
    .object({
      degree: label.pipe(z.string().max(100, "Degree must be at most 100 characters")),
      university: label.pipe(
        z
          .string()
          .min(2, "Institution name must be at least 2 characters")
          .max(150, "Institution name must be at most 150 characters"),
      ),
      specialization: z
        .string()
        .trim()
        .max(100, "Field of study must be at most 100 characters")
        .default(""),
      startYear: year.max(new Date().getFullYear(), "Start year cannot be in the future"),
      endYear: year.max(9999).nullable().default(null),
      pursuing: z.boolean().default(false),
      cgpa: z
        .string()
        .trim()
        .max(10)
        .nullable()
        .optional()
        .default(null),
      cgpaScale: z.enum(CGPA_SCALES).nullable().optional().default("10"),
      percentage: z
        .string()
        .trim()
        .max(10)
        .nullable()
        .optional()
        .default(null),
    })
    .strict()
    .refine(
      (x) => (x.pursuing ? x.endYear === null : x.endYear !== null && x.endYear >= x.startYear),
      "Choose an end year on or after the start year, or select Currently Pursuing",
    )
    .refine((x) => {
      if (!x.cgpa) return true;
      const num = Number(x.cgpa);
      const scale = Number(x.cgpaScale || "10");
      return !Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= scale;
    }, "CGPA must be a valid number within the selected grading scale")
    .refine((x) => {
      if (!x.percentage) return true;
      const num = Number(x.percentage);
      return !Number.isNaN(num) && Number.isFinite(num) && num >= 0 && num <= 100;
    }, "Percentage must be between 0 and 100")
    .transform((x) => ({
      ...x,
      duration: x.startYear + " – " + (x.pursuing ? "Present" : x.endYear),
    })),
};

export const fields = {
  skills: ["name", "proficiency"],
  projects: [
    "name",
    "role",
    "link",
    "githubUrl",
    "technologies",
    "startDate",
    "endDate",
    "duration",
    "description",
  ],
  experiences: [
    "company",
    "role",
    "employmentType",
    "location",
    "startDate",
    "endDate",
    "currentlyWorking",
    "duration",
    "description",
  ],
  education: [
    "degree",
    "university",
    "specialization",
    "startYear",
    "endYear",
    "pursuing",
    "cgpa",
    "cgpaScale",
    "percentage",
  ],
};

export function educationYears(row: Record<string, any>) {
  if (row.startYear) return row;
  const match = row.duration?.match(
    /^\s*(\d{4})\s*(?:-|–|—|to)\s*(\d{4}|present|current|pursuing)\s*$/i,
  );
  return match
    ? { ...row, startYear: +match[1], endYear: +match[2] || null, pursuing: !Number(match[2]) }
    : row;
}

export function duplicateKey(section: Section, row: Record<string, any>) {
  const r = section === "education" ? educationYears(row) : row;
  const clean = (v: string | null) => normalize(v || "");
  switch (section) {
    case "skills":
      return clean(r.name);
    case "experiences":
      return JSON.stringify([
        clean(r.company),
        clean(r.role),
        clean(r.duration).replace(/\s*[-–—]\s*/g, "-"),
      ]);
    case "education":
      return JSON.stringify([
        clean(r.university),
        clean(r.degree),
        clean(r.specialization),
        r.startYear || clean(r.duration),
        r.endYear || null,
        !!r.pursuing,
      ]);
    case "projects":
      return JSON.stringify([
        clean(r.name),
        safeLink(r.link)
          .replace(/^https?:\/\//, "")
          .replace(/\/$/, ""),
      ]);
  }
}
