import { describe, expect, it } from "vitest";
import { readdir } from "node:fs/promises";
import { fixtureRoot, writeFixture } from "./test-helpers.js";
import { clearStaleFeatureLocks, readFeature, readFinding, statePaths } from "./state.js";

describe("state record paths", () => {
  it("rejects path-like record IDs before filesystem access", async () => {
    const paths = statePaths("/missing/state");

    await expect(readFinding(paths, "../project")).rejects.toMatchObject({
      code: "invalid-input",
    });
    await expect(readFeature(paths, "nested/feature")).rejects.toMatchObject({
      code: "invalid-input",
    });
  });
});

it("clears only dead local orphan lock files and reports the actual count", async () => {
  const paths = statePaths(await fixtureRoot("clawpatch-orphan-locks-"));
  for (const [id, hostname, pid] of [
    ["live", "local", 1],
    ["dead", "local", 2],
    ["remote", "other", 2],
  ]) {
    await writeFixture(
      paths.locks,
      `${id}.json`,
      JSON.stringify({ lockedByRunId: "run", lockedAt: "2026-01-01", hostname, pid }),
    );
  }
  await writeFixture(paths.locks, "incomplete.json", "{");
  const options = { hostname: "local", isPidAlive: (pid: number) => pid === 1 };
  expect(await clearStaleFeatureLocks(paths, options)).toEqual({
    featuresCleared: 0,
    lockFilesCleared: 1,
  });
  expect((await readdir(paths.locks)).toSorted()).toEqual([
    "incomplete.json",
    "live.json",
    "remote.json",
  ]);
  expect(await clearStaleFeatureLocks(paths, options)).toEqual({
    featuresCleared: 0,
    lockFilesCleared: 0,
  });
});
