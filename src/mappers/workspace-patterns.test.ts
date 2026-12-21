import { describe, expect, it } from "vitest";
import { expandWorkspaceBraces, matchesWorkspacePatterns } from "./workspace-patterns.js";

describe("workspace patterns", () => {
  it("expands brace alternatives and matches them as globs", () => {
    expect(expandWorkspaceBraces("packages/{a,b}")).toEqual(["packages/a", "packages/b"]);
    expect(expandWorkspaceBraces("packages/{a,{b,c}}")).toEqual([
      "packages/a",
      "packages/b",
      "packages/c",
    ]);
    expect(expandWorkspaceBraces("{apps,packages}/{web,api}")).toEqual([
      "apps/web",
      "apps/api",
      "packages/web",
      "packages/api",
    ]);
    expect(expandWorkspaceBraces("packages/{a}")).toEqual(["packages/{a}"]);

    expect(expandWorkspaceBraces("packages/{a,b")).toEqual(["packages/{a,b"]);
    expect(expandWorkspaceBraces("pkg-{a*,b?}")).toEqual(["pkg-a*", "pkg-b?"]);
  });

  it("matches brace workspace excludes without matching siblings", () => {
    const excludes = expandWorkspaceBraces("packages/{a,b}/**");
    expect(matchesWorkspacePatterns("packages/a", excludes)).toBe(true);
    expect(matchesWorkspacePatterns("packages/b/example", excludes)).toBe(true);
    expect(matchesWorkspacePatterns("packages/c/example", excludes)).toBe(false);
  });

  it("rejects workspace alternatives over budget without partial matches", () => {
    expect(() => expandWorkspaceBraces("{a,b}".repeat(11))).toThrow("workspace brace");
  });
});
