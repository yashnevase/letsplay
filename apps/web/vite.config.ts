/** Keep dev API requests same-origin and serve the production build with Express. */
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));

export default defineConfig(({ mode }) => {
  const { PORT = "3000" } = loadEnv(mode, root, "PORT");
  const upstream = `http://127.0.0.1:${PORT}`;
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: { "/api": upstream, "/healthz": upstream, "/readyz": upstream },
    },
    build: { outDir: "../server/public", emptyOutDir: false },
  };
});
