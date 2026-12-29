import type { BriefItem, ItemLabel } from "./types";

export interface TextSegment {
  key: string;
  text: string;
  itemId: string | null;
  label: Exclude<ItemLabel, "Missing"> | null;
}

export function buildTextSegments(text: string, items: BriefItem[]): TextSegment[] {
  const spans = items
    .filter(
      (item): item is BriefItem & { label: Exclude<ItemLabel, "Missing"> } =>
        item.label !== "Missing" &&
        item.start >= 0 &&
        item.end > item.start &&
        item.end <= text.length,
    )
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    // Skip overlapping spans so every character appears exactly once.
    if (span.start < cursor) continue;

    if (span.start > cursor) {
      segments.push({
        key: `plain-${cursor}-${span.start}`,
        text: text.slice(cursor, span.start),
        itemId: null,
        label: null,
      });
    }

    segments.push({
      key: `quote-${span.id}`,
      text: text.slice(span.start, span.end),
      itemId: span.id,
      label: span.label,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    segments.push({
      key: `plain-${cursor}-${text.length}`,
      text: text.slice(cursor),
      itemId: null,
      label: null,
    });
  }

  return segments;
}
