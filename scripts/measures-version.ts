/**
 * Names the way games are measured: a hash of the code behind the statistics
 * worker. The results are kept in the browser under this name, so games are
 * only measured again after a change to that code, not after every new version
 * of the app.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const WORKER = "src/lib/stats/worker.ts";
const IMPORT = /(?:from|import)\s*\(?\s*"([^"]+)"/g;

/** Every file of ours that the worker is made from, and every package. */
export const findMeasuringCode = (root: string) => {
  const files = new Set<string>();
  const packages = new Set<string>();

  const visit = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    if (file.endsWith(".json")) return;
    const code = readFileSync(path.join(root, file), "utf8");
    for (const [, name] of code.matchAll(IMPORT)) {
      if (!/^(\.|@\/)/.test(name)) {
        packages.add(name);
        continue;
      }
      const target = name.startsWith("@/")
        ? path.join("src", name.slice(2))
        : path.join(path.dirname(file), name);
      const found = [
        target,
        `${target}.ts`,
        `${target}.tsx`,
        path.join(target, "index.ts"),
      ].find(
        (option) => /\.\w+$/.test(option) && existsSync(path.join(root, option))
      );
      // Better no build than old statistics that nobody notices.
      if (!found) throw new Error(`Can't find ${name}, used in ${file}`);
      visit(found);
    }
  };
  visit(WORKER);
  return { files: [...files].sort(), packages: [...packages].sort() };
};

export const getMeasuresVersion = (root: string) => {
  const { files, packages } = findMeasuringCode(root);
  const hash = createHash("sha256");
  for (const file of files) {
    hash.update(file).update(readFileSync(path.join(root, file)));
  }
  const lock = JSON.parse(
    readFileSync(path.join(root, "package-lock.json"), "utf8")
  ) as { packages: Record<string, { version?: string } | undefined> };
  for (const name of packages) {
    const version = lock.packages[`node_modules/${name}`]?.version;
    if (!version) throw new Error(`Can't find the version of ${name}`);
    hash.update(`${name}@${version}`);
  }
  return hash.digest("hex").slice(0, 16);
};
