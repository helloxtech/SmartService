import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const clinicPages = {
    clinic: "index.html",
    services: "services/index.html",
    team: "team/index.html",
    visit: "visit/index.html",
    search: "search/index.html",
};

const clinicFonts = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&amp;display=swap" />`;

function clinicPart(name: string) {
    return readFileSync(resolve(__dirname, "clinic", name), "utf8");
}

export default defineConfig({
    plugins: [react(), {
        name: "shifa-clinic-layout",
        transformIndexHtml: {
            order: "pre",
            handler(html, context) {
                if (!html.includes("<!-- clinic-header -->")) return;

                const currentPage = context.path.replace(/index\.html$/, "");
                const header = clinicPart("header.html").replace(`href="${currentPage}"`, `href="${currentPage}" aria-current="page"`);
                return html
                    .replace("<!-- clinic-styles -->", () => `${clinicFonts}\n<style>\n${clinicPart("styles.css")}</style>`)
                    .replace("<!-- clinic-header -->", () => header)
                    .replace("<!-- clinic-footer -->", () => clinicPart("footer.html"));
            },
        },
    }],
    build: {
        rollupOptions: {
            input: Object.fromEntries(Object.entries({ ...clinicPages, reports: "reports/index.html" }).map(([key, file]) => [key, resolve(__dirname, file)])),
        },
    },
    server: {
        port: 5180,
        strictPort: true,
        proxy: {
            "/api/shifa": "http://127.0.0.1:8789",
        },
    },
});
