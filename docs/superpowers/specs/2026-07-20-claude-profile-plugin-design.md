# herdr plugin: Claude Profile Switcher

- **Plugin id:** `quinnjr.claude-profile`
- **Display name:** Claude Profile Switcher
- **Date:** 2026-07-20

## Purpose

Let the user switch and manage `claude-profile` profiles (`~/.local/share/claude-profiles/<name>`, selected via `CLAUDE_CONFIG_DIR`) from inside herdr, without dropping to a shell.

## Architecture

Follows the same shape as the already-installed `tds.keymap` plugin: a Node/TypeScript overlay pane driven by `@inquirer/prompts`, opened via a herdr action, talking back to herdr over the `herdr` CLI's JSON output.

```
herdr-plugin.toml       manifest: build, one overlay pane, one action
package.json            deps: @inquirer/prompts, @inquirer/core, smol-toml
open_palette.sh          -> herdr plugin pane open --plugin quinnjr.claude-profile --entrypoint palette
src/
  herdr-cli.ts           exec wrapper around `herdr`, origin-pane/workspace helpers, header banner
  profiles.ts            profile data layer (fs reads + shells out to claude-profile binary)
  palette.ts             overlay entrypoint: menu loop
```

## Data layer (`profiles.ts`)

- **Reads** (list, default, dir existence) go straight to the filesystem:
  `~/.local/share/claude-profiles/*` for the profile list, `~/.local/share/claude-profiles/.default` for the default marker. No parsing of the shell script's text output.
- **Mutations** (create, delete, set-default) shell out to the real `~/.local/bin/claude-profile` binary via `execFileSync`, so the existing name validation and the `rm -rf` confirm-guard stay in one canonical place instead of being reimplemented. `delete` pipes `"y\n"` on stdin to satisfy its interactive confirm (the palette already confirmed via its own prompt).
- `CLAUDE_CONFIG_DIR` of the *pane the user came from* is not inspectable through the herdr API (env vars aren't exposed), so "active profile for this pane" is not shown — only "default profile" and "known profiles" are.

## Palette menu (`palette.ts`)

Single-level `select` menu (back/exit like keymap's), items:

1. **Status** — prints default profile + full profile list with a `*` marker on the default. Stays in the overlay (console.log), loop continues.
2. **Switch this pane** — `select` a profile → `herdr pane send-text <origin_pane_id> "claude-profile use <name>"` then `herdr pane send-keys <origin_pane_id> enter`. Only affects the pane the palette was opened from.
3. **Open new workspace as…** — `select` a profile → `herdr workspace create --focus --env CLAUDE_CONFIG_DIR=<profile_dir> [--cwd <origin_cwd>]`.
4. **Open new tab as…** — same, `herdr tab create --workspace <origin_workspace_id> --focus --env CLAUDE_CONFIG_DIR=<profile_dir> [--cwd <origin_cwd>]`.
5. **Create profile** — `input` for a name → `claude-profile create <name>`.
6. **Set default profile** — `select` a profile → `claude-profile default <name>`.
7. **Delete profile** — `select` a profile → `confirm` in the overlay → `claude-profile delete <name>` (stdin `"y\n"`).

Cancel/Esc/Ctrl-C at any prompt returns to the top menu, matching keymap's `PaletteBack` idiom. One action per palette open, same as keymap (reopen to do another).

## Manifest (`herdr-plugin.toml`)

```toml
id = "quinnjr.claude-profile"
name = "Claude Profile Switcher"
version = "0.1.0"
min_herdr_version = "0.7.0"
description = "Switch and manage claude-profile profiles from inside herdr"
platforms = ["linux", "macos"]

[[build]]
command = ["npm", "ci"]

[[panes]]
id = "palette"
title = "Claude Profiles"
placement = "overlay"
command = ["node", "src/palette.ts"]

[[actions]]
id = "open_palette"
title = "Open Claude profile switcher"
contexts = ["workspace"]
command = ["bash", "open_palette.sh"]
```

## Install

`herdr plugin link /home/joseph/Projects/herdr-claude-profile`, then either bind a key to the `open_palette` action in `config.toml`, or trigger it with `herdr plugin action invoke open_palette --plugin quinnjr.claude-profile`.

## Out of scope

- No auto-detection of a pane's *current* active profile (not exposed by herdr).
- No remote/SSH-specific handling beyond what herdr's own `pane`/`workspace` commands already do.
- No changes to the existing `claude-profile` shell function/binary.
