import path from "node:path";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@web": path.resolve(currentDirectory, "src/web"),
    },
  },
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist-web",
    emptyOutDir: true,
  },
});
