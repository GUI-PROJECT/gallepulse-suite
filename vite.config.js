import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { existsSync } from "node:fs";
export default defineConfig(({ mode }) => ({
  server: {
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"],
    },
  },
  build:
    mode === "offline"
      ? {}
      : {
          rollupOptions: {
            output: {
              manualChunks(id) {
                if (id.includes("/three/build/three.core.")) return "geometry";
                if (id.includes("/three/build/three.module.")) return "webgl";
              },
            },
          },
        },
  define: {
    __ORBIT_CLIP__: JSON.stringify(existsSync("public/galle-orbit.mp4")),
  },
  plugins: [react(), tailwindcss()],
}));
