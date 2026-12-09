import { describe, expect, it } from "vitest";
import { createApp, type Bindings, type Command } from "../src/index";

const env: Bindings = {
    SHIFA_SUPABASE_URL: "http://127.0.0.1:54321",
    SHIFA_SUPABASE_SERVICE_KEY: "synthetic-local-only",
    CARMEN_REPORTS_SUPABASE_URL: "http://127.0.0.1:54321",
    CARMEN_REPORTS_SUPABASE_SERVICE_KEY: "synthetic-local-only",
    CARMEN_REPORTS_PUBLIC_ORIGIN: "https://carmen.smartservice.ca",
    SHIFA_ENCRYPTION_KEY: btoa("12345678901234567890123456789012"),
    SHIFA_PUBLIC_ORIGIN: "https://shifa.smartservice.ca",
    ASSETS: {
        fetch: async (request) => new Response(request.url, { status: 200, headers: { "Content-Type": "text/html" } }),
    },
};

const command: Command = async (operation) => operation === "pair"
    ? { expiresAt: "2026-12-10T00:00:00Z" }
    : { status: "received" };

describe("Carmen report host routing", () =>
{
    it("serves only the standalone report and assets from Carmen with a Shifa frame boundary", async () =>
    {
        const app = createApp(command);
        const entry = await app.request("https://carmen.smartservice.ca/", undefined, env);
        expect(entry.status).toBe(200);
        expect(await entry.text()).toBe("https://carmen.smartservice.ca/carmen/");
        expect(entry.headers.get("content-security-policy")).toContain("frame-ancestors https://shifa.smartservice.ca");
        expect((await app.request("https://carmen.smartservice.ca/services/", undefined, env)).status).toBe(404);
        expect((await app.request("https://carmen.smartservice.ca/api/shifa/contact", { method: "POST" }, env)).status).toBe(404);
    });

    it("keeps Shifa report embedding and accepts both established report origins", async () =>
    {
        const app = createApp(command);
        const canonical = await app.request("https://shifa.smartservice.ca/reports", undefined, env);
        expect(canonical.status).toBe(308);
        expect(canonical.headers.get("location")).toBe("https://shifa.smartservice.ca/reports/");
        const embed = await app.request("https://shifa.smartservice.ca/reports/", undefined, env);
        expect(embed.headers.get("content-security-policy")).toContain("frame-src https://carmen.smartservice.ca");
        expect(embed.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
        const clinic = await app.request("https://shifa.smartservice.ca/", undefined, env);
        expect(clinic.headers.get("content-security-policy")).toBeNull();
        for (const origin of ["https://shifa.smartservice.ca", "https://carmen.smartservice.ca"])
        {
            const response = await app.request(origin + "/api/shifa/pairings", {
                method: "POST",
                headers: { "Content-Type": "application/json", Origin: origin },
                body: "{}",
            }, env);
            expect(response.status).toBe(201);
        }
        const denied = await app.request("https://carmen.smartservice.ca/api/shifa/pairings", {
            method: "POST",
            headers: { "Content-Type": "application/json", Origin: "https://other.example" },
            body: "{}",
        }, env);
        expect(denied.status).toBe(403);
    });
});
