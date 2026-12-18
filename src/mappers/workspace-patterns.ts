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

export function isExcludedWorkspace(packageRoot: string, excludes: string[]): boolean {
  return excludes.some((pattern) => workspacePatternMatches(pattern, packageRoot));
}

function workspacePatternMatches(pattern: string, packageRoot: string): boolean {
  return expandWorkspaceBraces(pattern).some(
    (expanded) =>
      expanded === packageRoot ||
      (hasWorkspaceGlob(expanded) && workspaceGlobMatches(expanded, packageRoot)),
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
  return /[*?]/u.test(pattern) || expandWorkspaceBraces(pattern).length > 1;
}

export function expandWorkspaceBraces(pattern: string): string[] {
  let openIndex = pattern.indexOf("{");
  while (openIndex !== -1) {
    const closeIndex = matchingBraceIndex(pattern, openIndex);
    if (closeIndex !== -1) {
      const alternatives = splitBraceAlternatives(pattern.slice(openIndex + 1, closeIndex));
      if (alternatives.length > 1) {
        const prefix = pattern.slice(0, openIndex);
        const suffix = pattern.slice(closeIndex + 1);
        return alternatives.flatMap((alternative) =>
          expandWorkspaceBraces(`${prefix}${alternative}${suffix}`),
        );
      }
    }
    openIndex = pattern.indexOf("{", openIndex + 1);
  }
  return [pattern];
}

function matchingBraceIndex(pattern: string, openIndex: number): number {
  let depth = 0;
  for (let index = openIndex; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
  }
  return -1;
}

function splitBraceAlternatives(body: string): string[] {
  const alternatives: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
    } else if (char === "," && depth === 0) {
      alternatives.push(body.slice(start, index));
      start = index + 1;
    }
  }
  alternatives.push(body.slice(start));
  return alternatives;
}

export function globSegmentRegExp(segment: string): RegExp {
  const sources = expandWorkspaceBraces(segment).map((alternative) => {
    const escaped = alternative.replace(/[.+^${}()|[\]\\|]/gu, "\\$&");
    return escaped.replace(/\*/gu, "[^/]*").replace(/\?/gu, "[^/]");
  });
  const joined = sources.join("|");
  return new RegExp(sources.length === 1 ? `^${joined}$` : `^(?:${joined})$`, "u");
}
