# Repository Guidelines

## Project Structure & Module Organization

`clawpatch` is a TypeScript CLI. Source lives in `src/`, with the CLI entry in
`src/cli.ts`, workflow orchestration in `src/app.ts` and `src/workflow.test.ts`,
and feature mappers under `src/mappers/`. Tests sit beside implementation files
as `*.test.ts`. Build output is generated into `dist/` and should not be edited.
User documentation is in `docs/`; the static website assets are in `website/`.

## Build, Test, and Development Commands

Use pnpm with Node 22.x (22.13+), 24.x, or 26+ for pnpm 11 and Vitest 5 development. The published
CLI continues to support Node 22 or newer.
Keep `@types/node` on the Node 22 major to typecheck against that runtime floor.

- `pnpm build`: clean and compile the package with `tsconfig.build.json`.
- `pnpm typecheck`: run TypeScript checks without emitting files.
- `pnpm lint`: run Oxlint using `oxlint.json`.
- `pnpm format`: rewrite files with Oxfmt.
- `pnpm format:check`: verify formatting without writing changes.
- `pnpm test`: run the Vitest suite.
- `pnpm test:coverage`: run the full suite with V8 coverage reports in `coverage/`.
- `pnpm test src/mapper.test.ts`: run one focused test file.

For local CLI checks, build first, then run `node dist/cli.js <command>`.

## Coding Style & Naming Conventions

Write ESM TypeScript. Prefer small pure helpers, explicit return values for
shared functions, and existing mapper patterns before adding new abstractions.
Use two-space indentation as enforced by Oxfmt. Name files by domain
(`provider.ts`, `detect.ts`, `mappers/python.ts`) and keep tests named
`<module>.test.ts`. Keep generated output, local state, and fixture churn out of
commits unless the change explicitly requires it.

## Testing Guidelines

Vitest is the test framework. Add or update focused tests for any behavior
change, especially mapper coverage, workflow state transitions, provider command
construction, and validation behavior. Prefer targeted test runs while
developing, then run `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
before handing off.

## Commit & Pull Request Guidelines

History uses short semantic subjects such as `fix(provider): quote codex exec
args correctly on Windows` and `feat(mapper): support monorepo Next project
mapping`. Keep commits scoped and descriptive. PRs should explain the behavior
change, link related issues, mention user-facing docs or changelog updates when
needed, and include the exact checks run. Add screenshots only for website or
rendered-doc changes.

**MUST:** Keep **Allow edits from maintainers** enabled for this PR so maintainers
can help update the branch when needed.

## Security & Configuration Tips

Do not commit `.clawpatch/` state, credentials, provider transcripts with
secrets, or generated `dist/` edits. Provider output is schema-validated; keep
new provider or mapper code conservative about reading secret-bearing files.

## Source comments

Write first-party source without explanatory comments. Use clear names and control
flow. Cover important invariants with tests.

When removing source comments, preserve legal notices, shebangs, required type
tags, compiler and tooling directives, and comments with a verified external
consumer. Preserve runtime strings, docstrings and fixtures. Leave generated and
vendored code intact. Remove trailing whitespace and redundant blank lines left by
the removed comments.

The configuration tests mutate one set of defaults and check that another stays
independent. [Configuration tests](src/config.test.ts)

## Shared Maintainer Skills

Before Crabbox work, read [shared skill installation](.agents/skills/AGENTS.md).
