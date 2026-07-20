import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as TOML from "smol-toml";

export const HEADER = buildHeader();
function buildHeader(): string {
  let name = "claude-profile";
  let version = "";
  const root = process.env.HERDR_PLUGIN_ROOT;
  if (root) {
    try {
      const toml = TOML.parse(readFileSync(join(root, "herdr-plugin.toml"), "utf8")) as {
        name?: string;
        version?: string;
      };
      if (toml.name) name = toml.name;
      if (toml.version) version = toml.version;
    } catch {
      // fall back to defaults
    }
  }
  const title = version ? `${name} · v${version}` : name;
  const bar = "─".repeat(title.length + 2);
  return `╭${bar}╮\n│ ${title} │\n╰${bar}╯`;
}

// inquirer renders the prompt as `${prefix} ${message}` — blank the prefix so
// the banner's first line sits flush at column 0 instead of getting indented.
export const NAV_THEME = { prefix: "" };
export function headed(text: string): string {
  return `\n${HEADER}\n\n${text}`;
}

// HERDR_SOCKET_PATH is already injected by whichever server spawned this
// process — never pass --session here, it would override that.
export function herdr(...args: string[]): any {
  const out = execFileSync("herdr", args, { encoding: "utf8" });
  return JSON.parse(out).result;
}

export function currentWorkspaceId(): string {
  const { workspaces } = herdr("workspace", "list");
  const ws = workspaces.find((w: any) => w.focused);
  if (!ws) throw new Error("no focused workspace found");
  return ws.workspace_id;
}

// The palette runs as an overlay pane, so it is the focused pane while open.
// herdr hands us the pane/workspace the user actually came from via
// HERDR_PLUGIN_CONTEXT_JSON as focused_pane_id / focused_pane_cwd.
export function originPaneId(): string {
  const raw = process.env.HERDR_PLUGIN_CONTEXT_JSON;
  if (raw) {
    const pid = JSON.parse(raw).focused_pane_id;
    if (typeof pid === "string" && pid) return pid;
  }
  throw new Error("no focused_pane_id in HERDR_PLUGIN_CONTEXT_JSON");
}

export function originCwd(): string | undefined {
  const raw = process.env.HERDR_PLUGIN_CONTEXT_JSON;
  if (raw) {
    const cwd = JSON.parse(raw).focused_pane_cwd;
    if (typeof cwd === "string" && cwd) return cwd;
  }
  return undefined;
}

// Set when the origin pane is owned by an agent (e.g. "claude") rather than a
// bare shell — send-text would type into that agent's prompt box, not a
// shell, so callers must check this before sending a command via send-text.
export function originAgent(): string | undefined {
  const raw = process.env.HERDR_PLUGIN_CONTEXT_JSON;
  if (raw) {
    const agent = JSON.parse(raw).focused_pane_agent;
    if (typeof agent === "string" && agent) return agent;
  }
  return undefined;
}
