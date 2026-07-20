# Claude Profile Switcher (herdr plugin)

`quinnjr.claude-profile` — switch and manage `claude-profile` profiles
(`~/.local/share/claude-profiles/<name>`, selected via `CLAUDE_CONFIG_DIR`)
from inside [herdr](https://herdr.dev) without dropping to a shell.

## Requirements

- [herdr](https://herdr.dev) >= 0.7.0
- Node.js (for the palette pane and build step)
- `~/.local/bin/claude-profile` — the underlying CLI this plugin wraps for
  `create` / `default` / `delete` operations

## Install

```sh
herdr plugin link /home/joseph/Projects/herdr-claude-profile
```

Then bind a key to the `open_palette` action in `~/.config/herdr/config.toml`,
or trigger it manually:

```sh
herdr plugin action invoke open_palette --plugin quinnjr.claude-profile
```

## What it does

Opens an overlay palette with:

- **Status** — shows the default profile and full profile list.
- **Switch this pane** — runs `claude-profile use <name>` in the pane the
  palette was opened from. Refuses if that pane is running an agent (e.g.
  `claude`) rather than a plain shell, since sending text would type into the
  agent's prompt instead of running a command.
- **Open new workspace as…** / **Open new tab as…** — opens a fresh
  workspace/tab with `CLAUDE_CONFIG_DIR` pre-set for the chosen profile, so a
  `claude` launched there uses it automatically. Doesn't touch the pane you
  came from.
- **Create profile** / **Set default profile** / **Delete profile** — thin
  wrappers around the real `~/.local/bin/claude-profile` script, so name
  validation and the delete confirm-guard stay in one place.

See `docs/superpowers/specs/2026-07-20-claude-profile-plugin-design.md` for
the full design.

## Project structure

```
herdr-plugin.toml    Plugin manifest: pane, action, and build config
open_palette.sh       Entrypoint invoked by the open_palette action
src/palette.ts        Overlay palette UI (inquirer-based)
src/profiles.ts        Profile listing/create/default/delete
src/herdr-cli.ts      herdr JSON-RPC helpers and plugin context readers
```

## Development

```sh
npm ci
node src/palette.ts
```

Running `src/palette.ts` directly outside herdr will fail on the herdr calls
that expect `HERDR_SOCKET_PATH` / `HERDR_PLUGIN_CONTEXT_JSON` to be set —
easiest to iterate is `herdr plugin link` against this directory and trigger
the palette from a running herdr session.
