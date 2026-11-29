import { describe, expect, it } from "vitest";
import { stripOrphanedAnnotationSpans } from "../annotations";

describe("stripOrphanedAnnotationSpans", () => {
  it("removes highlight class and data-annotation-id for deleted annotations", () => {
    const html =
      '<p>Hello <span data-annotation-id="deleted-1" class="ink-annotation">world</span>!</p>';
    const result = stripOrphanedAnnotationSpans(html, new Set(["active-1"]));
    expect(result).toBe("<p>Hello <span>world</span>!</p>");
  });

  it("preserves active annotations and other classes", () => {
    const html =
      '<p><span class="ink-annotation" data-annotation-id="active-1">keep</span> and <span data-annotation-id="deleted-1" class="custom ink-annotation">drop</span></p>';
    const result = stripOrphanedAnnotationSpans(html, new Set(["active-1"]));
    expect(result).toBe(
      '<p><span class="ink-annotation" data-annotation-id="active-1">keep</span> and <span class="custom">drop</span></p>'
    );
  });

  it("handles nested annotation spans cleanly", () => {
    const html =
      '<p><span data-annotation-id="active-1" class="ink-annotation">a <span data-annotation-id="deleted-1" class="ink-annotation">b</span> c</span></p>';
    const result = stripOrphanedAnnotationSpans(html, new Set(["active-1"]));
    expect(result).toBe(
      '<p><span data-annotation-id="active-1" class="ink-annotation">a <span>b</span> c</span></p>'
    );
  });
});
