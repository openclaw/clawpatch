import { ClawpatchError } from "./errors.js";
import { runCommandArgs } from "./exec.js";
import { parseOrThrow, parseReviewOutput } from "./provider-output.js";
import { providerCheckTimeoutMs } from "./provider-runtime.js";
import {
  agentMapJsonSchema,
  fixPlanJsonSchema,
  reviewJsonSchema,
  revalidateJsonSchema,
} from "./provider-schema.js";
import type { Provider, ProviderOptions } from "./provider-types.js";
import { agentMapOutputSchema, fixPlanOutputSchema, revalidateOutputSchema } from "./types.js";

type Operation = "map" | "review" | "fix" | "revalidate";

export type ProviderRequest = {
  root: string;
  prompt: string;
  options: ProviderOptions;
  operation: Operation;
  schema: object;
  readOnly: boolean;
};

const schemas = {
  map: agentMapJsonSchema,
  review: reviewJsonSchema,
  fix: fixPlanJsonSchema,
  revalidate: revalidateJsonSchema,
};

export function jsonProvider(
  name: string,
  run: (request: ProviderRequest) => Promise<unknown>,
  check?: Provider["check"],
): Provider {
  function request(operation: Operation, root: string, prompt: string, options: ProviderOptions) {
    return run({
      root,
      prompt,
      options,
      operation,
      schema: schemas[operation],
      readOnly: operation !== "fix",
    });
  }

  return {
    name,
    check:
      check ??
      (async (root) => {
        const result = await runCommandArgs(name, ["--version"], root, undefined, {
          timeoutMs: providerCheckTimeoutMs(),
        });
        if (result.exitCode !== 0) {
          throw new ClawpatchError(`${name} CLI not available`, 4, "provider-auth");
        }
        return result.stdout.trim() || (name === "pi" ? result.stderr.trim() : "");
      }),
    async map(root, prompt, options) {
      const output = await request("map", root, prompt, options);
      return parseOrThrow(
        agentMapOutputSchema,
        output,
        name === "pi" ? "pi map" : `${name} agent-map`,
      );
    },
    async review(root, prompt, options) {
      return parseReviewOutput(await request("review", root, prompt, options));
    },
    async fix(root, prompt, options) {
      const output = await request("fix", root, prompt, options);
      return parseOrThrow(fixPlanOutputSchema, output, `${name} fix-plan`);
    },
    async revalidate(root, prompt, options) {
      const output = await request("revalidate", root, prompt, options);
      return parseOrThrow(revalidateOutputSchema, output, `${name} revalidate`);
    },
  };
}
