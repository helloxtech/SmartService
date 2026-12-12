/// <reference types="vite/client" />

import servicesHtml from "../services/index.html?raw";
import teamHtml from "../team/index.html?raw";
import visitHtml from "../visit/index.html?raw";
import patientGuideHtml from "../patient-guide/index.html?raw";

type SearchEntry = { title: string; description: string; searchText: string; href: string; kind: string; action?: string };

const compactText = (value: string): string => value.replace(/\s+/g, " ").trim();
const normalize = (value: string): string => compactText(value).toLocaleLowerCase("en-CA").replace(/[^a-z0-9]+/g, " ");

/**
 * documentFrom
 * ----------------
 * Parses a public clinic page to keep search labels tied to its visible content.
 *
 * December 11, 2026: Updated by Forrest Zhang for Shifa V2 patient search
 */
function documentFrom(html: string): Document
{
    return new DOMParser().parseFromString(html, "text/html");
}

/**
 * readableText
 * ----------------
 * Returns compact visible text without page markup or attributes.
 *
 * December 11, 2026: Updated by Forrest Zhang for Shifa V2 patient search
 */
function readableText(element: Element): string
{
    return compactText(Array.from(element.childNodes, node => node.textContent ?? "").join(" "));
}

/**
 * entryFromElement
 * ----------------
 * Creates a concise patient-facing result from an existing public content block.
 *
 * December 11, 2026: Updated by Forrest Zhang for Shifa V2 patient search
 */
function entryFromElement(element: Element, fallbackTitle: string, href: string, kind: string): SearchEntry
{
    const heading = element.querySelector("h1, h2, h3, strong");
    const title = heading ? readableText(heading) : fallbackTitle;
    const fullText = Array.from(element.querySelectorAll("p, li:not(:has(details)), .contact-details > div, address, summary"))
        .map(readableText).filter(Boolean).join(" · ");
    const description = fullText.length > 180 ? `${fullText.slice(0, fullText.lastIndexOf(" ", 177))}…` : fullText;
    return { title, description, searchText: fullText, href, kind };
}

/**
 * buildSearchIndex
 * ----------------
 * Indexes services, individual clinicians, visit details, contact and guide topics.
 *
 * December 11, 2026: Updated by Forrest Zhang for Shifa V2 patient search
 */
function buildSearchIndex(): SearchEntry[]
{
    const services = documentFrom(servicesHtml);
    const serviceEntries = Array.from(services.querySelectorAll<HTMLElement>(".service-catalog-card[id]")).map((section) => entryFromElement(section, "Our services", `/services/#${section.id}`, "Service"));
    const team = documentFrom(teamHtml);
    const providers = Array.from(team.querySelectorAll<HTMLElement>("article.provider[id]"));
    const providerEntries = providers.map((provider) => entryFromElement(provider, "Care provider", provider.id ? `/team/#${provider.id}` : "/team/", "Care provider"));
    const visit = documentFrom(visitHtml);
    const visitEntries = Array.from(visit.querySelectorAll<HTMLElement>(".location, .visit-policy")).map((section) => entryFromElement(section, "Plan your visit", section.id ? `/visit/#${section.id}` : "/visit/", "Visit information"));
    const guide = documentFrom(patientGuideHtml);
    const guideEntries = Array.from(guide.querySelectorAll<HTMLElement>(".guide-topic[id]")).filter((section) => section.id !== "contact").map((section) => entryFromElement(section, "Patient guide", `/patient-guide/#${section.id}`, "Patient guide"));
    const reportEntry = { title: "View shared report", description: "Open a Carmen Health shared report with a QR code or four-digit report code.", searchText: "Carmen Health shared report QR code scan doctor four digit report code patient approved report", href: "/reports/", kind: "Shared report", action: "View shared report" };
    const contactEntry = { title: "Contact the clinic", description: "Send a general inquiry or call the clinic. Allow up to two business days for a reply.", searchText: "Contact the clinic general inquiry telephone phone email non urgent", href: "/contact/", kind: "Contact" };
    return [...serviceEntries, ...providerEntries, ...visitEntries, ...guideEntries, reportEntry, contactEntry];
}

/**
 * matches
 * ----------------
 * Finds entries whose visible clinic text includes every search term.
 *
 * December 11, 2026: Updated by Forrest Zhang for Shifa V2 patient search
 */
function matches(entry: SearchEntry, query: string): boolean
{
    const haystack = normalize(`${entry.title} ${entry.searchText} ${entry.kind}`);
    const terms = normalize(query).split(" ").filter(Boolean);
    return terms.length > 0 && terms.every((term) => haystack.includes(term));
}

/**
 * score
 * ----------------
 * Prioritizes exact and title matches without hiding other matching information.
 *
 * December 11, 2026: Updated by Forrest Zhang for Shifa V2 patient search
 */
function score(entry: SearchEntry, query: string): number
{
    const title = normalize(entry.title);
    const normalizedQuery = normalize(query);
    return title === normalizedQuery ? 3 : title.includes(normalizedQuery) ? 2 : 1;
}

/**
 * renderResults
 * ----------------
 * Presents matching clinic entries as navigable patient information cards.
 *
 * December 11, 2026: Updated by Forrest Zhang for Shifa V2 patient search
 */
function renderResults(entries: SearchEntry[], container: HTMLElement): void
{
    const list = document.createElement("ol");
    list.className = "search-result-list";
    for (const entry of entries)
    {
        const item = document.createElement("li");
        item.className = "search-result";
        const link = document.createElement("a");
        link.className = "search-result-link";
        link.href = entry.href;
        const kind = document.createElement("span");
        kind.className = "search-result-kind";
        kind.textContent = entry.kind;
        const title = document.createElement("h2");
        title.textContent = entry.title;
        const description = document.createElement("p");
        description.textContent = entry.description || "Open this clinic information.";
        const action = document.createElement("span");
        action.className = "search-result-action";
        action.textContent = entry.action ?? "Open information";
        const arrow = document.createElement("span");
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = " →";
        action.append(arrow);
        link.append(kind, title, description, action);
        item.append(link);
        list.append(item);
    }
    container.replaceChildren(list);
}

const params = new URLSearchParams(window.location.search);
const query = compactText(params.get("q") ?? "");
const input = document.querySelector<HTMLInputElement>("#clinic-search-input");
const summary = document.querySelector<HTMLElement>("#search-summary");
const results = document.querySelector<HTMLElement>("#search-results");

if (input) input.value = query;
if (summary && results)
{
    if (!query)
    {
        summary.textContent = "Find a service, care provider, visit detail, or patient guide topic.";
    }
    else
    {
        const found = buildSearchIndex().filter((entry) => matches(entry, query)).sort((left, right) => score(right, query) - score(left, query));
        summary.textContent = found.length === 0 ? `Nothing matched “${query}”. Try a service, provider name, clinic hours, or contact.` : `${found.length} ${found.length === 1 ? "result" : "results"} for “${query}”.`;
        if (found.length > 0) renderResults(found, results);
    }
}
