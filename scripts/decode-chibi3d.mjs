// Os .glb do chibi3d ficam no repo como .glb.b64 (texto) porque o push
// pelo conector GitHub nao aceita binario. No build, decodifica de volta.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "public/chibi3d/assets");
for (const name of readdirSync(dir)) {
  if (!name.endsWith(".glb.b64")) continue;
  const b64 = readFileSync(join(dir, name), "utf8").trim();
  writeFileSync(join(dir, name.slice(0, -4)), Buffer.from(b64, "base64"));
  console.log("decode-chibi3d:", name, "->", name.slice(0, -4));
}
