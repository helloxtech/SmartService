/// <reference types="vite/client" />

import servicesHtml from "../services/index.html?raw";
import teamHtml from "../team/index.html?raw";
import visitHtml from "../visit/index.html?raw";
import patientGuideHtml from "../patient-guide/index.html?raw";

type SearchEntry = {
  title: string;
  description: string;
  href: string;
};

const compactText = (value: string) => value.replace(/\s+/g, " ").trim();

const normalize = (value: string) =>
  compactText(value)
    .toLocaleLowerCase("en-CA")
    .replace(/[^a-z0-9]+/g, " ");

function documentFrom(html: string) {
  return new DOMParser().parseFromString(html, "text/html");
}

function readableText(element: Element) {
  const textNodes: string[] = [];
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) textNodes.push(walker.currentNode.textContent ?? "");
  return compactText(textNodes.join(" "));
}

function entryFromElement(element: Element, fallbackTitle: string, href: string): SearchEntry {
  const heading = element.querySelector("h1, h2, h3");
  const title = heading ? readableText(heading) : fallbackTitle;
  const description = Array.from(element.querySelectorAll("li, address, .contact-details > div, figcaption"))
    .map(readableText)
    .filter(Boolean)
    .join(" · ");
  return { title, description, href };
}

function buildSearchIndex(): SearchEntry[] {
  const services = documentFrom(servicesHtml);
  const serviceEntries = Array.from(services.querySelectorAll<HTMLElement>(".service-catalog-card[id]")).map((section) =>
    entryFromElement(section, "Our services", `/services/#${section.id}`),
  );

  const team = documentFrom(teamHtml);
  const teamContent = team.querySelector(".team-layout");
  const teamEntry = teamContent ? [entryFromElement(teamContent, "Meet your care team", "/team/")] : [];

  const visit = documentFrom(visitHtml);
  const visitEntries = Array.from(visit.querySelectorAll(".location, .visit-policy, .visit-contact")).map((section) =>
    entryFromElement(section, "Plan your visit", section.id ? `/visit/#${section.id}` : "/visit/"),
  );

  const patientGuide = documentFrom(patientGuideHtml);
  const guideEntries = Array.from(patientGuide.querySelectorAll<HTMLElement>(".guide-topic[id]")).map((section) =>
    entryFromElement(section, "Patient guide", `/patient-guide/#${section.id}`),
  );

  return [...serviceEntries, ...teamEntry, ...visitEntries, ...guideEntries];
}

function matches(entry: SearchEntry, query: string) {
  const haystack = normalize(`${entry.title} ${entry.description}`);
  const terms = normalize(query).split(" ").filter(Boolean);
  return terms.length > 0 && terms.every((term) => haystack.includes(term));
}

function score(entry: SearchEntry, query: string) {
  const title = normalize(entry.title);
  const normalizedQuery = normalize(query);
  if (title === normalizedQuery) return 3;
  if (title.includes(normalizedQuery)) return 2;
  return 1;
}

function renderResults(entries: SearchEntry[], container: HTMLElement) {
  const list = document.createElement("ol");
  list.className = "search-result-list";

  for (const entry of entries) {
    const item = document.createElement("li");
    item.className = "search-result";

    const link = document.createElement("a");
    link.className = "search-result-link";
    link.href = entry.href;

    const title = document.createElement("h2");
    title.className = "search-result-title";
    title.textContent = entry.title;

    const description = document.createElement("p");
    description.className = "search-result-description";
    description.textContent = entry.description;

    link.append(title, description);
    item.append(link);
    list.append(item);
  }

  container.append(list);
}

const params = new URLSearchParams(window.location.search);
const query = compactText(params.get("q") ?? "");
const input = document.querySelector<HTMLInputElement>('.site-search input[name="q"]');
const summary = document.querySelector<HTMLElement>("#search-summary");
const results = document.querySelector<HTMLElement>("#search-results");

if (input) input.value = query;

if (summary && results) {
  if (!query) {
    summary.textContent = "Search for a service, care provider, or patient guide topic.";
  } else {
    const matchesForQuery = buildSearchIndex()
      .filter((entry) => matches(entry, query))
      .sort((left, right) => score(right, query) - score(left, query));

    if (matchesForQuery.length === 0) {
      summary.textContent = `No clinic information matched “${query}”. Try a service, provider name, or visit detail such as clinic hours.`;
    } else {
      const label = matchesForQuery.length === 1 ? "result" : "results";
      summary.textContent = `${matchesForQuery.length} ${label} for “${query}”.`;
      renderResults(matchesForQuery, results);
    }
  }
}
