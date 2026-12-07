import { FlatCompat } from "@eslint/eslintrc";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({ baseDirectory: __dirname });
const config = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  { ignores: [".next/**", "node_modules/**", "coverage/**", "next-env.d.ts", "**/* 2.*", "public/atlas/_next/**", "public/quantum-computer-lab/**", "public/pit-stop-lab/**", "public/holoanatomy/{shoulder,conference}/vendor/**", "public/replisome/assets/**", "public/seizefreeze-lab/vendor/**", "public/hospitalsim/vendor/**", "public/motorcycle-mechanism-lab/vendor/**", "public/ecg-workspace/pdf.worker.min.mjs"] }
];
export default config;
