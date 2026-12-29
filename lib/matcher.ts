export interface QuoteMatch {
  start: number;
  end: number;
  matchedText: string;
}

const SINGLE_QUOTE_CHARS = /[\u2018\u2019\u201A\u201B]/g;
const DOUBLE_QUOTE_CHARS = /[\u201C\u201D\u201E\u201F]/g;

function normalizeChar(ch: string): string {
  const quoteNormalized = ch
    .replace(SINGLE_QUOTE_CHARS, "'")
    .replace(DOUBLE_QUOTE_CHARS, '"');
  return quoteNormalized.toLowerCase();
}

function normalizeQuote(quote: string): string {
  return quote
    .replace(SINGLE_QUOTE_CHARS, "'")
    .replace(DOUBLE_QUOTE_CHARS, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Finds `quote` in `source` ignoring only case, extra whitespace runs,
 * and straight/curly quote-mark style. Returns exact indices into `source`.
 */
export function findQuoteInSource(source: string, quote: string): QuoteMatch | null {
  const trimmedQuote = quote.trim();
  if (!source || !trimmedQuote) return null;

  // Prefer an exact substring match when one exists.
  const exactIndex = source.indexOf(trimmedQuote);
  if (exactIndex !== -1) {
    return {
      start: exactIndex,
      end: exactIndex + trimmedQuote.length,
      matchedText: source.slice(exactIndex, exactIndex + trimmedQuote.length),
    };
  }

  const normalizedQuery = normalizeQuote(trimmedQuote);
  if (!normalizedQuery) return null;

  const chars: string[] = [];
  const origStart: number[] = [];
  const origEnd: number[] = [];

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]!;
    if (/\s/.test(ch)) {
      if (chars.length === 0) continue;
      if (chars[chars.length - 1] === " ") {
        origEnd[origEnd.length - 1] = i + 1;
        continue;
      }
      chars.push(" ");
      origStart.push(i);
      origEnd.push(i + 1);
    } else {
      chars.push(normalizeChar(ch));
      origStart.push(i);
      origEnd.push(i + 1);
    }
  }

  if (chars[chars.length - 1] === " ") {
    chars.pop();
    origStart.pop();
    origEnd.pop();
  }

  const normalizedSource = chars.join("");
  const matchIndex = normalizedSource.indexOf(normalizedQuery);
  if (matchIndex === -1) return null;

  const start = origStart[matchIndex];
  const end = origEnd[matchIndex + normalizedQuery.length - 1];
  if (start === undefined || end === undefined || end <= start) return null;

  return {
    start,
    end,
    matchedText: source.slice(start, end),
  };
}
