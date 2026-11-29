/**
 * Removes annotation attributes and highlight classes from `<span>` tags whose
 * `data-annotation-id` is no longer present in `validIds`.
 */
export function stripOrphanedAnnotationSpans(
  html: string,
  validIds: Set<string>
): string {
  if (!html || !html.includes("data-annotation-id")) {
    return html;
  }

  return html.replace(/<span\b([^>]*)>/gi, (fullMatch, attrs: string) => {
    const idMatch = attrs.match(/\bdata-annotation-id=["']([^"']*)["']/i);
    if (!idMatch) return fullMatch;

    const id = idMatch[1];
    if (validIds.has(id)) return fullMatch;

    let cleanedAttrs = attrs.replace(
      /\s*\bdata-annotation-id=["'][^"']*["']/gi,
      ""
    );
    cleanedAttrs = cleanedAttrs.replace(
      /\s*\bclass=["']([^"']*)["']/gi,
      (_clsMatch, classValue: string) => {
        const remaining = classValue
          .split(/\s+/)
          .filter((cls) => cls && cls !== "ink-annotation");
        return remaining.length > 0 ? ` class="${remaining.join(" ")}"` : "";
      }
    );

    return `<span${cleanedAttrs}>`;
  });
}
