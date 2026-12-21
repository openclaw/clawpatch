import { readFile, realpath } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import { ClawpatchError } from "./errors.js";
import {
  REVIEW_PROMPT_FILE_CHAR_LIMIT,
  isInside,
  normalizePromptPath,
  splitReviewLines,
  type ReviewPromptManifest,
} from "./prompt.js";
import type { DroppedFinding } from "./provider-types.js";
import { providerSample } from "./provider-sample.js";
import {
  evaluateFindingForDrop,
  type RegistryVerdict,
  type RegistryVerifierOptions,
} from "./registry-verifier.js";
import { ReviewOutput } from "./types.js";

// Only independently refuted findings are dropped after evidence validation.
export type FindingPostValidator = (
  finding: ReviewOutput["findings"][number],
) => Promise<{ dropReason: string } | null>;

export type ValidatePartitionedOptions = {
  postValidator?: FindingPostValidator;
};

export async function validateReviewOutputPartitioned(
  root: string,
  manifest: ReviewPromptManifest,
  output: ReviewOutput,
  options: ValidatePartitionedOptions = {},
): Promise<{ findings: ReviewOutput["findings"]; droppedFindings: DroppedFinding[] }> {
  const promptFiles = new Map(
    manifest.includedFiles.map((file) => [normalizePromptPath(file.path), file]),
  );
  const cache = new Map<string, Promise<string>>();
  const validFindings: ReviewOutput["findings"] = [];
  const droppedFindings: DroppedFinding[] = [];
  for (const [idx, finding] of output.findings.entries()) {
    try {
      await validateFinding(root, finding, promptFiles, cache);
    } catch (error: unknown) {
      if (error instanceof ClawpatchError && error.code === "malformed-output") {
        droppedFindings.push({
          path: ["findings", idx],
          message: error.message.replace(/^malformed provider review output:\s*/u, ""),
          sample: providerSample(finding),
          layer: "validation",
        });
        continue;
      }
      throw error;
    }
    if (options.postValidator) {
      const verdict = await options.postValidator(finding);
      if (verdict) {
        droppedFindings.push({
          path: ["findings", idx],
          message: verdict.dropReason,
          sample: providerSample(finding),
          layer: "registry-verifier",
        });
        continue;
      }
    }
    validFindings.push(finding);
  }
  return { findings: validFindings, droppedFindings };
}

export function buildRegistryVerifierValidator(
  verifierOptions: RegistryVerifierOptions = {},
): FindingPostValidator {
  const cache = verifierOptions.cache ?? new Map<string, Promise<RegistryVerdict>>();
  const merged: RegistryVerifierOptions = { ...verifierOptions, cache };
  return async (finding) => evaluateFindingForDrop(finding, merged);
}

async function validateFinding(
  root: string,
  finding: ReviewOutput["findings"][number],
  promptFiles: Map<string, ReviewPromptManifest["includedFiles"][number]>,
  cache: Map<string, Promise<string>>,
): Promise<void> {
  if (finding.evidence.length === 0) {
    throwMalformed(`finding "${finding.title}" has no evidence`);
  }
  for (const evidence of finding.evidence) {
    const path = normalizePromptPath(evidence.path);
    if (path.startsWith("../") || isAbsolute(path)) {
      throwMalformed(`evidence file escapes repository root: ${evidence.path}`);
    }
    const promptFile = promptFiles.get(path);
    if (promptFile === undefined) {
      throwMalformed(`evidence file was not included in review context: ${evidence.path}`);
    }
    if (!promptFile.readable) {
      throwMalformed(`evidence file was not readable in review context: ${evidence.path}`);
    }
    const contents = await fileContents(root, path, promptFile.truncated, cache);
    assertVerifiableEvidence(evidence);
    assertLineRange(contents, evidence, promptFile);
    assertQuote(contents, evidence);
  }
}

function assertVerifiableEvidence(
  evidence: ReviewOutput["findings"][number]["evidence"][number],
): void {
  const hasLineRange = evidence.startLine !== null || evidence.endLine !== null;
  const hasQuote = evidence.quote !== null && evidence.quote.trim().length > 0;
  if (!hasLineRange && !hasQuote) {
    throwMalformed(`evidence must include a line range or quote: ${evidence.path}`);
  }
}

async function fileContents(
  root: string,
  path: string,
  truncated: boolean,
  cache: Map<string, Promise<string>>,
): Promise<string> {
  const key = `${path}\0${truncated ? "truncated" : "full"}`;
  const existing = cache.get(key);
  if (existing !== undefined) {
    return existing;
  }
  const loaded = readIncludedFile(root, path, truncated);
  cache.set(key, loaded);
  return loaded;
}

async function readIncludedFile(root: string, path: string, truncated: boolean): Promise<string> {
  const full = resolve(root, path);
  const realRoot = await realpath(root).catch(() => root);
  const realFull = await realpath(full).catch(() => null);
  if (realFull === null || !isInside(realRoot, realFull)) {
    throwMalformed(`evidence file is not readable inside repository: ${path}`);
  }
  const contents = await readFile(full, "utf8").catch(() => {
    throwMalformed(`evidence file is not readable inside repository: ${path}`);
  });
  return truncated ? contents.slice(0, REVIEW_PROMPT_FILE_CHAR_LIMIT) : contents;
}

function assertLineRange(
  contents: string,
  evidence: ReviewOutput["findings"][number]["evidence"][number],
  promptFile: ReviewPromptManifest["includedFiles"][number],
): void {
  const { startLine, endLine } = evidence;
  if (startLine === null && endLine === null) {
    return;
  }
  if (startLine === null || endLine === null) {
    throwMalformed(`evidence line range must include both startLine and endLine: ${evidence.path}`);
  }
  if (startLine > endLine) {
    throwMalformed(`evidence line range is inverted: ${evidence.path}:${startLine}-${endLine}`);
  }
  const lineCount = splitReviewLines(contents).length;
  if (endLine > lineCount) {
    throwMalformed(
      `evidence line range exceeds file length: ${evidence.path}:${startLine}-${endLine}`,
    );
  }
  if (!rangeIncluded(startLine, endLine, promptFile.includedLineRanges)) {
    throwMalformed(
      `evidence line range was not included in review context: ${evidence.path}:${startLine}-${endLine}`,
    );
  }
}

function rangeIncluded(
  startLine: number,
  endLine: number,
  ranges: readonly { startLine: number; endLine: number }[],
): boolean {
  return ranges.some((range) => startLine >= range.startLine && endLine <= range.endLine);
}

function assertQuote(
  contents: string,
  evidence: ReviewOutput["findings"][number]["evidence"][number],
): void {
  const quote = evidence.quote;
  if (quote === null || quote.trim().length === 0) {
    return;
  }
  const target =
    evidence.startLine !== null && evidence.endLine !== null
      ? contents
          .split("\n")
          .slice(evidence.startLine - 1, evidence.endLine)
          .join("\n")
      : contents;
  if (!target.includes(quote) && !compactWhitespace(target).includes(compactWhitespace(quote))) {
    throwMalformed(`evidence quote does not match file contents: ${evidence.path}`);
  }
}

function compactWhitespace(value: string): string {
  return value.replace(/\s+/gu, " ").trim();
}

function throwMalformed(message: string): never {
  throw new ClawpatchError(`malformed provider review output: ${message}`, 8, "malformed-output");
}
