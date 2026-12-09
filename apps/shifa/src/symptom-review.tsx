import { useRef } from "react";
import type { HealthReport, ReportEvent } from "@shifa/contracts";
import { eventsForSymptom } from "./symptom-model";
import { SymptomChart } from "./symptom-chart";
import { dayBoundary, localDay } from "./report-model";

type Props = {
    concern: HealthReport["concerns"][number] | undefined; concernIds: string[]; events: ReportEvent[]; start: string; end: string;
    timezone: string; language: "en" | "zh";
    selection: { start: string; end: string } | undefined;
    onSelectDay(day: string): void; onClear(): void;
    onFocus(id: string): void;
};
const labels = { symptom: ["Symptom", "症状"], medication: ["Medication", "用药"], test: ["Examination", "检查"], visit: ["Visit", "复诊"], treatment: ["Recorded action", "处理记录"], note: ["Note", "备注"] };

/**
 * SymptomReview
 * ----------------
 * Keeps period-level symptom facts separate from a selected day's details.
 * One focused symptom shows only its explicitly linked event history.
 * October 29, 2026: Created by Forrest Zhang for doctor visit review
 */
export function SymptomReview({ concern, concernIds, events, start, end, timezone, language, selection, onSelectDay, onClear, onFocus }: Props)
{
    const zh = language === "zh";
    const detailsSection = useRef<HTMLElement>(null);
    const scoped = eventsForSymptom(events, concernIds, concern?.id);
    const observations = scoped.filter((event) => event.type === "symptom" && event.severity !== undefined);
    const latestEvent = scoped.at(-1);
    const latestDay = latestEvent ? localDay(latestEvent.timestamp, timezone) : end;
    const detailStart = selection?.start ?? latestDay;
    const detailEnd = selection?.end ?? latestDay;
    const details = scoped.filter((event) =>
    {
        const day = localDay(event.timestamp, timezone);
        return day >= detailStart && day <= detailEnd;
    });
    const symptomDetails = details.filter((event) => event.type === "symptom");
    const dayEvents = details.filter((event) => event.type !== "symptom");
    const date = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { timeZone: timezone, month: "short", day: "numeric" });
    const dateTime = new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { timeZone: timezone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    return <div className="symptom-review">
        <div className="symptom-focus">
            <header className="symptom-focus-heading">
                <h3>{concern?.title ?? (zh ? "症状与事件" : "Symptoms & events")}</h3>
                {concern && <span>{zh ? "开始于" : "Started"} {date.format(new Date(concern.startDate))} · {concern.status}</span>}
                {concern?.question && <p><strong>{zh ? "患者想问" : "Patient question"}:</strong> {concern.question}</p>}
                {observations.length > 0 && <p>{zh ? "首次 → 最新" : "First → latest"}: {observations[0]?.severity} → {observations.at(-1)?.severity}</p>}
            </header>
            <div className="symptom-chart-heading"><strong>{zh ? "患者自评严重程度 · 0–10" : "Patient-reported severity · 0–10"}</strong><span>{observations.length} {zh ? "次评分" : "ratings"}</span></div>
            {!observations.length && <p className="symptom-empty">{zh ? "所选范围没有严重度评分；下面仍显示已记录的事件。" : "No severity ratings in this period; recorded events remain visible below."}</p>}
            <SymptomChart connectSeverity={!!concern} events={scoped} start={start} end={end} timezone={timezone} language={language} selection={selection} onSelectDay={onSelectDay} />
            <p className="symptom-chart-caption">{zh ? "点击数据点查看当天记录。" : "Select a point to read that day’s symptoms and events."}</p>
            <div className="symptom-records-heading"><h4>{`${selection ? (zh ? "所选日期" : "Selected day") : (zh ? "最近记录日" : "Latest recorded day")} · ${date.format(dayBoundary(detailStart, timezone))}${detailEnd !== detailStart ? ` – ${date.format(dayBoundary(detailEnd, timezone))}` : ""}`}</h4><span>{details.length} {zh ? "条记录" : "records"}</span>{selection && <button onClick={onClear}>{zh ? "清除日期选择" : "Clear day selection"}</button>}</div>
                <label className="symptom-day-picker">Select day <select aria-label="Select symptom day" value={detailStart} onChange={(event) =>
                {
                    const value = event.target.value;
                    if (value && value >= start && value <= end) onSelectDay(value);
                }}>{[...new Set([detailStart, ...scoped.map((event) => localDay(event.timestamp, timezone))])].sort().reverse().map((day) => <option key={day} value={day}>{date.format(dayBoundary(day, timezone))}</option>)}</select></label>
                <section className="selected-symptom-details" ref={detailsSection} tabIndex={-1} aria-label="Selected day symptom details"><h4>Symptom details</h4>{symptomDetails.map((event) => <article key={event.id}><header><time>{dateTime.format(new Date(event.timestamp))}</time><strong>{event.severity !== undefined ? `Severity ${event.severity}/10` : "Severity not recorded"}</strong></header><h4>{event.title}</h4><p>{event.detail}</p></article>)}{!symptomDetails.length && <p>No symptom description recorded for this day.</p>}</section>
                <section className="selected-day-timeline" aria-label="Selected day event timeline"><h4>{concern ? "What happened that day" : "Other records that day"}</h4><ol>{dayEvents.map((event) => <li key={event.id}><time>{dateTime.format(new Date(event.timestamp))}</time><div><span>{labels[event.type][0]}</span><h4>{event.title}</h4><p>{event.detail}</p><small>{event.source}</small></div></li>)}</ol>{!dayEvents.length && <p>No additional updates for this day.</p>}</section>
        </div>
        {events.length > 0 && <section className="concern-records" aria-labelledby="concern-records-heading">
            <div className="symptom-records-heading">
                <h3 id="concern-records-heading">{zh ? "所选期间的全部记录" : "All records in this period"}</h3>
                <span>{events.length} {zh ? "条记录" : "records"}</span>
            </div>
            <div className="symptom-event-grid"><table><thead><tr><th>{zh ? "日期与时间" : "Date & time"}</th><th>{zh ? "类型" : "Type"}</th><th>{zh ? "记录详情" : "Recorded detail"}</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td><button onClick={() =>
            {
                if (event.concernId && concernIds.includes(event.concernId)) onFocus(event.concernId);
                else if (event.type === "symptom") onFocus("");
                onSelectDay(localDay(event.timestamp, timezone));
                detailsSection.current?.focus();
            }}>{dateTime.format(new Date(event.timestamp))}</button></td><td><span className={`event-type event-type--${event.type}`}>{labels[event.type][zh ? 1 : 0]}</span>{!event.concernId && <small>{zh ? "未关联症状" : "Unassigned"}</small>}</td><td><strong>{event.title}{event.severity !== undefined ? ` · ${event.severity}/10` : ""}</strong><p>{event.detail}</p><small>{event.source}</small></td></tr>)}</tbody></table></div>
        </section>}
    </div>;
}
