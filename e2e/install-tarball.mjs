// Installs the packed packages into the named fixtures, so tests run what users get from npm.
// The tarball is unpacked by hand because its checksum changes with every build, which would
// make a frozen lockfile fail.
import { execFileSync, execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join, relative } from "node:path";

const root = join(import.meta.dirname, "..");

function pack(name, file) {
  const tarball = join(import.meta.dirname, ".packed", file);
  execSync(`pnpm --filter ${name} pack --out "${tarball}"`, { cwd: root, stdio: "inherit" });
  return tarball;
}

function install(tarball, name, fixture) {
  const target = join(import.meta.dirname, "fixtures", fixture, "node_modules", name);
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  // A relative path with forward slashes works in both GNU tar and the tar that ships with Windows.
  const archive = relative(target, tarball).replaceAll("\\", "/");
  execFileSync("tar", ["-xzf", archive, "--strip-components=1"], { cwd: target, stdio: "inherit" });
}

const fixtures = process.argv.slice(2);
const unlockkit = pack("unlockkit", "unlockkit.tgz");
for (const fixture of fixtures) install(unlockkit, "unlockkit", fixture);
if (fixtures.includes("angular")) {
  install(pack("@unlockkit/angular", "angular.tgz"), "@unlockkit/angular", "angular");
}
