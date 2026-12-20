import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const files = (await readdir("dist/assets")).sort().map((x) => "/assets/" + x);
const hash = createHash("sha256");
for (const file of files) hash.update(await readFile("dist" + file));
const revision = hash.digest("hex").slice(0, 16);
await writeFile("dist/precache.json", JSON.stringify(files));
const sw = await readFile("dist/sw.js", "utf8");
await writeFile(
  "dist/sw.js",
  sw.replace("civicsroom-v1", "civicsroom-" + revision),
);
