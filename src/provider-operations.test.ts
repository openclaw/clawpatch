import { describe, expect, it } from "vitest";
import { jsonProvider, type ProviderRequest } from "./provider-operations.js";
import {
  agentMapJsonSchema,
  fixPlanJsonSchema,
  reviewJsonSchema,
  revalidateJsonSchema,
} from "./provider-schema.js";

const options = { model: null, reasoningEffort: null, skipGitRepoCheck: false };

describe("JSON provider operations", () => {
  it("pairs each request with its schema and enables writes only for fixes", async () => {
    const requests: ProviderRequest[] = [];
    const provider = jsonProvider("fixture", async (request) => {
      requests.push(request);
      return null;
    });
    const schemas = {
      map: agentMapJsonSchema,
      review: reviewJsonSchema,
      fix: fixPlanJsonSchema,
      revalidate: revalidateJsonSchema,
    };
    for (const operation of ["map", "review", "fix", "revalidate"] as const) {
      await expect(provider[operation]("root", "prompt", options)).rejects.toMatchObject({
        code: "malformed-output",
      });
      const request = requests.pop();
      expect(request?.schema).toBe(schemas[operation]);
      expect(request).toMatchObject({
        root: "root",
        prompt: "prompt",
        options,
        operation,
        readOnly: operation !== "fix",
      });
    }
  });

  it("keeps the Pi map diagnostic and partitions invalid review findings", async () => {
    const provider = jsonProvider("pi", async () => ({
      findings: [null],
      inspected: { files: [], symbols: [], notes: [] },
    }));
    await expect(provider.map(".", "", options)).rejects.toThrow(/pi map/u);
    const review = await provider.review(".", "", options);
    expect(review.findings).toEqual([]);
    expect(review.droppedFindings).toHaveLength(1);
  });
});
