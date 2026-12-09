import { describe, expect, it } from "vitest";
import { createApp, type Bindings, type Command } from "../src/index";

const env: Bindings = {
    SHIFA_SUPABASE_URL: "http://127.0.0.1:54321",
    SHIFA_SUPABASE_SERVICE_KEY: "synthetic-local-only",
    CARMEN_REPORTS_SUPABASE_URL: "http://127.0.0.1:54321",
    CARMEN_REPORTS_SUPABASE_SERVICE_KEY: "synthetic-local-only",
    CARMEN_REPORTS_PUBLIC_ORIGIN: "http://carmen.localhost",
    SHIFA_ENCRYPTION_KEY: btoa("12345678901234567890123456789012"),
    SHIFA_PUBLIC_ORIGIN: "http://localhost",
};

/**
 * contactRequest
 * ----------------
 * Sends the public clinic form payload through the Worker app with synthetic data.
 *
 * December 9, 2026: Created by Forrest Zhang for Shifa contact submissions
 */
async function contactRequest(app: ReturnType<typeof createApp>, body: unknown): Promise<Response>
{
    return await app.request("http://localhost/api/shifa/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    }, env);
}

describe("clinic contact submission", () =>
{
    it("validates, trims, and stores a submission through the private command", async () =>
    {
        let received: Record<string, unknown> | undefined;
        const command: Command = async (operation, payload) =>
        {
            expect(operation).toBe("contact");
            received = payload;
            return { status: "received" };
        };
        const response = await contactRequest(createApp(command), {
            name: "  Morgan Lee ", email: " morgan@example.com ", message: " Please call me back. ",
        });

        expect(response.status).toBe(201);
        expect(await response.json()).toEqual({ status: "received" });
        expect(received).toMatchObject({ name: "Morgan Lee", email: "morgan@example.com", message: "Please call me back." });
        expect(received?.clientHash).toMatch(/^[a-f0-9]{64}$/);
    });

    it("rejects malformed submissions before calling the private command", async () =>
    {
        let called = false;
        const command: Command = async () =>
        {
            called = true;
            return { status: "received" };
        };
        const response = await contactRequest(createApp(command), { name: " ", email: "not-an-email", message: " " });

        expect(response.status).toBe(400);
        expect(called).toBe(false);
    });

    it("rejects an oversized request before parsing or storing it", async () =>
    {
        let called = false;
        const command: Command = async () =>
        {
            called = true;
            return { status: "received" };
        };
        const response = await contactRequest(createApp(command), {
            name: "Morgan Lee", email: "morgan@example.com", message: "x".repeat(20_000),
        });

        expect(response.status).toBe(400);
        expect(called).toBe(false);
    });

    it("returns a concise retry response when the private command rate limits", async () =>
    {
        const command: Command = async () => ({ status: "limited" });
        const response = await contactRequest(createApp(command), {
            name: "Morgan Lee", email: "morgan@example.com", message: "Please call me back.",
        });

        expect(response.status).toBe(429);
        expect(await response.json()).toEqual({ error: "Please wait before sending another message." });
    });

    it("stays available when only the report database is unavailable", async () =>
    {
        const command: Command = async () => ({ status: "received" });
        const response = await createApp(command).request("http://localhost/api/shifa/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Morgan Lee", email: "morgan@example.com", message: "Please call me back." }),
        }, { ...env, CARMEN_REPORTS_SUPABASE_SERVICE_KEY: "" });

        expect(response.status).toBe(201);
    });
});
