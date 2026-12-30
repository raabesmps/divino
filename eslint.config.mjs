import globals from "globals";
export default [
  {
    files: ["src/app/app.js"],
    languageOptions: { globals: { ...globals.browser, claude: "readonly", CONFIG: "readonly", ARTE: "readonly" } },
    rules: { "no-undef": "error", "no-dupe-keys": "error", "no-unreachable": "error" },
  },
];
