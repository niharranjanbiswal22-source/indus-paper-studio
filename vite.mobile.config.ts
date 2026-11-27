import { renameSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";

function renameMobileHtmlPlugin(): Plugin {
  return {
    name: "indus-mobile-html-rename",
    closeBundle() {
      const from = resolve("dist-mobile/mobile.html");
      const to = resolve("dist-mobile/index.html");
      if (existsSync(from)) renameSync(from, to);
    },
  };
}

export default defineConfig({
  plugins: [
    tanstackRouter({ target: "react", autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    renameMobileHtmlPlugin(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    outDir: "dist-mobile",
    emptyOutDir: true,
    rollupOptions: {
      input: "mobile.html",
    },
  },
});
