import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Search, Menu, X, ArrowRight, ArrowUpRight, CalendarDays, ChevronRight, Bandage, ClipboardList, Clock, FileText, HeartHandshake, LifeBuoy, MapPin, Phone, ShieldCheck, Stethoscope, Syringe, UserRound } from "lucide-react";

const clinicPages = {
    clinic: "index.html",
    services: "services/index.html",
    team: "team/index.html",
    visit: "visit/index.html",
    contact: "contact/index.html",
    patientGuide: "patient-guide/index.html",
    search: "search/index.html",
};

const clinicIcons = Object.fromEntries(Object.entries({
    search: Search, menu: Menu, close: X, arrow: ArrowRight, external: ArrowUpRight, calendar: CalendarDays, next: ChevronRight,
    bandage: Bandage,
    checklist: ClipboardList,
    results: FileText,
    family: HeartHandshake,
    help: LifeBuoy,
    contact: Phone,
    hours: Clock,
    location: MapPin,
    provider: UserRound,
    safety: ShieldCheck,
    vaccine: Syringe,
    stethoscope: Stethoscope,
}).map(([name, Icon]) => [name, renderToStaticMarkup(createElement(Icon, {
    className: "clinic-icon",
    strokeWidth: 1.7,
    "aria-hidden": true,
    focusable: false,
}))]));

const clinicFonts = `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&amp;family=Source+Serif+4:ital,wght@0,400;1,400&amp;display=swap" />`;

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
                const navLink = `<a href="${currentPage}"`;
                const reportLink = `<a class="report-link" href="${currentPage}"`;
                const header = clinicPart("header.html")
                    .replace(navLink, `${navLink} aria-current="page"`)
                    .replace(reportLink, `${reportLink} aria-current="page"`);
                if (process.env.VITE_SHIFA_DEMO_ONLY === "true") {
                    html = html.replace('src="https://carmen.smartservice.ca/reports/"', 'src="/carmen/"');
                }
                return html
                    .replace("<!-- clinic-styles -->", () => `${clinicFonts}\n<style>\n${clinicPart("styles.css")}</style>`)
                    .replace("<!-- clinic-header -->", () => header)
                    .replace("<!-- clinic-footer -->", () => clinicPart("footer.html"))
                    .replace(/<!-- clinic-icon:([a-z-]+) -->/g, (placeholder, name: string) => clinicIcons[name] ?? placeholder);
            },
        },
    }],
    build: {
        rollupOptions: {
            input: Object.fromEntries(Object.entries({ ...clinicPages, reports: "reports/index.html", carmenReports: "carmen/index.html" }).map(([key, file]) => [key, resolve(__dirname, file)])),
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
