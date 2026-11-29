import { describe, expect, it } from "vitest";
import { hasVisibleContent } from "../content";

describe("hasVisibleContent", () => {
  it("returns false for empty TipTap HTML", () => {
    expect(hasVisibleContent("")).toBe(false);
    expect(hasVisibleContent(null)).toBe(false);
    expect(hasVisibleContent(undefined)).toBe(false);
    expect(hasVisibleContent("<p></p>")).toBe(false);
    expect(hasVisibleContent("<p><br></p>")).toBe(false);
    expect(hasVisibleContent("<p>&nbsp;  </p>")).toBe(false);
  });

  it("returns true for non-empty text or media", () => {
    expect(hasVisibleContent("<p>Hello</p>")).toBe(true);
    expect(hasVisibleContent('<img src="diagram.png" />')).toBe(true);
  });
});
