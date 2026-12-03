import nextCore from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  { ignores: [".next/**", "node_modules/**", "prisma/migrations/**"] },
  ...nextCore,
  ...nextTs,
];

export default eslintConfig;
