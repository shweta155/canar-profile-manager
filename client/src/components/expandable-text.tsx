import { useState } from "react";

export function visibleWordText(text: string, limit = 100) {
  const words = Array.from(text.matchAll(/\S+/g));
  const maxChars = limit * 8;
  if (words.length <= limit) {
    if (text.length <= maxChars) return { text, truncated: false };
    return { text: text.slice(0, maxChars).trimEnd(), truncated: true };
  }
  const end = words[limit - 1].index! + words[limit - 1][0].length;
  if (end > maxChars) return { text: text.slice(0, maxChars).trimEnd(), truncated: true };
  return { text: text.slice(0, end), truncated: true };
}

export function ExpandableText({ text, limit = 50 }: { text: string; limit?: number }) {
  const [expanded, setExpanded] = useState(false);
  const preview = visibleWordText(text, limit);
  const long = preview.truncated;
  return (
    <div className="mt-3 text-slate-700">
      <p className="whitespace-pre-wrap break-words">
        {expanded ? text : preview.text}
        {long && !expanded && "…"}
      </p>
      {long && (
        <button
          type="button"
          className="font-medium underline text-blue-700"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "See Less" : "See More"}
        </button>
      )}
    </div>
  );
}
