import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Bibliotecas vendorizadas do chibi 3D (three.js/GLTFLoader): código
    // de terceiro minificado, não é nosso pra lintar — era o ruído de
    // ~1,7 mil problemas que escondia o erro real (matriz 24/12/2026).
    "public/chibi3d/lib/**",
  ]),
]);

export default eslintConfig;
