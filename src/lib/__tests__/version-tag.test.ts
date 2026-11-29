import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import pkg from "../../../package.json";

describe("package.json version & git tag alignment", () => {
  it("has a valid semver version in package.json", () => {
    expect(pkg.version).toMatch(/^\d+\.\d+\.\d+/);
  });

  it("matches any v* git tag pointing at HEAD", () => {
    let tagsRaw = "";
    try {
      tagsRaw = execSync("git tag --points-at HEAD", {
        stdio: ["ignore", "pipe", "ignore"],
      })
        .toString()
        .trim();
    } catch {
      // Not a git checkout (e.g. packaged build); skip tag check
      return;
    }

    if (!tagsRaw) return;

    const versionTags = tagsRaw
      .split("\n")
      .map((t) => t.trim())
      .filter((t) => /^v\d+\.\d+\.\d+/.test(t));

    for (const tag of versionTags) {
      expect(tag).toBe(`v${pkg.version}`);
    }
  });
});
