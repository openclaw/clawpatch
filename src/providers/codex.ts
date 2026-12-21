import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCommandArgs } from "../exec.js";
import { ClawpatchError } from "../errors.js";
import { providerExitCode } from "../provider-errors.js";
import { parseCodexJson } from "../provider-json.js";
import { jsonProvider, type ProviderRequest } from "../provider-operations.js";
import { providerTimeoutMs } from "../provider-runtime.js";
import type { ProviderOptions } from "../provider-types.js";
import type { CodexConfig } from "../types.js";

export const codexProvider = jsonProvider("codex", runCodexJson);

const CODEX_DEFAULT_TIMEOUT_MS = 300_000;
async function runCodexJson({
  root,
  prompt,
  options,
  schema,
  readOnly,
}: ProviderRequest): Promise<unknown> {
  const dir = await mkdtemp(join(tmpdir(), "clawpatch-codex-"));
  const schemaPath = join(dir, "schema.json");
  const outputPath = join(dir, "output.json");
  try {
    await writeFile(schemaPath, JSON.stringify(schema), "utf8");
    const args = [
      "exec",
      "--cd",
      root,
      "--output-schema",
      schemaPath,
      "--output-last-message",
      outputPath,
    ];
    addCodexSandboxArgs(args, readOnly ? "read-only" : "workspace-write");
    addCodexModelArgs(args, options);
    args.push("-");
    const result = await runCommandArgs("codex", args, root, prompt, {
      timeoutMs: codexTimeoutMs(),
    });
    if (result.exitCode !== 0) {
      throw new ClawpatchError(
        codexFailureMessage(result.stdout, result.stderr),
        providerExitCode(result.stdout, result.stderr),
        "provider-failure",
      );
    }
    const raw = await readFile(outputPath, "utf8").catch(() => "");
    if (raw.trim().length === 0) {
      throw new ClawpatchError("codex provider produced no JSON output", 8, "malformed-output");
    }
    return parseCodexJson(raw);
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

function codexFailureMessage(stdout: string, stderr: string): string {
  const output = stderr || stdout;
  const scopeAdvice = /api\.responses\.write|insufficient permissions|missing scopes/iu.test(output)
    ? "\nCodex/OpenAI auth is missing Responses API write access (`api.responses.write`). Check the active credentials, organization/project role, and restricted key scopes."
    : "";
  return `codex provider failed: ${output}${scopeAdvice}`;
}

function codexTimeoutMs(): number {
  return providerTimeoutMs("CLAWPATCH_CODEX_TIMEOUT_MS", CODEX_DEFAULT_TIMEOUT_MS);
}

function addCodexSandboxArgs(args: string[], sandbox: string): void {
  const override = process.env["CLAWPATCH_CODEX_SANDBOX"]?.trim();
  if (override === "bypass" || override === "none") {
    args.push("--dangerously-bypass-approvals-and-sandbox");
    return;
  }
  args.push("--sandbox", override && override.length > 0 ? override : sandbox);
}

function addCodexModelArgs(args: string[], options: ProviderOptions): void {
  if (options.skipGitRepoCheck) {
    args.push("--skip-git-repo-check");
  }
  addCodexConfigArgs(args, options.codexConfig ?? {});
  if (options.model !== null) {
    args.push("--model", options.model);
  }
  if (options.reasoningEffort !== null) {
    args.push("-c", `model_reasoning_effort="${options.reasoningEffort}"`);
  }
}

const CODEX_CONFIG_KEY = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/u;

function addCodexConfigArgs(args: string[], config: CodexConfig): void {
  for (const [key, value] of Object.entries(config).toSorted(([left], [right]) =>
    left.localeCompare(right),
  )) {
    args.push("-c", renderCodexConfigEntry(key, value));
  }
}

function renderCodexConfigEntry(key: string, value: CodexConfig[string]): string {
  if (!CODEX_CONFIG_KEY.test(key)) {
    throw new ClawpatchError(`invalid Codex config key: ${key}`, 2, "invalid-usage");
  }
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new ClawpatchError(
      `invalid Codex config value for ${key}: finite number required`,
      2,
      "invalid-usage",
    );
  }
  const encoded = JSON.stringify(value);
  if (encoded === undefined) {
    throw new ClawpatchError(`invalid Codex config value for ${key}`, 2, "invalid-usage");
  }
  return `${key}=${encoded}`;
}

export const codexTesting = {
  addCodexConfigArgs,
  addCodexModelArgs,
  addCodexSandboxArgs,
  codexFailureMessage,
  codexTimeoutMs,
  parseCodexJson,
};
