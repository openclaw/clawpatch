import { realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: { GIT_CEILING_DIRECTORIES: realpathSync(tmpdir()) },
    include: ["src/**/*.test.ts"],
    restoreMocks: true,
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/test-helpers.ts"],
      reporter: ["text", "json-summary", "html"],
    },
  },
});
