import "./booking-preview.css";
import aguilarPhoto from "../assets/dr-rodolfo-aguilar.jpg";
import akbarPhoto from "../assets/dr-zaubaria-akbar.jpg";

type Physician = { id: string; name: string; weekdays: number[]; times: string[]; photo?: string };
type Step = "provider" | "appointment" | "review" | "confirmed";

const physicians: Physician[] = [
    { id: "malik", name: "Dr. Hamza Malik", weekdays: [1, 3, 5], times: ["9:00 AM", "10:30 AM", "1:45 PM", "3:15 PM"] },
    { id: "aguilar", name: "Dr. Rodolfo Aguilar", weekdays: [2, 4], times: ["9:15 AM", "11:15 AM", "2:00 PM", "3:30 PM"], photo: aguilarPhoto },
    { id: "akbar", name: "Dr. Zaubaria Akbar", weekdays: [1, 2, 4], times: ["9:45 AM", "12:30 PM", "2:45 PM", "3:15 PM"], photo: akbarPhoto },
];
const state = { step: "provider" as Step, physicianId: "", date: "", time: "", month: monthStart(new Date()) };
let dialog: HTMLDialogElement | null = null;
let lastTrigger: HTMLAnchorElement | null = null;

/**
 * monthStart
 * ----------------
 * Returns the first local day of a calendar month.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function monthStart(date: Date): Date
{
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * isoDay
 * ----------------
 * Formats a local calendar day without UTC timezone drift.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function isoDay(date: Date): string
{
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * parseDay
 * ----------------
 * Parses the preview's ISO calendar value as a local Date.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function parseDay(day: string): Date
{
    const parts = day.split("-");
    const year = Number(parts[0] ?? 0);
    const month = Number(parts[1] ?? 1);
    const date = Number(parts[2] ?? 1);
    return new Date(year, month - 1, date);
}

/**
 * physician
 * ----------------
 * Returns the selected public physician when present.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function physician(): Physician | undefined
{
    return physicians.find((item) => item.id === state.physicianId);
}

/**
 * available
 * ----------------
 * Identifies upcoming sample weekdays offered by a physician.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function available(date: Date, item: Physician): boolean
{
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const limit = new Date(today);
    limit.setDate(limit.getDate() + 70);
    return date >= today && date <= limit && item.weekdays.includes(date.getDay());
}

/**
 * readableDay
 * ----------------
 * Formats a selected date for the time heading and recap.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function readableDay(day: string): string
{
    return new Intl.DateTimeFormat("en-CA", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(parseDay(day));
}

/**
 * reset
 * ----------------
 * Clears all transient demo choices for a new preview.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function reset(): void
{
    state.step = "provider";
    state.physicianId = "";
    state.date = "";
    state.time = "";
    state.month = monthStart(new Date());
}

/**
 * providerView
 * ----------------
 * Renders the three public physicians as an accessible choice list.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function providerView(): string
{
    const options = physicians.map((item) => `
        <label class="booking-provider">
            <input type="radio" name="booking-physician" value="${item.id}" ${state.physicianId === item.id ? "checked" : ""}>
            ${item.photo ? `<img class="booking-provider-avatar" src="${item.photo}" alt="">` : `<span class="booking-provider-avatar" aria-hidden="true">${item.name.split(" ").at(-1)?.charAt(0)}</span>`}
            <span><strong>${item.name}</strong><small>Sample availability</small></span>
        </label>`).join("");
    return `
        <section class="booking-panel" aria-labelledby="booking-step-heading">
            <p class="booking-eyebrow">Step 1 of 3</p>
            <h2 id="booking-step-heading">Choose a physician</h2>
            <p>Select a physician to explore their sample appointment times.</p>
            <fieldset class="booking-provider-list"><legend class="booking-visually-hidden">Physician</legend>${options}</fieldset>
            <div class="booking-actions"><button type="button" class="booking-primary" data-booking-action="appointment" ${state.physicianId ? "" : "disabled"}>Next: choose a time</button></div>
        </section>`;
}

/**
 * calendarView
 * ----------------
 * Renders a navigable calendar with physician-specific demo availability.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function calendarView(): string
{
    const item = physician();
    if (!item) return providerView();
    const first = monthStart(state.month);
    const start = new Date(first);
    start.setDate(start.getDate() - start.getDay());
    const label = new Intl.DateTimeFormat("en-CA", { month: "long", year: "numeric" }).format(first);
    const earliestMonth = monthStart(new Date());
    const latestDate = new Date();
    latestDate.setDate(latestDate.getDate() + 70);
    const latestMonth = monthStart(latestDate);
    const days = Array.from({ length: 42 }, (_, index) => {
        const date = new Date(start);
        date.setDate(date.getDate() + index);
        const day = isoDay(date);
        const isAvailable = available(date, item);
        const selected = day === state.date;
        const aria = new Intl.DateTimeFormat("en-CA", { weekday: "long", month: "long", day: "numeric" }).format(date);
        return `<button type="button" class="booking-day${isAvailable ? " is-available" : ""}${selected ? " is-selected" : ""}" data-booking-date="${day}" aria-label="${aria}${isAvailable ? ", sample times available" : ", unavailable"}" aria-pressed="${selected}" ${isAvailable ? "" : "disabled"} ${date.getMonth() === first.getMonth() ? "" : "data-outside-month"}>${date.getDate()}</button>`;
    }).join("");
    const times = state.date ? item.times.map((time) => `<button type="button" class="booking-time${state.time === time ? " is-selected" : ""}" data-booking-time="${time}" aria-pressed="${state.time === time}">${time}</button>`).join("") : `<p class="booking-empty-time">Choose a highlighted date to see sample times.</p>`;
    return `
        <section class="booking-panel" aria-labelledby="booking-step-heading">
            <p class="booking-eyebrow">Step 2 of 3</p>
            <h2 id="booking-step-heading">Choose a date and time</h2>
            <p>Sample availability for <strong>${item.name}</strong>, shown in Pacific Time and not connected to the clinic schedule.</p>
            <div class="booking-schedule">
                <div class="booking-calendar">
                    <div class="booking-calendar-heading">
                        <button type="button" class="booking-icon-button" data-booking-action="previous-month" aria-label="Previous month" ${first <= earliestMonth ? "disabled" : ""}>‹</button>
                        <strong aria-live="polite">${label}</strong>
                        <button type="button" class="booking-icon-button" data-booking-action="next-month" aria-label="Next month" ${first >= latestMonth ? "disabled" : ""}>›</button>
                    </div>
                    <div class="booking-weekdays" aria-hidden="true"><span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span></div>
                    <div class="booking-days">${days}</div>
                </div>
                <div class="booking-times" aria-labelledby="booking-times-heading">
                    <h3 id="booking-times-heading">${state.date ? readableDay(state.date) : "Available times"}</h3>
                    <small>Pacific Time</small>
                    <div class="booking-time-list">${times}</div>
                </div>
            </div>
            <div class="booking-actions booking-actions-split"><button type="button" data-booking-action="provider">Back</button><button type="button" class="booking-primary" data-booking-action="review" ${state.date && state.time ? "" : "disabled"}>Review selection</button></div>
        </section>`;
}

/**
 * recap
 * ----------------
 * Produces the appointment recap with optional edit controls.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function recap(item: Physician, editable: boolean): string
{
    return `<dl class="booking-recap">
        <div><dt>Physician</dt><dd>${item.name}</dd>${editable ? `<button type="button" data-booking-action="provider" aria-label="Change physician">Change</button>` : ""}</div>
        <div><dt>Date</dt><dd>${readableDay(state.date)}</dd>${editable ? `<button type="button" data-booking-action="appointment" aria-label="Change appointment date">Change</button>` : ""}</div>
        <div><dt>Time</dt><dd>${state.time} Pacific Time</dd>${editable ? `<button type="button" data-booking-action="appointment" aria-label="Change appointment time">Change</button>` : ""}</div>
    </dl>`;
}

/**
 * summaryView
 * ----------------
 * Renders the editable review or final demo confirmation.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function summaryView(confirmed: boolean): string
{
    const item = physician();
    if (!item || !state.date || !state.time) return calendarView();
    if (confirmed) return `
        <section class="booking-panel booking-confirmed" aria-labelledby="booking-step-heading">
            <div class="booking-success-mark" aria-hidden="true">✓</div>
            <h2 id="booking-step-heading">Booking demo complete</h2>
            <p>No appointment was booked and no information was sent to the clinic.</p>
            ${recap(item, false)}
            <div class="booking-actions"><button type="button" class="booking-primary" data-booking-action="close">Done</button></div>
        </section>`;
    return `
        <section class="booking-panel" aria-labelledby="booking-step-heading">
            <p class="booking-eyebrow">Step 3 of 3</p>
            <h2 id="booking-step-heading">Review your selection</h2>
            <p>Check the sample appointment details before completing the preview.</p>
            ${recap(item, true)}
            <p class="booking-demo-note">Confirming here will not create or request an appointment.</p>
            <div class="booking-actions booking-actions-split">
                <button type="button" data-booking-action="appointment">Back</button>
                <button type="button" class="booking-primary" data-booking-action="confirm">Confirm demo selection</button>
            </div>
        </section>`;
}

/**
 * render
 * ----------------
 * Updates the current step and transfers focus to its heading.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function render(focusHeading = true, focusSelector = ""): void
{
    const content = dialog?.querySelector<HTMLElement>("[data-booking-content]");
    if (!content) return;
    content.innerHTML = state.step === "provider" ? providerView() : state.step === "appointment" ? calendarView() : summaryView(state.step === "confirmed");
    const requestedControl = focusSelector ? content.querySelector<HTMLElement>(focusSelector) : null;
    if (requestedControl && !requestedControl.matches(":disabled"))
    {
        requestedControl.focus();
    }
    else if (focusHeading || requestedControl)
    {
        const heading = content.querySelector<HTMLElement>("#booking-step-heading");
        if (heading)
        {
            heading.tabIndex = -1;
            heading.focus();
        }
    }
}

/**
 * createDialog
 * ----------------
 * Creates the booking dialog once and installs its scoped handlers.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function createDialog(): HTMLDialogElement
{
    const element = document.createElement("dialog");
    element.className = "booking-preview";
    element.setAttribute("aria-label", "Demo appointment booking");
    element.innerHTML = `
        <div class="booking-shell">
            <div class="booking-topbar">
                <div class="booking-banner"><span>Appointment booking preview</span><strong>Demo only</strong></div>
                <button type="button" class="booking-close" data-booking-action="close" aria-label="Close booking preview">×</button>
            </div>
            <div data-booking-content></div>
        </div>`;
    element.addEventListener("click", handleDialogClick);
    element.addEventListener("change", handleDialogChange);
    element.addEventListener("close", restoreFocus);
    document.body.append(element);
    return element;
}

/**
 * handleDialogChange
 * ----------------
 * Records a physician choice and clears its dependent selections.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function handleDialogChange(event: Event): void
{
    const input = event.target instanceof HTMLInputElement ? event.target : null;
    if (!input || input.name !== "booking-physician") return;
    state.physicianId = input.value;
    state.date = "";
    state.time = "";
    const next = dialog?.querySelector<HTMLButtonElement>("[data-booking-action='appointment']");
    if (next) next.disabled = false;
}

/**
 * handleDialogClick
 * ----------------
 * Advances steps and calendar choices without external side effects.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function handleDialogClick(event: MouseEvent): void
{
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>("button") : null;
    if (!button || button.disabled) return;
    let focusHeading = false;
    let focusSelector = "";
    if (button.dataset.bookingDate)
    {
        state.date = button.dataset.bookingDate;
        state.time = "";
        focusSelector = `[data-booking-date='${state.date}']`;
    }
    else if (button.dataset.bookingTime)
    {
        state.time = button.dataset.bookingTime;
        focusSelector = `[data-booking-time='${state.time}']`;
    }
    else {
        const action = button.dataset.bookingAction;
        if (action === "previous-month" || action === "next-month")
        {
            state.month = new Date(state.month.getFullYear(), state.month.getMonth() + (action === "next-month" ? 1 : -1), 1);
            focusSelector = `[data-booking-action='${action}']`;
        }
        if (action === "provider" || action === "appointment" || action === "review")
        {
            state.step = action;
            focusHeading = true;
        }
        if (action === "confirm")
        {
            state.step = "confirmed";
            focusHeading = true;
        }
        if (action === "close")
        {
            dialog?.close();
            return;
        }
    }
    render(focusHeading, focusSelector);
}

/**
 * restoreFocus
 * ----------------
 * Returns focus to whichever booking link opened the dialog.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function restoreFocus(): void
{
    lastTrigger?.focus();
}

/**
 * handleBookingLink
 * ----------------
 * Intercepts ordinary primary clicks on marked links only on loopback hosts.
 *
 * December 08, 2026: Created by Forrest Zhang for Shifa booking preview
 */
function handleBookingLink(event: MouseEvent): void
{
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.currentTarget;
    if (!(link instanceof HTMLAnchorElement)) return;
    event.preventDefault();
    lastTrigger = link;
    reset();
    dialog ??= createDialog();
    dialog.showModal();
    render();
}

if (location.hostname === "localhost" || location.hostname === "127.0.0.1")
{
    for (const link of document.querySelectorAll<HTMLAnchorElement>("a[data-booking-preview]"))
    {
        link.setAttribute("aria-haspopup", "dialog");
        const arrow = link.querySelector("[aria-hidden='true']");
        if (arrow) arrow.textContent = "→";
        link.addEventListener("click", handleBookingLink);
    }
}
