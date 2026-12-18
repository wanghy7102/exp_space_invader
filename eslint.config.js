import js from "@eslint/js";
import ts from "typescript-eslint";
export default [
  {
    ignores: [
      "dist/**",
      "playwright-report/**",
      "test-results/**",
      "coverage/**",
    ],
  },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ["src/**/*.ts"],
    rules: {
      complexity: ["warn", 10],
      "max-depth": ["warn", 3],
      "max-lines-per-function": [
        "warn",
        { max: 40, skipBlankLines: true, skipComments: true },
      ],
      "max-lines": ["warn", 300],
      "@typescript-eslint/no-non-null-assertion": "warn",
    },
  },
  {
    files: ["src/{game,systems,entities,config,utils}/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            "phaser",
            "phaser/*",
            "**/scenes/*",
            "**/rendering/*",
            "**/ui/*",
            "**/input/*",
          ],
        },
      ],
      "no-restricted-globals": [
        "error",
        "window",
        "document",
        "localStorage",
        "performance",
      ],
    },
  },
  {
    files: ["src/{game,systems}/**/*.ts"],
    rules: {
      "@typescript-eslint/no-magic-numbers": [
        "warn",
        { ignore: [-1, 0, 1, 2], ignoreArrayIndexes: true },
      ],
    },
  },
];
