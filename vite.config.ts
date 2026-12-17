import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const publicEnv = {
    VITE_OAUTH_PORTAL_URL: env.VITE_OAUTH_PORTAL_URL || env.MANUS_OAUTH_PORTAL_URL || env.EXPO_PUBLIC_OAUTH_PORTAL_URL || "",
    VITE_OAUTH_SERVER_URL: env.VITE_OAUTH_SERVER_URL || env.MANUS_OAUTH_API_URL || env.OAUTH_SERVER_URL || env.EXPO_PUBLIC_OAUTH_SERVER_URL || "",
    VITE_APP_ID: env.VITE_APP_ID || env.MANUS_PROJECT_ID || env.EXPO_PUBLIC_APP_ID || "",
    VITE_OWNER_OPEN_ID: env.VITE_OWNER_OPEN_ID || env.EXPO_PUBLIC_OWNER_OPEN_ID || "",
    VITE_OWNER_NAME: env.VITE_OWNER_NAME || env.EXPO_PUBLIC_OWNER_NAME || "",
    VITE_API_BASE_URL: env.VITE_API_BASE_URL || env.EXPO_PUBLIC_API_BASE_URL || "",
  };

  return {
    base: env.BASE_PATH || "/",
    plugins: [react()],
    resolve: {
      alias: {
        "@": fileURLToPath(new URL(".", import.meta.url)),
        "@shared": fileURLToPath(new URL("./shared", import.meta.url)),
        "react-native": "react-native-web",
      },
      extensions: [".web.tsx", ".web.ts", ".web.jsx", ".web.js", ".tsx", ".ts", ".jsx", ".js", ".json"],
    },
    define: Object.fromEntries(Object.entries(publicEnv).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
    server: {
      host: "0.0.0.0",
      port: 8081,
      strictPort: true,
      allowedHosts: [".manus.computer"],
      proxy: { "/api": { target: "http://127.0.0.1:3000", changeOrigin: true } },
    },
    build: { outDir: "dist/client", sourcemap: false },
  };
});
