/**
 * Returns true if an HTML string contains non-whitespace text or media elements.
 */
export function hasVisibleContent(html: string | null | undefined): boolean {
  if (!html) return false;
  if (/<(img|svg|video|audio|iframe|hr)\b/i.test(html)) {
    return true;
  }
  const text = html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return text.length > 0;
}
