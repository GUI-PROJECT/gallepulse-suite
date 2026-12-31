import react from "eslint-plugin-react";
export default [
  {
    files: ["src/**/*.{js,jsx}"],
    plugins: { react },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: {
      "no-unused-vars": "error",
      "react/jsx-uses-vars": "error",
      "no-dupe-keys": "error",
      "react/jsx-key": "error",
    },
  },
];
