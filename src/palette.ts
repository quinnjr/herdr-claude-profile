import { ExitPromptError } from "@inquirer/core";
import { Separator, confirm, input, select } from "@inquirer/prompts";
import { currentWorkspaceId, headed, herdr, NAV_THEME, originAgent, originCwd, originPaneId } from "./herdr-cli.ts";
import { createProfile, defaultProfile, deleteProfile, listProfiles, profileDir, setDefaultProfile, validName } from "./profiles.ts";

class PaletteBack extends Error {}
const BACK = "__back__";
const EXIT = "__exit__";

const MENU = [
  { value: "status", name: "Status" },
  { value: "switch_pane", name: "Switch this pane" },
  { value: "new_workspace", name: "Open new workspace as…" },
  { value: "new_tab", name: "Open new tab as…" },
  { value: "create", name: "Create profile" },
  { value: "set_default", name: "Set default profile" },
  { value: "delete", name: "Delete profile" },
];

async function pickAction(): Promise<string> {
  return select({
    message: headed("Claude profiles"),
    theme: NAV_THEME,
    choices: [{ name: "❯ Exit", value: EXIT }, new Separator(), ...MENU],
  });
}

async function pickProfile(message: string): Promise<string> {
  const profiles = listProfiles();
  if (!profiles.length) {
    console.log("no profiles found — create one first");
    throw new PaletteBack();
  }
  const def = defaultProfile();
  const value = await select({
    message: headed(message),
    theme: NAV_THEME,
    choices: [
      { name: "❮ Back", value: BACK },
      new Separator(),
      ...profiles.map((p) => ({ name: p === def ? `${p}  (default)` : p, value: p })),
    ],
  });
  if (value === BACK) throw new PaletteBack();
  return value;
}

function printStatus(): void {
  const profiles = listProfiles();
  const def = defaultProfile();
  if (!profiles.length) {
    console.log("no profiles found. Create one from this palette, or `claude-profile create <name>`.");
    return;
  }
  console.log(`default profile: ${def ?? "(none set)"}`);
  console.log("profiles:");
  for (const p of profiles) {
    console.log(`  ${p === def ? "*" : " "} ${p}`);
  }
}

async function switchPane(): Promise<void> {
  const agent = originAgent();
  if (agent) {
    console.log(
      `refusing: the pane this palette was opened from is running an agent (${agent}), ` +
        "not a shell — sending text would type into its prompt instead of running a command. " +
        "Open the palette from a plain shell pane instead, or use one of the 'Open new ... as…' actions.",
    );
    return;
  }
  const name = await pickProfile("Switch this pane to which profile?");
  const paneId = originPaneId();
  herdr("pane", "send-text", paneId, `claude-profile use ${name}`);
  herdr("pane", "send-keys", paneId, "enter");
  console.log(`sent 'claude-profile use ${name}' to the origin pane`);
}

async function newWorkspaceAs(): Promise<void> {
  const name = await pickProfile("Open a new workspace as which profile?");
  const args = ["workspace", "create", "--focus", "--env", `CLAUDE_CONFIG_DIR=${profileDir(name)}`];
  const cwd = originCwd();
  if (cwd) args.push("--cwd", cwd);
  herdr(...args);
  console.log(`opened new workspace as profile '${name}'`);
}

async function newTabAs(): Promise<void> {
  const name = await pickProfile("Open a new tab as which profile?");
  const args = [
    "tab",
    "create",
    "--workspace",
    currentWorkspaceId(),
    "--focus",
    "--env",
    `CLAUDE_CONFIG_DIR=${profileDir(name)}`,
  ];
  const cwd = originCwd();
  if (cwd) args.push("--cwd", cwd);
  herdr(...args);
  console.log(`opened new tab as profile '${name}'`);
}

async function createProfileFlow(): Promise<void> {
  const name = (await input({ message: headed("New profile name (empty to cancel):") })).trim();
  if (!name) throw new PaletteBack();
  if (!validName(name)) {
    console.log("invalid name — use letters, numbers, '.', '_' or '-', starting with a letter or number");
    return;
  }
  try {
    process.stdout.write(createProfile(name));
  } catch (err) {
    console.log(`error: ${(err as Error).message}`);
  }
}

async function setDefaultFlow(): Promise<void> {
  const name = await pickProfile("Set which profile as default?");
  process.stdout.write(setDefaultProfile(name));
}

async function deleteFlow(): Promise<void> {
  const name = await pickProfile("Delete which profile?");
  if (!(await confirm({ message: `Delete profile "${name}" and all its data?`, default: false }))) {
    throw new PaletteBack();
  }
  try {
    process.stdout.write(deleteProfile(name));
  } catch (err) {
    console.log(`error: ${(err as Error).message}`);
  }
}

async function run(action: string): Promise<void> {
  switch (action) {
    case "status":
      printStatus();
      return;
    case "switch_pane":
      return switchPane();
    case "new_workspace":
      return newWorkspaceAs();
    case "new_tab":
      return newTabAs();
    case "create":
      return createProfileFlow();
    case "set_default":
      return setDefaultFlow();
    case "delete":
      return deleteFlow();
  }
}

async function main() {
  try {
    while (true) {
      const action = await pickAction();
      if (action === EXIT) break;
      try {
        await run(action);
      } catch (err) {
        if (err instanceof PaletteBack || err instanceof ExitPromptError) continue;
        console.log(`error: ${(err as Error).message}`);
      }
      if (action !== "status") return; // one mutating action per palette open, like keymap
    }
  } catch (err) {
    if (!(err instanceof ExitPromptError)) throw err;
    // clean exit: Esc or Ctrl+C/Ctrl+D at any prompt
  }
}

const isMain = process.argv[1] !== undefined && import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  main();
}
