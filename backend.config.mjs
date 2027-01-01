import { councilServer } from "./councilServer.mjs";
export default {
  build: { outDir: ".cloud" },
  plugins: [councilServer()],
  preview: { host: "127.0.0.1", port: 5180, strictPort: true, cors: false },
};
