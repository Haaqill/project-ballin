import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dataDirectory = fileURLToPath(new URL("../assets/data/levels/", import.meta.url));
const moduleDirectory = fileURLToPath(new URL("../js/", import.meta.url));
fs.mkdirSync(moduleDirectory, { recursive: true });
const levelFiles = fs.readdirSync(dataDirectory)
  .filter((file) => /^level_\d+\.json$/.test(file))
  .sort();

if (levelFiles.length === 0) {
  throw new Error(`No level JSON files found in ${dataDirectory}`);
}

for (const jsonFile of levelFiles) {
  const jsonPath = path.join(dataDirectory, jsonFile);
  const modulePath = path.join(moduleDirectory, jsonFile.replace(/\.json$/, ".js"));
  const levelData = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  fs.writeFileSync(modulePath, `export default ${JSON.stringify(levelData, null, 2)};\n`);
}
