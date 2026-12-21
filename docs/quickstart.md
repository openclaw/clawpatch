---
title: Quickstart
description: "Map a project, review findings and validate a fix"
---

# Quickstart

## Prerequisites

[Install Clawpatch](install.md) and authenticate a [supported provider](providers.md). The examples use the default Codex CLI unless a command selects another provider.

## 1. Initialize

```bash
cd your-project
clawpatch init
```

This creates `.clawpatch/` with:

- `config.json` - project configuration
- `project.json` - detected project metadata
- `features/` - feature records (created by `map`)
- `findings/` - review findings (created by `review`)
- `patches/` - patch attempts (created by `fix`)

Check project detection:

```bash
clawpatch status
```

## 2. Map features

```bash
clawpatch map
```

The [mapping guide](feature-mapping.md) lists supported languages, frameworks and project layouts. Preview the map without writing feature records.

```bash
clawpatch map --dry-run
```

Check mapped features:

```bash
clawpatch status --json | jq '.features'
```

## 3. Review

Review a few features in parallel:

```bash
clawpatch review --limit 3 --jobs 3
```

Using Grok instead of the default Codex provider:

```bash
clawpatch review --provider grok --limit 3 --jobs 3
```

This:

- Selects 3 pending features
- Reviews them in parallel with 3 workers
- Calls the selected provider (Codex or Grok CLI) for each
- Persists findings under `.clawpatch/findings/`
- Updates feature status

Progress goes to stderr, so you can pipe stdout:

```bash
clawpatch review --limit 5 --json | jq '.findings'
```

## 4. Generate report

```bash
clawpatch report
```

Filter by severity:

```bash
clawpatch report --severity high
```

Save to file:

```bash
clawpatch report -o report.md
```

## 5. Fix a finding

List findings:

```bash
clawpatch report --status open
```

Fix one:

```bash
clawpatch fix --finding <findingId>
```

This:

- Validates worktree is clean
- Calls provider with patch instructions
- Runs validation commands
- Records patch attempt
- Reports changed files and validation results

Inspect `git diff` after the repair. Commit manually when satisfied, or use
`clawpatch open-pr --patch <patchAttemptId>` to publish the recorded patch files
as a PR explicitly. See [Patching](patching.md#opening-a-pr).

## 6. Revalidate

After manual edits or to re-check a finding:

```bash
clawpatch revalidate --finding <findingId>
```

## Common workflows

### Review entire project

```bash
clawpatch review --limit 999 --jobs 4
```

### Review specific feature

```bash
clawpatch review --feature <featureId>
```

### Review with different model

```bash
clawpatch review --provider claude --model <model> --limit 5
```

### Review with explicit Codex reasoning effort

```bash
clawpatch review --model gpt-5.5 --reasoning-effort xhigh --limit 5
```

### Filter report by category

```bash
clawpatch report --category security
```

### Check provider status

```bash
clawpatch doctor
```

### Clean stale locks

If a review run was interrupted:

```bash
clawpatch clean-locks --stale-only
```

## Output formats

All commands support `--json` for machine-readable output:

```bash
clawpatch map --json
clawpatch review --json
clawpatch status --json
```

## Next steps

- [Feature Mapping](feature-mapping.md) - How features are discovered
- [Code Review](code-review.md) - Review process details
- [Patching](patching.md) - Fix workflow explained
- [Configuration](configuration.md) - Customize behavior
- [Providers](providers.md) - Provider options
