import { describe, expect, it } from "vitest";
import {
  expandWorkspaceBraces,
  globSegmentRegExp,
  hasWorkspaceGlob,
  isExcludedWorkspace,
} from "./workspace-patterns.js";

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

    expect(hasWorkspaceGlob("packages/{a,b}")).toBe(true);
    expect(hasWorkspaceGlob("packages/a")).toBe(false);

    expect(globSegmentRegExp("{a,b}").test("a")).toBe(true);
    expect(globSegmentRegExp("{a,b}").test("b")).toBe(true);
    expect(globSegmentRegExp("{a,b}").test("c")).toBe(false);
    expect(globSegmentRegExp("pkg-{a*,b?}").test("pkg-abc")).toBe(true);
    expect(globSegmentRegExp("pkg-{a*,b?}").test("pkg-bx")).toBe(true);
    expect(globSegmentRegExp("pkg-{a*,b?}").test("pkg-cx")).toBe(false);
  });

  it("matches brace workspace excludes without matching siblings", () => {
    expect(isExcludedWorkspace("packages/a", ["packages/{a,b}"])).toBe(true);
    expect(isExcludedWorkspace("packages/b", ["packages/{a,b}"])).toBe(true);
    expect(isExcludedWorkspace("packages/c", ["packages/{a,b}"])).toBe(false);
    expect(isExcludedWorkspace("packages/a/example", ["packages/{a,b}/**"])).toBe(true);
    expect(isExcludedWorkspace("packages/c/example", ["packages/{a,b}/**"])).toBe(false);
  });
});
