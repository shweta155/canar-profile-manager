import { duplicateKey, fields, records, type Section } from "@shared/profile";
import type { Row } from "@/components/record-fields";

export type Draft = {
  rows: Row[];
  original: Map<string, Row>;
  deleted: string[];
};

export function startDraft(rows: Row[]): Draft {
  return { rows, original: new Map(rows.map((row) => [row.id, row])), deleted: [] };
}

export function rowKey(row: Row) {
  return row.id ? "saved:" + row.id : "draft:" + row.localId;
}

export function visibleRows(draft: Draft) {
  return draft.rows.filter((row) => !row.id || !draft.deleted.includes(row.id));
}

// Use the same comparison for the Save button and the request. Optional text
// fields may be null in the database and empty strings in controlled inputs.
function changedFields(key: Section, row: Row, saved: Row) {
  return fields[key].filter((field) => {
    const empty = field === "pursuing" || field === "currentlyWorking" ? false : "";
    return (row[field] ?? empty) !== (saved[field] ?? empty);
  });
}

export function hasChanges(key: Section, draft: Draft) {
  return (
    draft.deleted.length > 0 ||
    draft.rows.some((row) => {
      if (!row.id) return true;
      const saved = draft.original.get(row.id)!;
      return row !== saved && changedFields(key, row, saved).length > 0;
    })
  );
}

export function sectionPayload(key: Section, draft: Draft, title: string) {
  const changes: Row[] = [];
  const expected: Record<string, Row> = {};
  const existing = new Set<string>();
  const changed = new Set<string>();
  function snapshot(id: string, names: string[]) {
    const saved = draft.original.get(id)!;
    expected[id] = Object.fromEntries(names.map((name) => [name, saved[name] ?? null]));
  }
  for (const id of draft.deleted) snapshot(id, fields[key]);
  const visible = visibleRows(draft);
  for (let index = 0; index < visible.length; index++) {
    const row = visible[index];
    const names = row.id ? changedFields(key, row, draft.original.get(row.id)!) : fields[key];
    const fingerprint = duplicateKey(key, row);
    if (!names.length) {
      // Unchanged legacy duplicates should not block unrelated edits.
      existing.add(fingerprint);
      continue;
    }
    const data = Object.fromEntries(
      fields[key]
        .filter(
          (field) =>
            row[field] != null ||
            (field === "endYear" && row.pursuing) ||
            (field === "endDate" && row.currentlyWorking),
        )
        .map((field) => [field, row[field]]),
    );
    const valid = records[key].safeParse(data);
    if (!valid.success) {
      const issue = valid.error.issues[0];
      throw Error(
        [title + " " + (index + 1), issue.path[0], issue.message].filter(Boolean).join(" · "),
      );
    }
    if (key === "projects") {
      const requiredProjectFields: Array<[string, string]> = [
        ["role", "Project role is required"],
        ["technologies", "Technologies are required"],
        ["duration", "Duration is required"],
        ["startDate", "Start date is required"],
        ["endDate", "End date is required"],
        ["description", "Project description is required"],
      ];
      for (const [f, msg] of requiredProjectFields) {
        if (!String(row[f] || "").trim()) {
          throw Error(`${title} ${index + 1} · ${f} · ${msg}`);
        }
      }
    }
    if (changed.has(fingerprint))
      throw Error("Duplicate entry in " + title + ". Review your entries.");
    changed.add(fingerprint);
    if (row.id) {
      snapshot(row.id, names);
      changes.push({ id: row.id, ...Object.fromEntries(names.map((name) => [name, row[name]])) });
    } else changes.push(data);
  }
  if (Array.from(changed).some((fingerprint) => existing.has(fingerprint)))
    throw Error("Duplicate entry in " + title + ". Review your entries.");
  return {
    changes,
    deleted: draft.deleted,
    expected,
    ...(draft.deleted.length > 1 ? { confirmedDeletionCount: draft.deleted.length } : {}),
  };
}
