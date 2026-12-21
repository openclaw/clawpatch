import { ClawpatchError } from "../errors.js";

export function parsePnpmWorkspace(source: string): string[] {
  const patterns: string[] = [];
  let inPackages = false;
  for (const rawLine of source.split("\n")) {
    const line = rawLine.replace(/#.*/u, "");
    if (/^\S/u.test(line)) {
      inPackages = /^packages\s*:/u.test(line);
    }
    if (!inPackages) {
      continue;
    }
    const match = /^\s*-\s*["']?([^"'\s]+)["']?\s*$/u.exec(line);
    if (match?.[1] !== undefined) {
      patterns.push(match[1]);
    }
  }
  return patterns;
}

export function matchesWorkspacePatterns(packageRoot: string, patterns: string[]): boolean {
  return patterns.some((pattern) => workspacePatternMatches(pattern, packageRoot));
}

function workspacePatternMatches(pattern: string, packageRoot: string): boolean {
  return (
    pattern === packageRoot ||
    (hasWorkspaceGlob(pattern) && workspaceGlobMatches(pattern, packageRoot))
  );
}

function workspaceGlobMatches(pattern: string, packageRoot: string): boolean {
  return globSegmentsMatch(pattern.split("/"), packageRoot.split("/"));
}

function globSegmentsMatch(pattern: string[], candidate: string[]): boolean {
  const [segment, ...remainingPattern] = pattern;
  if (segment === undefined) {
    return candidate.length === 0;
  }
  if (segment === "**") {
    return (
      globSegmentsMatch(remainingPattern, candidate) ||
      (candidate.length > 0 && globSegmentsMatch(pattern, candidate.slice(1)))
    );
  }
  const [candidateSegment, ...remainingCandidate] = candidate;
  if (candidateSegment === undefined || !globSegmentRegExp(segment).test(candidateSegment)) {
    return false;
  }
  return globSegmentsMatch(remainingPattern, remainingCandidate);
}

export function hasWorkspaceGlob(pattern: string): boolean {
  return /[*?]/u.test(pattern);
}

export function globSegmentRegExp(segment: string): RegExp {
  const escaped = segment.replace(/[.+^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(`^${escaped.replace(/\*/gu, "[^/]*").replace(/\?/gu, "[^/]")}$`, "u");
}

const maxWorkspacePatterns = 1024;
const maxPatternLength = 4096;

export function expandWorkspaceBraces(pattern: string): string[] {
  if (!pattern.includes("{") || !pattern.includes(",")) {
    return [pattern];
  }
  if (pattern.length > maxPatternLength) {
    throw new ClawpatchError("workspace brace pattern is too long", 2, "invalid-input");
  }
  const pending = [pattern];
  const expanded: string[] = [];
  for (let current = pending.pop(); current !== undefined; current = pending.pop()) {
    const group = braceGroup(current);
    if (group === null) {
      expanded.push(current);
      continue;
    }
    const { start, end, commas } = group;
    if (expanded.length + pending.length + commas.length + 1 > maxWorkspacePatterns) {
      throw new ClawpatchError("too many workspace brace alternatives", 2, "invalid-input");
    }
    let right = end;
    for (const left of [start, ...commas].toReversed()) {
      const option = current.slice(left + 1, right);
      pending.push(current.slice(0, start) + option + current.slice(end + 1));
      right = left;
    }
  }
  return [...new Set(expanded)];
}

function braceGroup(pattern: string) {
  const groups: { start: number; commas: number[] }[] = [];
  let match = null;
  for (let index = 0; index < pattern.length; index++) {
    if (pattern[index] === "{") {
      groups.push({ start: index, commas: [] });
    } else if (pattern[index] === ",") {
      groups.at(-1)?.commas.push(index);
    } else if (pattern[index] === "}") {
      const group = groups.pop();
      if (group === undefined) continue;
      if (group.commas.length > 0) {
        match = { ...group, end: index };
      }
      if (groups.length === 0 && match !== null) break;
    }
  }
  return match;
}
