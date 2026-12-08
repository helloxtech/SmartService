import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
    plugins: [react()],
    build: { rollupOptions: { input: { clinic: resolve(__dirname, "index.html"), reports: resolve(__dirname, "reports/index.html") } } },
    server: {
        port: 5180,
        strictPort: true,
        proxy: {
            "/api/shifa": "http://127.0.0.1:8789",
        },
    },
});
