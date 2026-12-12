import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Info } from "lucide-react";
import QRCode from "qrcode";
import { z } from "zod";
import { reportSchema, type HealthReport } from "@shifa/contracts";
const ReportDashboard = lazy(() => import("./report-dashboard").then((module) => ({ default: module.ReportDashboard })));
const demoCode = "1234";

type Access = { kind: "entry" | "unavailable" } | { kind: "waiting"; phrase: string } | { kind: "report"; report: HealthReport; demo: boolean; expiresAt?: string };
type RequestCapability = { requestId: string; requestToken: string; expiresAt: string };
type Pairing = { kind: "loading" | "unavailable" } | { kind: "ready"; qrImage: string; expiresAt: string };
type TimerRef = { current: ReturnType<typeof setTimeout> | null };
type RequestCloseReason = "expired" | "denied" | "unavailable";
const createdSchema = z.object({ requestId: z.uuid(), requestToken: z.string().regex(/^[a-f0-9]{64}$/), phrase: z.string(), expiresAt: z.iso.datetime({ offset: true }) });
const pairingSchema = z.object({ requestId: z.uuid(), requestToken: z.string().regex(/^[a-f0-9]{64}$/), challenge: z.string().regex(/^[a-f0-9]{64}$/), expiresAt: z.iso.datetime({ offset: true }) });
const statusSchema = z.discriminatedUnion("status", [
    z.object({ status: z.literal("approved"), expiresAt: z.iso.datetime({ offset: true }), report: reportSchema }),
    z.object({ status: z.enum(["pending", "expired", "denied"]) }),
]);

/**
 * App
 * ----------------
 * Keeps browser capabilities and reports in memory and rechecks access until closure.
 *
 * October 28, 2026: Created by Forrest Zhang for Shifa health reports
 */
export function App()
{
    const language = "en";
    const demoOnly = import.meta.env.VITE_SHIFA_DEMO_ONLY === "true";
    const [access, setAccess] = useState<Access>({ kind: "entry" });
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const codeInput = useRef<HTMLInputElement | null>(null);
    const restoreCodeFocus = useRef(false);
    const active = useRef<AbortController | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const expiry = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pairingActive = useRef<AbortController | null>(null);
    const pairingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [pairing, setPairing] = useState<Pairing>({ kind: demoOnly ? "unavailable" : "loading" });
    const zh = false;
    /**
     * close
     * ----------------
     * Clears all credentials, pending requests and visible health data, returning
     * keyboard users to report-code entry only after an intentional report close.
     *
     * October 28, 2026: Created by Forrest Zhang for Shifa health reports
     */
    function close(unavailable = false, restartPairing = false, returnFocusToCode = false)
    {
        active.current?.abort(); active.current = null;
        if (timer.current) clearTimeout(timer.current);
        if (expiry.current) clearTimeout(expiry.current);
        pairingActive.current?.abort(); pairingActive.current = null;
        if (pairingTimer.current) clearTimeout(pairingTimer.current);
        if (!demoOnly) setPairing({ kind: "unavailable" });
        if (returnFocusToCode) restoreCodeFocus.current = true;
        setCode("");
        setAccess({ kind: unavailable ? "unavailable" : "entry" }); setBusy(false);
        if (restartPairing && !demoOnly)
        {
            setTimeout(() =>
            {
                void requestPairing();
            }, 0);
        }
    }
    useEffect(() =>
    {
        if ((access.kind !== "entry" && access.kind !== "unavailable") || !restoreCodeFocus.current) return;
        restoreCodeFocus.current = false;
        const frame = requestAnimationFrame(() => codeInput.current?.focus());
        return () => cancelAnimationFrame(frame);
    }, [access.kind]);
    useEffect(() =>
    {
        const hide = () => close();
        addEventListener("pagehide", hide);
        const initialPairing = demoOnly ? null : setTimeout(() =>
        {
            void requestPairing();
        }, 0);
        return () =>
        {
            removeEventListener("pagehide", hide);
            if (initialPairing) clearTimeout(initialPairing);
            active.current?.abort();
            pairingActive.current?.abort();
            if (timer.current) clearTimeout(timer.current);
            if (pairingTimer.current) clearTimeout(pairingTimer.current);
            if (expiry.current) clearTimeout(expiry.current);
        };
    }, []);

    /**
     * pollRequest
     * ----------------
     * Polls a single browser-held request capability until it is approved,
     * denied, expired, or unavailable. The browser capability never enters the QR code.
     *
     * December 08, 2026: Updated by Forrest Zhang for Shifa report QR pairing
     */
    function pollRequest(
        controller: AbortController,
        request: RequestCapability,
        pollingTimer: TimerRef,
        onClosed: (reason: RequestCloseReason) => void
    )
    {
        let approved = false;
        const poll = async () =>
        {
            if (controller.signal.aborted) return;
            try
            {
                const reply = await fetch(`/api/shifa/requests/${request.requestId}`, {
                    headers: { authorization: `Bearer ${request.requestToken}` },
                    cache: "no-store",
                    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
                });
                if (!reply.ok) throw new Error();
                const result = statusSchema.parse(await reply.json());
                if (controller.signal.aborted) return;
                if (result.status === "expired" || result.status === "denied")
                {
                    if (approved) close(true, true);
                    else onClosed(result.status);
                    return;
                }
                if (result.status === "approved" && !approved)
                {
                    approved = true;
                    if (expiry.current) clearTimeout(expiry.current);
                    expiry.current = setTimeout(() => close(true), Math.max(0, Date.parse(result.expiresAt) - Date.now()));
                    setAccess({ kind: "report", report: result.report, demo: false, expiresAt: result.expiresAt });
                }
                pollingTimer.current = setTimeout(() =>
                {
                    void poll();
                }, 3000);
            }
            catch
            {
                if (!controller.signal.aborted)
                {
                    if (approved) close(true, true);
                    else onClosed("unavailable");
                }
            }
        };
        void poll();
    }

    /**
     * requestPairing
     * ----------------
     * Creates a short-lived QR pairing at report entry and displays only its
     * one-time native-app challenge URL, never the browser report capability.
     *
     * December 08, 2026: Created by Forrest Zhang for Shifa report QR pairing
     */
    async function requestPairing()
    {
        if (demoOnly) return;
        pairingActive.current?.abort();
        if (pairingTimer.current) clearTimeout(pairingTimer.current);
        const controller = new AbortController();
        pairingActive.current = controller;
        setPairing({ kind: "loading" });
        try
        {
            const response = await fetch("/api/shifa/pairings", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({}),
                cache: "no-store",
                signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
            });
            if (!response.ok) throw new Error();
            const created = pairingSchema.parse(await response.json());
            const nativeURL = `carmen-health://report-pair/${created.requestId}/${created.challenge}`;
            const qrImage = await QRCode.toDataURL(nativeURL, {
                errorCorrectionLevel: "M",
                margin: 4,
                width: 220,
                color: { dark: "#193e58", light: "#ffffff" },
            });
            if (controller.signal.aborted) return;
            setPairing({ kind: "ready", qrImage, expiresAt: created.expiresAt });
            pollRequest(controller, created, pairingTimer, (reason) =>
            {
                if (reason === "expired" && pairingActive.current === controller && !controller.signal.aborted)
                {
                    void requestPairing();
                    return;
                }
                if (!controller.signal.aborted) setPairing({ kind: "unavailable" });
            });
        }
        catch
        {
            if (!controller.signal.aborted) setPairing({ kind: "unavailable" });
        }
    }
    /**
     * request
     * ----------------
     * Starts a single browser approval and continues polling after approval for revocation.
     *
     * October 28, 2026: Created by Forrest Zhang for Shifa health reports
     */
    async function request(value: string)
    {
        pairingActive.current?.abort(); pairingActive.current = null;
        if (pairingTimer.current) clearTimeout(pairingTimer.current);
        active.current?.abort(); active.current = null;
        if (timer.current) clearTimeout(timer.current);
        if (expiry.current) clearTimeout(expiry.current);
        if (value === demoCode)
        {
            const { demoReport } = await import("./demo");
            setAccess({ kind: "report", report: demoReport, demo: true }); return; 
        }
        if (demoOnly || !/^\d{4}$/.test(value)) return;
        const controller = new AbortController(); active.current = controller; setBusy(true);
        try
        {
            const response = await fetch("/api/shifa/requests", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: value }), cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) });
            if (!response.ok) throw new Error();
            const created = createdSchema.parse(await response.json());
            if (controller.signal.aborted) return;
            setBusy(false); setAccess({ kind: "waiting", phrase: created.phrase });
            expiry.current = setTimeout(() => close(true), Math.max(0, Date.parse(created.expiresAt) - Date.now()));
            pollRequest(controller, created, timer, () => close(true, true));
        }
        catch 
        {
            if (!controller.signal.aborted) close(true, true);
        }
    }
    return access.kind === "report"
        ? <Suspense fallback={<p className="loading">{zh ? "正在打开报告…" : "Opening report…"}</p>}><ReportDashboard report={access.report} demo={access.demo} language={language} close={() => close(false, true, true)} expiresAt={access.expiresAt} /></Suspense>
        : <main className="entry"><section className={`entry-card${!demoOnly && access.kind !== "waiting" ? " entry-card--pairing" : ""}`}>
            <header className="entry-heading">
                <span className="carmen-brand">Carmen Health</span>
                <h1>{access.kind === "waiting" ? (zh ? "核对后即可查看" : "Ready for patient approval") : (zh ? "查看共享报告" : "View a shared report")}</h1>
            </header>
            {access.kind === "waiting" ? <><p>{zh ? "请让患者核对下面的短语，并在 Carmen 中点击“允许”。" : "Ask the patient to match this phrase and tap Allow in Carmen."}</p><div className="phrase">{access.phrase}</div><p className="muted">{zh ? "此请求约两分钟后过期。请确认患者手机收到相同短语；否则重新核对代码。" : "This request expires in about two minutes. If the phone does not show this phrase, check the code again."}</p><button className="text-button" onClick={() => close(false, true)}> {zh ? "重新输入" : "Enter another code"}</button></> : <>
                <p className="entry-intro">{demoOnly ? "Enter 1234 to explore a fictional patient’s report." : "Ask the patient to scan this QR code in Carmen Health, or enter their four-digit report code yourself. No sign-in required."}</p>
                {access.kind === "unavailable" && <p role="alert" className="error">{zh ? "访问已结束或暂时无法连接，请重新核对代码。" : "Report access has ended or is temporarily unavailable."}</p>}
                <div className="entry-options">
                    <form onSubmit={(event) =>
                    {
                        event.preventDefault(); void request(code);
                    }}>
                        <div className="entry-code-heading">
                            <label htmlFor="patient-code">{zh ? "报告代码" : "Report code"}</label>
                            <details className="entry-code-help">
                                <summary aria-label={zh ? "报告代码说明" : "About report codes"}>
                                    <Info size={19} aria-hidden="true" />
                                </summary>
                                <div className="entry-code-help-copy">
                                    {!demoOnly && <p>{zh ? "请向患者索取他们在 Carmen Health 中共享报告时看到的四位数代码。" : "Ask the patient for the four-digit code shown in Carmen Health when they share their report."}</p>}
                                    <p>{zh ? "输入演示代码" : "Enter demo code"} <strong>{demoCode}</strong> {zh ? "即可查看使用虚构数据的示例报告。" : "to view a sample report with fictional data."}</p>
                                </div>
                            </details>
                        </div>
                        <input ref={codeInput} id="patient-code" value={code} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="0000" autoComplete="off" onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 4))} />
                        <button disabled={busy || code.length !== 4 || (demoOnly && code !== demoCode)}>{busy ? (zh ? "正在连接…" : "Connecting…") : (demoOnly ? "Open demo report" : "Request report access")}</button>
                    </form>
                    {!demoOnly && <aside className="entry-pairing" aria-live="polite" aria-labelledby="pairing-heading">
                        {pairing.kind === "ready" ? <>
                            <h2 id="pairing-heading">Scan with Carmen Health</h2>
                            <img className="pairing-qr" src={pairing.qrImage} width="220" height="220" alt="QR code to open this report request in Carmen Health" />
                            <p>On the patient’s phone, open Report sharing and tap Scan doctor’s QR code.</p>
                            <p className="muted">The QR code refreshes automatically.</p>
                        </> : <>
                            <h2 id="pairing-heading">Scan with Carmen Health</h2>
                            <p className={pairing.kind === "unavailable" ? "pairing-error" : "muted"}>{pairing.kind === "loading" ? "Preparing a secure scan code…" : "Scan pairing is unavailable. Use a report code instead."}</p>
                            {pairing.kind === "unavailable" && <button type="button" className="pairing-refresh" disabled={busy} onClick={() => void requestPairing()}>Try QR code again</button>}
                        </>}
                    </aside>}
                </div>
                <p className="privacy-note">{demoOnly ? <>Preview only. For a patient’s report or QR pairing, use the <a className="entry-live" href="https://carmen.smartservice.ca/reports/" target="_blank" rel="noopener noreferrer">live Carmen Health page ↗</a>.</> : "Everyday records stay on the patient's phone. Only a selected snapshot is uploaded, with access ending and server deletion following expiry."}</p>
            </>}
        </section></main>;
}
