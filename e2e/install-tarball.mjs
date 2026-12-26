// Installs the packed package into the named fixtures, so tests run what users get from npm.
// The tarball is unpacked by hand because its checksum changes with every build, which would
// make a frozen lockfile fail.
import { execFileSync, execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dirname, "..");
const tarball = join(import.meta.dirname, ".packed", "unlockkit.tgz");

execSync(`pnpm --filter unlockkit pack --out "${tarball}"`, {
  cwd: root,
  stdio: "inherit",
});

for (const fixture of process.argv.slice(2)) {
  const target = join(import.meta.dirname, "fixtures", fixture, "node_modules", "unlockkit");
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  // A relative path with forward slashes works in both GNU tar and the tar that ships with Windows.
  const archive = relative(target, tarball).replaceAll("\\", "/");
  execFileSync("tar", ["-xzf", archive, "--strip-components=1"], { cwd: target, stdio: "inherit" });
}
