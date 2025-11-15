import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0", // Allow external connections
    port: 5173,
    strictPort: false,
    hmr: {
      host: "localhost",
      port: 5173,
      protocol: "ws",
      clientPort: 5173
    },
    watch: {
      // Enable polling for better file watching in containers/remote servers
      usePolling: true,
      interval: 1000,
      ignored: ["**/node_modules/**", "**/dist/**"]
    },
    fs: {
      // Allow serving files from project root
      strict: false
    },
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        ws: true
      }
    }
  },
  preview: {
    port: 5173
  }
});

