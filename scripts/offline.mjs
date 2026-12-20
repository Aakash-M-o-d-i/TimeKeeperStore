import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const files = [];
const hash = createHash("sha256");
for (const entry of await readdir("dist", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const path = entry.parentPath + "/" + entry.name;
  files.push(path.slice(4));
  hash.update(path).update(await readFile(path));
}
const worker = await readFile("scripts/worker.js", "utf8");
const version = hash.update(worker).digest("hex").slice(0, 16);
await writeFile(
  "dist/sw.js",
  `const version="timekeeper-${version}",files=${JSON.stringify(files)};\n${worker}`,
);
