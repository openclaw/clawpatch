# Shared Maintainer Skills

Crabbox owns the [maintainer skill](https://github.com/openclaw/crabbox/blob/6b3bbea1b6b999e440c5f945280e2a58841602f9/skills/crabbox/SKILL.md).
Install it before running Crabbox proof.

If the install location already has a `crabbox` directory or symlink, move that
entry outside all skill discovery directories. Move the symlink itself and keep
its target intact. Install only when the location has no `crabbox` entry.

```sh
gh skill install openclaw/crabbox skills/crabbox --pin 6b3bbea1b6b999e440c5f945280e2a58841602f9 --dir "$HOME/.agents/skills"
```

Read the complete installed `~/.agents/skills/crabbox/SKILL.md` and its required
references before use. Honor an alternate installation location configured by
the operator. If the skill is missing, report that prerequisite.

Repository test, platform, live-access, and approval rules still apply. Installing
a skill grants no credentials or authority to run remote or live operations.
Follow the [source comment rules](../../AGENTS.md#source-comments) for repository-owned tooling.
Keep Crabbox skill changes in its owner repository.
