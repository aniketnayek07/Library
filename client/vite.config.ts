import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const sharedPlatform =
    env.VITE_SHARED_PLATFORM?.trim().toLowerCase() === "true";

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: sharedPlatform
            ? env.VITE_SHARED_API_PROXY_TARGET ?? "http://localhost:4001"
            : env.VITE_API_PROXY_TARGET ?? "http://localhost:4000",
          changeOrigin: true,
        },
      },
    },
  };
});
