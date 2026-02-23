import DOMPurify from "isomorphic-dompurify";

// ASVS 5.2.1 — sanitize all HTML to prevent XSS

// Strip all HTML tags — for titles, names, etc.
export function sanitizeText(input: string): string {
  return DOMPurify.sanitize(input, { ALLOWED_TAGS: [] });
}

// Sanitize tool call results before displaying in UI
export function sanitizeToolResult(result: unknown): string {
  const str =
    typeof result === "string" ? result : JSON.stringify(result, null, 2);
  return DOMPurify.sanitize(str, { ALLOWED_TAGS: [] });
}

// Allow basic formatting (bold, italic, links) for rendered content
export function sanitizeRichText(input: string): string {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: ["b", "i", "em", "strong", "a", "code", "pre", "br", "p"],
    ALLOWED_ATTR: ["href", "target", "rel"],
  });
}
