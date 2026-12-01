/** Enforce runtime boundaries separately from Prisma tooling and tests. */
import js from "@eslint/js";
import tseslint from "typescript-eslint";

const server = "apps/server/src/";
const modules = server + "modules/";
const prisma = {
  group: ["@prisma/client", "@prisma/client/**", "**/.prisma/**"],
  message: "Keep generated Prisma types in the persistence layer.",
};
const db = {
  group: ["**/lib/prisma", "**/lib/prisma.*"],
  importNames: ["prisma"],
  message: "Use repository operations for database access.",
};
const repo = {
  group: ["**/repository", "**/repository.*"],
  message: "Only services compose repositories.",
};
const cross = {
  group: ["../*/repository", "../*/repository.*", "**/modules/*/repository*"],
  message: "Cross-module calls must go through services.",
};
const boundaries = (files, patterns, ignores = []) => ({
  files,
  ignores,
  rules: { "no-restricted-imports": ["error", { patterns }] },
});

export default [
  {
    ignores: [
      "**/dist/**",
      "apps/server/public/**",
      "coverage/**",
      "test-results/**",
      "playwright-report/**",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,tsx}"],
    rules: {
      "no-console": ["error", { allow: ["error", "warn", "log"] }],
      "max-lines": ["error", 200],
      complexity: ["error", 10],
    },
  },
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      ...js.configs.recommended.rules,
      "no-undef": "off",
      "no-unused-vars": "off",
    },
  },
  boundaries(
    [server + "**/*.ts"],
    [prisma, db, repo],
    [
      server + "**/*.{test,test-support}.ts",
      server + "lib/prisma.ts",
      server + "server.ts",
      modules + "**/{repository,service,*-service}.ts",
    ],
  ),
  boundaries([server + "server.ts"], [prisma, repo]),
  boundaries(
    [modules + "**/repository.ts"],
    [
      {
        group: [
          "**/service*",
          "**/*-service*",
          "**/controller*",
          "**/routes*",
          "**/middleware/**",
          "**/app-error*",
          "express",
        ],
      },
    ],
  ),
  boundaries(
    [modules + "**/{service,*-service}.ts"],
    [
      prisma,
      db,
      cross,
      {
        group: ["express", "**/controller*", "**/routes*", "**/middleware/**"],
      },
    ],
  ),
  boundaries(
    [modules + "**/controller.ts"],
    [prisma, db, repo, { group: ["**/routes*"] }],
  ),
  boundaries(
    [modules + "**/routes.ts"],
    [prisma, db, repo, { group: ["**/service*", "**/*-service*"] }],
  ),
];
