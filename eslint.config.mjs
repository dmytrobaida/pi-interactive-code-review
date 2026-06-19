import { react } from "@dbaida/eslint-config";
import { recommended } from "@dbaida/eslint-config";

export default [
  ...recommended,
  {
    ignores: ["dist-web/**"],
  },
  {
    files: ["src/web/**/*.tsx"],
    ...react,
  },
];
