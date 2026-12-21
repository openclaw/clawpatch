---
title: Feature Mapping
description: "How clawpatch maps repositories into reviewable feature slices"
---

# Feature Mapping

`clawpatch map` creates durable feature records under `.clawpatch/features/`.

```bash
clawpatch map
clawpatch map --dry-run
clawpatch map --source auto
clawpatch map --source agent --provider codex
```

A feature is a reviewable slice with:

- title and summary
- kind
- entrypoints
- owned files
- context files
- likely tests
- tags
- trust boundaries
- status and lock metadata

Supported deterministic mappers today:

- npm package bins
- selected root and workspace package scripts
- Node/TypeScript workspace packages from `package.json` workspaces, `pnpm-workspace.yaml`, and common package folders
- package-less Node/TypeScript app roots under monorepo folders such as
  `apps/*` and `packages/*` when source files or positive framework signals are
  present
- Nx project metadata from `project.json`, including project names, source roots, project types, and target names
- Turborepo `turbo.json` metadata for workspace-aware validation commands and feature context
- bounded Node/TypeScript source groups under `src/`, `lib/`, `app/`,
  `pages/`, `scripts/`, `server/`, and `api/`, with oversized flat
  directories split by repeated filename families
- React Router `<Route path element>` declarations and React components in
  root or nested frontend packages such as `frontend/`, `client/`, `web/`,
  workspaces, and packages under `apps/` or `packages/`
- Express, Fastify, and Hono string-literal route declarations in root or
  workspace Node packages
- Next.js `app/` and `pages/` routes at the repo root or inside discovered monorepo projects
- Go `cmd/*/main.go`
- Go `internal/*` packages
- Python project metadata, console scripts, root app files, bounded source groups,
  pytest suites, and Flask/FastAPI/Django routes
- Java and Kotlin JVM semantic role groups, plus Kotlin Android semantic role
  groups including Hilt, Dagger, Koin, and Metro
- Ruby project metadata, executables, source groups, RSpec/Minitest suites,
  Rails configs, routes, views, assets, and database files
- Rust Cargo commands, libraries, workspace crates, integration tests, and
  bounded source groups under each package `src/` (entrypoint `lib.rs` /
  `main.rs` / bin files stay on command and library features)
- C/C++/CUDA standalone `main()` files, CMake targets, autotools targets, and
  bounded loose source groups
- C#/.NET projects from `.sln`, `.slnx`, `.csproj`, `.fsproj`, and `.vbproj`,
  ASP.NET Core controllers, minimal API endpoints, C#/F#/Visual Basic source
  groups, and .NET test projects
- SwiftPM executable targets, library targets, and test suites
- nested SwiftPM packages
- Apple/Xcode projects from `project.yml`, `.xcodeproj`, or `.xcworkspace`
- Java/Kotlin Gradle modules from `settings.gradle(.kts)` and `build.gradle(.kts)`
- Java/Kotlin Maven modules from root and nested `pom.xml` files, including
  multi-module projects
- Laravel/PHP projects from `composer.json` and `artisan`, including controllers
  referenced by routes, form requests, Artisan commands, jobs, services, models,
  migrations, seeders, Composer scripts, and grouped PHP test suites
- common config files

The default mapper does not call a model. It uses repo conventions and cheap
filesystem walks, skips symlinked directories, and excludes common generated
folders. `map` emits progress to stderr unless `--quiet` is set, including
deterministic mapper start/done events, agent mapper decisions, write progress,
and elapsed time. JSON output stays on stdout.

When deterministic mapping is too shallow, `clawpatch map --source auto` can ask
the configured provider to split the repository into reviewable feature slices.
`--source auto` runs the deterministic mapper first and invokes the agent mapper
only when the result is weak, such as no features, only config features, very low
source coverage, or one/two features for a larger source tree. `--source agent`
forces the provider-backed mapper and adds its slices to the deterministic map
instead of retiring deterministic coverage. The agent mapper is read-only,
receives a bounded repository inventory rather than the whole repo, and Clawpatch
validates that every returned path exists inside the repository before writing
features. Agent-derived features use `source: agent-mapper` and include the
mapper reason in the feature summary.

For large Node/TypeScript repositories, package features include package
metadata such as `package.json`, TypeScript config, Vitest config, docs,
entrypoints, source overview files, and nearby tests. Source groups are split by
directory and then by common semantic subdomains such as runtime, commands,
auth, storage, monitor, webhook, setup, server, and client before falling back
to bounded chunks.
Generated/build outputs such as `node_modules`, `dist`, `build`, `.next`, and
generated source folders are not owned by Node review features.
Selected `package.json` scripts are mapped for the root package and discovered
workspace packages, with workspace script titles including the package name.
Workspace packages under generic extension/plugin roots such as `extensions/*`
and `plugins/*` are tagged as extension packages and keep package metadata,
source, docs, and tests together as review context.

In JavaScript/TypeScript monorepos, project discovery runs before framework
mapping. Workspace packages, Nx projects, and package-less app roots with source
or positive framework signals are normalized into project roots, so framework
mappers can apply the same heuristics to `apps/*` and `packages/*` that they
apply at the repository root. Hoisted Next route mapping uses positive evidence
such as local Next commands, local Next config, App Router files, or Pages API
files instead of trying to enumerate every non-Next config file. Feature tags
include project name and project root metadata, enabling commands such as:

```bash
clawpatch review --project apps/web --limit 10
clawpatch review --project web --limit 10
clawpatch report --project web --status open
clawpatch next --project web
```

When an Nx project target is available, nearby tests use the project-scoped
command, such as `yarn nx test web`, instead of a repository-wide test command.

Package-less projects under `packages/*` also cover nested Node/TypeScript
sources outside conventional folders, such as `packages/core/governance/types.ts`.
After conventional and framework mapping, remaining sources get one bounded
source-group owner in the nearest discovered package-like directory. Explicit
`package.json` and `project.json` boundaries retain control of their subtrees;
fallback mapping does not expand an explicit project's declared source scope.
Workspace and configured excludes, generated files, and symlinks remain excluded.

Workspace declarations in `package.json` and `pnpm-workspace.yaml` support
brace alternatives such as `packages/{web,api}` and exclusions such as
`!packages/{demo,legacy}/**`. A brace pattern may contain up to 4,096 characters
and expand to at most 1,024 paths. Mapping stops with an error if either
limit is exceeded, so a partial exclusion list cannot change package selection.

When Turborepo metadata is available, mapped workspace features use filtered
Turbo validation commands such as `pnpm turbo run test --filter web`. The root
`packageManager` field takes precedence over lockfile detection. Turbo uses
`pnpm-workspace.yaml` for pnpm and `package.json` workspaces for npm, Yarn and
Bun. Packages outside that manifest keep local validation commands. Clawpatch
does not execute Turbo during mapping and leaves task dependency expansion to
Turbo when validation commands run.

React mapping discovers packages with a React dependency, including common
nested frontend directories. It maps React Router route declarations to the
component they render when the component can be resolved from a local import or
lazy import, and also maps page/component files under `src/pages` and
`src/components` as UI-flow slices.
Native app mappers use the same bounded grouping model. SwiftPM packages can be
discovered below the repo root, Apple projects are grouped by Swift source area,
Gradle modules are grouped from `src/main`, `src/test`, and `src/androidTest`,
and Maven modules are grouped from `src/main` and `src/test`. Root Gradle
projects get default `gradle`/`./gradlew` build and test commands; root Maven
projects get default `mvn`/`./mvnw` compile and test commands.
Java and Kotlin files in Gradle modules, plus Java files in Maven modules, also
get role-oriented review slices when code evidence identifies web entrypoints,
services, persistence boundaries, external clients, configuration, framework
components, extension boundaries, Android UI entrypoints, ViewModels, data
boundaries, or dependency injection.
Kotlin dependency-injection evidence includes Hilt, Dagger, Koin, and Metro
annotations and imports.

C#/.NET mapping reads solution/project files and C#/F#/Visual Basic source
without executing MSBuild. It emits project records, bounded source groups,
test-project records, ASP.NET Core controller routes, and minimal API routes. Default
validation commands are only generated when there is a single clear solution or
project target; ambiguous workspaces stay command-null rather than guessing.
Common generated outputs such as `bin/`, `obj/`, `TestResults/`, and `.g.cs`
files are skipped.

C/C++ mapping covers generic project shapes only: standalone source files with
`main()`, CMake `add_executable` / `add_library`, and autotools `bin_PROGRAMS` /
`lib_LTLIBRARIES`. It deliberately avoids project-specific C dialects such as
php-src extension metadata. CUDA `.cu` and `.cuh` files are mapped through the
same C/C++ shapes, including legacy `FindCUDA` `cuda_add_executable` and
`cuda_add_library` calls; CUDA targets are tagged `cuda` and carry the
`concurrency` trust boundary. Source files not owned by any build target are
grouped per directory into bounded, low-confidence source groups.

Python mapping covers `pyproject.toml`, `setup.cfg`, `setup.py`, and
`requirements.txt` metadata; uv workspace members declared by
`[tool.uv.workspace]`; `[project.scripts]`, `[tool.poetry.scripts]`,
`setup.cfg` `console_scripts`, and `setup.py` console script entry points; root
app files; source groups under common Python source roots including `web/`;
pytest files; Flask `@*.route(...)` handlers; FastAPI `@*.get(...)` /
`@*.api_route(...)` handlers; and conservative Django `urls.py` `path(...)`,
`re_path(...)`, and legacy `url(...)` declarations. Flask and FastAPI route
methods are read from list, tuple, or set literals. FastAPI paths can be
positional strings or literal `path=` keywords. Django route paths are normalized
from literal route strings and simple named regex groups, and literal
`include("module.urls")` routes are expanded under their mount prefixes. Default
Python command detection covers pytest, ruff, mypy, pyright, and black.

Ruby mapping covers project metadata, executables, source groups, RSpec and
Minitest suites, Rails app structure, and literal Rails root and HTTP verb
routes. Rails legacy `config/secrets.yml`,
`config/database.yml`, and `config/initializers/secret_token.rb` are not mapped
as reviewable config because they can contain provider-sensitive secrets.

Known gaps:

- Express/Fastify/Hono route mapping is conservative and does not infer
  prefixes from cross-file router mounts such as `app.use("/api", router)`,
  `fastify.register(..., { prefix })`, or `app.route("/api", subApp)`
- Laravel route parsing is convention-based and does not execute Laravel route
  discovery; literal fluent and array-style group prefixes are supported, while
  dynamic prefixes remain unresolved
- C#/.NET mapping does not evaluate MSBuild conditions, imported props/targets,
  or runtime route conventions
- import context is bounded and mapper-specific, rather than a complete dependency graph
- agent mapping depends on provider quality and validates paths but not semantic intent

## Optional HTTP relations

For a Node/TypeScript frontend and Rust backend that share one HTTP path
namespace, opt in with explicit, non-overlapping repository-relative roots:

```sh
clawpatch map --link-http frontend:backend --json
clawpatch review --link-http frontend:backend --limit 3
```

The root pair asserts which client and service belong together. Clawpatch does
not discover deployment origins, proxy rules, or service topology. The output
contains **candidate** HTTP relations, not proof of runtime connectivity.
Verify routing before relying on a relation in a finding.

The first version matches unescaped literal `fetch("/path")` (GET) and
`fetch("/path", { method: "POST" })` calls to Rust `#[get("/path")]`,
`#[post("/path")]`, `put`, `patch`, `delete`, `head`, or `options` attributes.
Caller scanning supports `.js`, `.ts`, `.mjs`, `.cjs`, `.mts`, and `.cts`; JSX/TSX
files are skipped. Matching uses the standard HTTP method and exact literal path. Additional fetch options, computed values,
template literals, escaped literals, whitespace in paths, query strings, fragments,
absolute URLs, parameters, wildcard paths,
Axios, and other handler syntaxes are unsupported. Comments and string contents
are skipped. JavaScript tokenization follows [js-tokens](https://github.com/lydell/js-tokens)
lexical coverage; files that exceed tokenizer limits are skipped. Actix-shaped `web::scope(...)` and any Rust `.mount(...)` call disable the pass
because their prefixes are unresolved, including mounts in helpers whose server
was constructed elsewhere. External prefixes and macro-generated
routes remain outside this heuristic; the supplied roots must use the same path
namespace. Multiple recognized handlers for the same method/path are ambiguous
and produce no link, even when declared in one file.

Mapping returns an `http` object containing `relations`, `omitted`, and
`skippedReason`; `--dry-run` returns it too. Each relation identifies the HTTP
method/path, caller and handler files/lines, and the features owning those files.
Default mapping output and stored feature slices remain unchanged. Reviews with
this flag recompute relations from current source, then append up to three
counterpart files to an ephemeral prompt copy after existing context. Existing
context-file and per-file prompt limits still apply, including omission reporting.
Review without the flag never adds HTTP context. Mapping alone does not enable
it for later reviews, fixes, revalidation, or `ci` runs.

The scan honors configured include/exclude filters and normal mapper directory
exclusions, skips symlinks, and links only files owned by active features. It
scans at most 500 source files, 256,000 bytes per file, and 8,000,000 bytes total;
exceeding a scan budget returns no relations with a reason rather than matching
against an incomplete inventory. Output is sorted by source path and declaration
order and limited to 200 relations; `omitted` counts links dropped by that output
limit. The three-file review context limit is applied independently for each
feature, so a broad co-owner cannot suppress context for a narrower feature. There is no graph storage
or feature schema migration.
