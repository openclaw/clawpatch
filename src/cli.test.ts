import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { helpText, parseArgs } from "./cli.js";

const commands = [
  "init",
  "map",
  "status",
  "review",
  "ci",
  "report",
  "show",
  "next",
  "triage",
  "fix",
  "open-pr",
  "revalidate",
  "doctor",
  "clean-locks",
] as const;

describe("CLI help", () => {
  it("lists every registered command in dispatch order", () => {
    const help = helpText();

    expect(help).toBe(`clawpatch: automated code review that lands fixes

Usage:
  clawpatch [global flags] <command> [flags]

Commands:
${commands.map((command) => `  ${command}`).join("\n")}

Global flags:
  --root <path>
  --state-dir <path>
  --config <path>
  --json
  --plain
  -q, --quiet
  -v, --verbose
  --debug
  --no-color
  --no-input
  -h, --help
  --version
`);
  });

  it("keeps the website command list in sync with help", async () => {
    const html = await readFile(new URL("../website/index.html", import.meta.url), "utf8");
    const list = html.split('id="commands"')[1]?.split("</ul>")[0] ?? "";
    const documented = [...list.matchAll(/<code>clawpatch ([a-z-]+)<\/code>/gu)].map(
      (match) => match[1],
    );
    expect(documented).toEqual(commands);
  });

  it.each(commands)("renders registered help for %s", (command) => {
    const help = helpText(command);

    expect(help).toMatch(new RegExp(`^clawpatch ${command}\\n\\nUsage:\\n`));
    expect(help).toContain("\nFlags:\n");
    expect(help).toContain("  --json\n");
    expect(help.endsWith("\n")).toBe(true);
    expect(parseArgs([command, "--help"])).toMatchObject({ command, help: true });
  });

  it("keeps command-specific option descriptions", () => {
    expect(helpText("review")).toContain("--mode <default|deslopify>");
    expect(helpText("review")).toContain("-q, --quiet");
    expect(helpText("ci")).toContain("see clawpatch review --help for details");
    expect(helpText("next")).toContain("--status <status>  default: open");
    expect(helpText("triage")).toContain("--status <open|false-positive|fixed|wont-fix|uncertain>");
    expect(helpText("revalidate")).toContain("clawpatch revalidate --since <ref> [flags]");
  });

  it("falls back to root help for unknown command help requests", () => {
    expect(helpText("revie")).toBe(helpText());
  });
});

describe("CLI option values", () => {
  it.each(commands)("rejects blank or missing values before dispatching %s", (command) => {
    const flags = [...helpText(command).matchAll(/^  (--[a-z-]+) </gmu)].map((match) => match[1]!);
    if (flags.includes("--output")) flags.push("-o");
    for (const flag of ["--root", "--state-dir", "--config", ...flags]) {
      for (const values of [[], [""], [" \t "], ["--json"]]) {
        expect(() => parseArgs([command, flag, ...values])).toThrow(`missing value for ${flag}`);
      }
    }
  });

  it("rejects an invalid selector even when another occurrence has a value", () => {
    expect(() => parseArgs(["review", "--project", "", "--project", "web"])).toThrow(
      "missing value for --project",
    );
    expect(() => parseArgs(["report", "--project", "web", "--project", " "])).toThrow(
      "missing value for --project",
    );
  });

  it("preserves nonblank paths, including spaces and the stdin marker", () => {
    expect(parseArgs(["report", "-o", " report output.md "]).flags).toEqual({
      output: " report output.md ",
    });
    expect(parseArgs(["review", "--prompt-file", "-"]).flags).toEqual({ promptFile: "-" });
  });
});
