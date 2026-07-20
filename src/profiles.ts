import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const DATA_DIR = join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share"), "claude-profiles");
const DEFAULT_FILE = join(DATA_DIR, ".default");
const CP_BIN = join(homedir(), ".local/bin/claude-profile");

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function validName(name: string): boolean {
  return NAME_RE.test(name);
}

export function profileDir(name: string): string {
  return join(DATA_DIR, name);
}

export function listProfiles(): string[] {
  if (!existsSync(DATA_DIR)) return [];
  // Dirent.isDirectory() doesn't follow symlinks (unlike statSync), so a
  // profile dir that's a symlink needs an explicit re-stat to still count.
  return readdirSync(DATA_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() || (d.isSymbolicLink() && statSync(join(DATA_DIR, d.name)).isDirectory()))
    .map((d) => d.name)
    .sort();
}

export function defaultProfile(): string | undefined {
  if (!existsSync(DEFAULT_FILE)) return undefined;
  const name = readFileSync(DEFAULT_FILE, "utf8").trim();
  return name || undefined;
}

// Mutations shell out to the real claude-profile script so its name
// validation and (for delete) rm -rf confirm-guard stay in one place.
function runCp(args: string[], input?: string): string {
  return execFileSync(CP_BIN, args, { encoding: "utf8", input: input ?? "" });
}

export function createProfile(name: string): string {
  return runCp(["create", name]);
}

export function setDefaultProfile(name: string): string {
  return runCp(["default", name]);
}

// The script's own confirm prompt is satisfied with "y\n" on stdin — the
// palette already confirmed via its own inquirer prompt before calling this.
export function deleteProfile(name: string): string {
  return runCp(["delete", name], "y\n");
}
