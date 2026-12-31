import { councilServer } from "./councilServer.mjs";
export default {
  plugins: [councilServer()],
  preview: { host: "127.0.0.1", port: 5180, strictPort: true, cors: false },
};
