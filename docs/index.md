---
title: Overview
permalink: /
description: "clawpatch is an automated code review tool that maps repos into semantic feature slices, reviews each with AI providers, persists findings, and creates explicit repair patches and PRs."
---

# Review a project

Install Clawpatch and configure an [installed coding agent](providers.md). From the repository root, initialize the project and review three features.

```bash
clawpatch init
clawpatch map
clawpatch review --limit 3 --jobs 3
clawpatch report
```

Inspect a finding with `clawpatch show --finding <id>`. The [patching guide](patching.md) covers applying a fix, checking validation results and explicitly opening a pull request. Clawpatch keeps project state in `.clawpatch/` so reviews can resume across runs.

Use `--json` for structured output. Progress and warnings go to stderr.

## Guides

- [Installation](install.md)
- [Quickstart](quickstart.md)
- [Configuration](configuration.md)
- [Feature Mapping](feature-mapping.md)
- [Code Review](code-review.md)
- [Findings](findings.md)
- [Patching](patching.md)
- [Reporting](reporting.md)
- [Validation](validation.md)
- [Providers](providers.md)
- [Safety](safety.md)
- [Release Prep](release-prep.md)
- [E2E with Gitcrawl](e2e-gitcrawl.md)
- [Initialization](initialization.md)

## Project

The [changelog](https://github.com/openclaw/clawpatch/blob/main/CHANGELOG.md) tracks recent releases. Product scope lives in [VISION.md](https://github.com/openclaw/clawpatch/blob/main/VISION.md), with implementation details in [spec.md](spec.md). Clawpatch uses the [MIT license](https://github.com/openclaw/clawpatch/blob/main/LICENSE).
