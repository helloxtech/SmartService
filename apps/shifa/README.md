# Shifa visit reports

## December 11, 2026 — Shifa V2 and Carmen production release

Production serves `shifa-live` source `d7ebe1a` from the standard build on Worker
`shifa-health-reports`, version `94de8dae-937a-4ab4-a270-dcfa64f3dd39` at 100%.
The previous version `434ed2cf-35cb-4ad1-b708-02bf7fee934b` is the rollback target.
The Shifa site embeds https://carmen.smartservice.ca/reports/ for both four-digit
access and QR pairing. Keep `VITE_SHIFA_DEMO_ONLY` unset for production.
The API, production databases, routes and native app were unchanged.

Verified all 30 served files against the tested build. The 19 web tests, seven
routing/contact tests and ten isolated database sharing tests passed. Both
desktop and mobile browser checks covered search, booking demo, form validation,
and opening and closing the sample report. A synthetic inquiry was stored in
isolated PostgreSQL only. No production inquiry was submitted.

The production QR image decoded from the rendered Shifa page at 1440 and 390 px
and the direct Carmen page at 390 px. A test client used the displayed QR to
pair a synthetic share without typing a code. Revocation closed the browser
report in 2.8 seconds. The live entry replaced an unused QR automatically after
122 seconds and the replacement decoded successfully. This check did not use a
physical iPhone camera.

## December 11, 2026 — Independent Shifa V2 review (before release)

The active clinic stays on `shifa-live` at `eec22cf` for this review. The
`codex/shifa-independent-v2` branch is an alternative, with no production
deployment, migration or mobile build. Do not run the deploy command below
for a preview. Run `pnpm --filter @shifa/web build:demo` from the repository
root and serve `apps/shifa/dist` on loopback. The clinic route is `/`,
the clinician route is `/reports/` and sample code `1234` uses fictional data.
The preview renders its local Carmen build, simulates the general inquiry,
and never books appointments. The explicitly labelled live Carmen link leaves
the preview. Standard builds retain the separate Carmen embed and the existing
Shifa API. The report permission, expiry and revocation contracts are unchanged.

Patient and mobile reviews found that the booking simulation overshadowed the
real phone path, Contact was indirect, and navigation crowded small screens.
The new clinic layout uses a single mobile header, direct phone and contact
actions, a separate scheduling demo and searchable providers, guide and reports.
See `clinic/`, page HTML, `src/booking-preview.css` and `src/contact-form.ts`.
The existing clinic homepage and older contact page disagree about hours.
Keep the weekday schedule with call-to-confirm guidance pending clinic confirmation.
The desktop report review identified lost focus on close. The Carmen view now
returns focus to the code field and separates concerns visually from measurements.
See `src/app.tsx`, `src/report-dashboard.tsx` and `src/styles.css`.

Both web builds passed. Local browser checks covered clinic navigation, eight
guide topics, search, demo scheduling and contact validation without sending.
The embedded sample passed at 320, 390, 768, 1024 and 1440 px in Chromium and
390 px in WebKit, including dates, concern selection, measurements, record view
and return focus. Mock responses exercised QR renewal, approval, revocation,
four-digit phrase approval and expiry. The demo assets passed 209 internal path
and fragment checks across nine pages. All 19 frontend tests and the TypeScript
check passed. The October 29 realism revision (02b06cf) removed six measures.
The V2 demo test now verifies the 18 retained IDs and rejects duplicates.
The previous 24-measure check was misplaced in the Vancouver DST test.
This validation correction leaves the demo, report service and patient data unchanged.
Before replacing V1, recheck real device pairing and revocation with an
authorized synthetic share, and verify clinic delivery in an approved test target.

## December 8 scan-to-open candidate

The report entry shows a two-minute QR code beside the four-digit form.
Patients tap Scan doctor’s QR code in the active Carmen share and scan the
doctor’s screen. The doctor browser opens that selected report automatically.
Four-digit codes still use phrase approval.

The QR contains a one-time challenge. The browser's separate read token
stays in that tab. Carmen uses the current share owner's token to approve
the scan. The browser inherits the same report expiry and loses access when
the patient stops sharing. Apply `20261209021828_shifa_qr_report_pairing.sql`
on the dedicated Shifa database before releasing the matching API.

The isolated API suite covers single use, expired codes, wrong browser and
owner credentials, original share expiry, and revocation. Native iPhone
simulator checks cover the Scan button, camera-unavailable fallback and
Stop sharing. The browser opened an approved synthetic QR report and
returned to entry after that share was revoked. Desktop and 390px checks
covered the QR layout and the demo path. Physical camera capture requires
a device check.


## December 8 Carmen Health sharing candidate

The doctor dashboard opens and resets to the full date interval included in
the patient-approved report. Doctors can narrow the range. Date inputs and
the timeline stay within the bounds of the original snapshot in its timezone.

The Carmen Health picker uses 30, 60, 120, and 180 minutes. The API and
`20261209015818_shifa_share_expiry_options.sql` also accept the legacy
15- and 240-minute values. Apply the migration and deploy the matching API
before distributing the new Carmen picker, so each option works end to end.
Existing approval, revocation, and expiration behavior remains in place.

Local checks used synthetic data. The database and API expiry tests passed,
including all six supported windows. A 390px browser check narrowed and reset
the shared window and verified its date and timeline bounds. Production
continues to use the current deployed version.


The first October 29, 2026 release at https://shifa.smartservice.ca provided a synthetic demo. See Report pickup deployment below for the later patient-sharing release.

From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --filter @shifa/web dev
pnpm --filter @shifa/web test
pnpm --filter @shifa/web typecheck
pnpm --filter @shifa/api build
```

Open `http://127.0.0.1:5180` and enter **1234**. This reserved code loads a local synthetic example with 18 measurement types over 180 days, including paired blood pressure and eight lab measures. Six concerns have distinct histories with gaps and follow-up records. It never retrieves a private patient's report.

For the real approval flow, first prepare the isolated database in `../shifa-api/README.md`. Then run `pnpm --filter @shifa/api dev:local` from the repository root. This server binds only loopback on port 8789 and uses synthetic keys. Never use real health data with this validation server. The Vite proxy forwards `/api/shifa` to it. The Carmen Debug simulator accepts the loopback-only `SHIFA_API_BASE_URL` environment override; Release uses the proposed HTTPS hostname.

## Product behavior

- One selected, frozen report can contain measurements, ongoing concerns, symptom updates, questions, test-result notes and medication events. No account is required.
- Patient previews the exact snapshot and explicitly agrees before upload. The temporary server snapshot is encrypted; ownership and doctor-request capabilities are separate. The four digits locate a pending request, not an unapproved report. The patient approves the matching phrase shown in the doctor's browser.
- Default expiry is 60 minutes; 15 and 240 minutes are available. Stop sharing revokes access and deletes the temporary report and linked requests. Expiry denies access immediately; server cleanup removes rows on the next call or five-minute scheduled sweep. Downloaded/printed/viewed copies cannot be recalled. Provider backups and retention need verification before production use; this implementation makes no claim of instantaneous backup erasure.
- Date range, source, context and aggregation filters operate on the selected snapshot. Calendar days use its timezone. Missing observations are gaps. Individual readings retain their recorded precision; summary means are rounded for display. Charts share a global histogram navigator with two resize handles, whole-window panning, 7/30/90-day shortcuts, date inputs and keyboard control. Point/period selection highlights every chart and filters the summary values, symptoms and raw records. Visuals support focus mode, drag ordering and accessible move buttons; the raw table provides exact values and keyboard selection.
- Symptom summary shows recorded onset, first/latest updates and patient questions, with a full timeline. It does not generate diagnoses or invent medication effects. `Print this view` prints the current report section; the original Carmen PDF/Word export remains available.
- Generic laboratory/custom measurements in the current Carmen app are factual test-result notes. The web schema and demo support numeric lab charts, but this does not imply native structured lab capture has been implemented.

## Verification and visual evidence

On October 28, 2026 PDT: 11 frontend tests (7 report-model and 4 date-window) and 5 API/PostgreSQL tests passed, along with scoped ESLint, strict typechecks, Vite build and Worker dry-run. Browser checks covered code 1234, date/source/context selection, raw-record point linkage, actual time-brush drag, actual chart reorder and a 390px viewport. A real simulator-to-local-API exercise showed only the approved selected BP/symptom snapshot and cleared the browser after patient revocation; SQL then contained zero shares and linked requests.

The visual baseline was rendered from Carmen's existing `DoctorReportPage` using synthetic records. The revised web implementation preserves the large paired BP chart, four clear summaries and restrained report typography. Compared with the generated design concept, the implementation uses explicit filter labels, all available metric categories, factual sample events instead of a named prescription, and no invented clinical target bands. Event detail and symptom summaries use recorded source text; switching interface language does not translate or rewrite patient entries.

Review artifacts are kept in this Codex task's `implementation` folder: `carmen-existing-report.png`, `shifa-redesigned-report.png`, `shifa-mobile-report.png`, `shifa-approved-local-report.png`, and `shifa-revoked.png`. These are local synthetic screenshots, not production evidence.

The chart module is lazy-loaded but still produces Vite's 500 kB chunk warning (about 196 kB gzip); the build passes. Hosted service credentials, encryption key, chosen database/region/retention, route/DNS and production authorization remain deployment prerequisites. Do not push `main` to bypass the existing Cloudflare deployment gate.

## Power BI interaction revision — October 28, 2026 PDT

Reviewed Microsoft's actual Developer Playground sample and official report screenshot, with a UI specialist and data-analysis review. References: [date slicers](https://learn.microsoft.com/en-us/power-bi/visuals/power-bi-visualization-slicer-visual), [sample reports](https://learn.microsoft.com/en-us/power-bi/create-reports/sample-datasets), and [filtering/highlighting](https://learn.microsoft.com/power-bi/create-reports/power-bi-reports-filters-and-highlighting). This is a custom ECharts implementation; Microsoft Power BI is not embedded and full product parity is not claimed.

The revised canvas has a compact measurement rail, consistent summary cards, one dominant chart, comparison charts and same-period events. One shared date navigator controls all views. Aggregated tooltips show the actual mode, unit, paired values and sample count; partial weeks remain visible and selectable. Selection statistics use the same clipped period as the raw records. Missing dates stay gaps, units stay separate, and no clinical thresholds or inferred causation are introduced.

Browser verification exercised handle dragging, whole-range panning, keyboard adjustment, quick ranges, manual single-day input, source filtering, chart drag ordering, focus mode and linked raw records. The 390px viewport has no horizontal page overflow. New local synthetic review artifacts: `shifa-powerbi-overview.png`, `shifa-powerbi-selected.png`, `shifa-powerbi-mobile.png` in this task's `implementation` folder. Prior API/native test evidence is unchanged; this revision changes only the report frontend. Production deployment remains pending authorization and the prerequisites above.

## Expanded demo data — October 28, 2026 PDT (superseded October 29)

The user requested complete, rich sample content, especially symptom follow-up. All 24 measures now have observations in each 7/30/90-day preset. Six symptom scenarios include onset, changing severity, duration/context, recorded actions, visit notes and questions; each has a daily update throughout the most recent 30 days, so recent single-day selections remain useful. Morning/evening medication history includes recorded missed entries; lab values also appear as timeline events. These are synthetic scenarios only, with no real patient data, prescription or inferred diagnosis. Genuine report filtering and missing-data behavior remain unchanged.

Validation: 14 frontend tests, including three fixture-coverage tests for preset completeness, every recent day's symptom updates and valid event links. The browser was checked on Symptoms & medication and a single-day scope. This change is local, committed on the existing task branch, not pushed or deployed.

## Doctor-focused symptom visual review — October 29, 2026 PDT

Overview now shows the chosen primary measurement and event context; the full multi-chart comparison remains in Explore trends. Symptom follow-up uses a compact concern index (latest rated severity/date, first-to-latest values in the filtered period, patient question), one focused 0–10 severity plot and a second aligned grid for medication, tests, visits, recorded actions and notes. The same global date and source scope applies; symptom view omits measurement-only controls and the measurement sidebar.

Selecting a chart mark highlights the day and opens every matching event with its original time, source and detail. It does not change period-level concern summaries. The All symptom & event records tab includes every event in the current date/source scope, across concerns; Measurement records remains the numerical measurements view. Unassigned or unshared-concern symptoms have an explicit Other symptom records entry, shown as unconnected points. Unassigned non-symptom records remain contextual events, not presumed treatments for the focused symptom.

Severity values are neither averaged nor zero-filled. Gaps in report-local calendar days remain gaps; axes stay 0–10. Event markers group by local day and type and retain all events; hover previews are bounded, with complete details in the table. Both plots have identical horizontal bounds. Color and temporal proximity imply no diagnosis, urgency, treatment effect or causation.

Validation: 18 frontend tests, strict typecheck/build and scoped ESLint. Browser checks exercised concern switching, a test-day click (all 11 same-day records, including eight lab results), unchanged period summaries after selection, the complete 311-event 30-day table, source-filtered no-severity state, one-chart Overview versus four-chart Explore trends, and a 390px layout without page overflow. Screenshot: `shifa-symptom-visual-review.png` in this task's local implementation artifacts. The pre-existing chart chunk warning remains (~200 kB gzip); no new library or service was added. This is implemented/local-tested work, not a clinical validation or Production deployment.

## Unified English report — October 29, 2026

This supersedes the earlier separate Overview/Explore trends layout. Reports open on Health trends with four selected measurements; every selected metric has its own chart. Latest values and period statistics appear in each chart instead of duplicate selector cards. Patient symptom questions remain in the compact summary, linking to the complete symptom timeline. Symptoms & medication and Measurement records remain separate tabs. Shifa uses English only; the native Carmen language behavior is unchanged.

Validation: 18 frontend tests, scoped ESLint, typecheck/build, and desktop/mobile browser checks for selection, focus/restore, summary navigation, records and no horizontal overflow at 390px. Local screenshot: `shifa-health-trends-english.png` in this task's implementation artifacts. Local candidate only; not pushed or deployed.

## Simplified symptom review — October 29, 2026

Supersedes the earlier symbol-lane timeline: the chart now contains severity only, with descriptions in point tooltips. Selecting a point or recorded day shows symptom descriptions and a chronological text timeline of linked/unassigned events below. The full event records table remains available. Primary navigation contains Health trends and Symptoms & medication; measurement rows are secondary chart-level View data, with an explicit return preserving chart selections. Browser verified these flows and a 390px viewport; 19 frontend tests and build/typecheck/lint passed. Screenshot: `shifa-simple-symptoms.png` in local implementation artifacts. Not deployed.

## Report pickup deployment

Deploy the Shifa Worker from `shifa-live` with `pnpm --filter @shifa/api deploy`. Temporary patient reports use the Carmen Health Reports Supabase project in Canada Central. The Worker runs report cleanup every five minutes. Cloudflare stores `CARMEN_REPORTS_SUPABASE_SERVICE_KEY` for report storage and `SHIFA_ENCRYPTION_KEY` for snapshot encryption. Preserve those bindings and the separate `SHIFA_SUPABASE_SERVICE_KEY` for the clinic contact form on subsequent releases. Code `1234` still opens the sample report.

Verify a newly generated code opens the real pickup flow, waits for patient approval, and stops returning the report after revocation. Use a synthetic report for the check. For local demo assets, run `pnpm --filter @shifa/web build:demo`.

## December 8, 2026 — Visit contact form

The Visit page now gives the original clinic contact form a high-contrast open button and shows a phone alternative. The previous iframe loaded a different domain, so the Shifa stylesheet could not make its inputs easier to read. The link resolves to the existing clinic form and retains its submission and verification flow. No inquiry was sent during verification. Published to shifa.smartservice.ca as Worker version `9186d9f9-e29c-49da-a9dc-3ded7d58451a`. In the live 390 px viewport the button opened the original form and its Submit control was visible.

## December 8, 2026 — Native clinic contact form

Visit opens the clinic's `/contact/` page. Its name, email and message are sent to the Shifa Worker and written to `shifa_private.contact_submissions` in the dedicated Shifa Supabase project. Project operators can open Table Editor, select the `shifa_private` schema, and review the table. Website visitors have no access to stored rows. The ordered migration lives under `apps/shifa-api/supabase/migrations`; apply it before deploying the Worker. Roll back the Worker if necessary and keep the private table so received messages remain available.

Local checks covered the 390 px form, validation, success after an actual synthetic database write, anonymous access denial, four focused Worker tests, and the Worker dry-run. The existing report test's 24-versus-18 demo measurement assertion also fails on the previous revision.

Production: Supabase migration `20261209040259` was applied to the dedicated Shifa database and verified to deny browser roles access to saved rows. The existing report RPC fingerprint matched before and after. Cloudflare Worker `a24b3a30-fbbd-4d4c-81b3-82c4cf5b7501` deployed runtime source `003b1ab`; rollback Worker `9186d9f9-e29c-49da-a9dc-3ded7d58451a`. A 390 px live browser submission showed the confirmation and its single synthetic test row was verified in the private table. The test row is marked TEST ONLY for operator review.

## December 8, 2026 — Appointment booking demo entry

The site’s booking demo uses the shared dialog in `src/booking-preview.ts`. Its entry points are marked as a demo and open in place. It walks through sample physician, date, and time selections before showing a demo confirmation. It collects no patient information and makes no booking request. Visitors who want an appointment can call the clinic.

Production: runtime source `e57b4c9` is live as Cloudflare Worker version `f9041378-87d8-44be-9baf-eb76502c8256` (rollback `a24b3a30-fbbd-4d4c-81b3-82c4cf5b7501`). The full Visit demo passed on the live site at 390 px, including provider, day, sample time, review, confirmation, and keyboard focus return. Home, Services and Patient Guide opened the same dialog in local browser checks. The Worker dry-run passed.

## December 8, 2026 — Carmen report portal and Shifa embed

Carmen's public doctor entry is [carmen.smartservice.ca/reports/](https://carmen.smartservice.ca/reports/). Shifa's report route keeps the Shifa header and embeds that entry. The Carmen report document permits only the Shifa origin as an embedding parent. Both hostnames use the same Worker, and report uploads and requests use the dedicated Carmen database. The Shifa contact form continues to use the Shifa database.

Build 14 was signed with the temporary reviewed configuration, which was restored, and installed on the iPhone 12. The device owner confirmed scan-to-open without a four-digit code or a separate approval and saw the browser close the report after Stop sharing. The test was on the synthetic local server.

The QR migration was applied on the Carmen production SQL console; its function fingerprint matched the isolated migration test and retained service-only execution. The QR migration also includes the preceding sharing-duration change. Worker `6cccd0de-3122-4a12-a960-06d68e6ce229` deployed source `bf89780`; rollback is `f80395ae-3811-4425-8598-f5c94e7e7433`. The production synthetic QR bind, report read, and revocation passed. The published DNS records resolve through public resolvers. Shifa's live iframe markup and framing policy were verified. At verification time, the Mac's configured DNS resolver still returned a cached negative answer for the new hostname.

### Automatic QR renewal and report navigation

The Carmen doctor page replaces an unscanned QR automatically when the server reports expiry. Once scanned, the report uses the patient-selected sharing deadline. Stop sharing revokes access on the server and the browser closes the report on its next status check. Shifa inherits the change through its existing Carmen embed.

The report uses two prominent controls, Health trends and Concerns. The second matches the app terminology and retains the concern, symptom and medication details. Local browser checks covered automatic QR renewal, opening a synthetic report, revocation, both report views, and the 390 px layout. The Worker build and seven host-routing and contact checks passed. The previous production Worker version, available for rollback, is `6cccd0de-3122-4a12-a960-06d68e6ce229`.

Production Worker `88f36731-8c3a-4f2f-b422-2ea2c36b1f72` serves report source `e0bc5fe` on both domains. From Shifa’s View shared report link, the embedded page replaced the original QR after its live two-minute lifetime without interaction, then opened the sample report and switched to Concerns. The direct Carmen page showed both controls at 390 px without horizontal overflow. A synthetic live share confirmed the selected access expiry and was revoked after verification. A short local share also closed at its configured deadline.

### Single-page report

The report groups Concerns and Measurements in one left navigation rail. Trends, the selected concern's timeline, and related records appear as sections of the same report. Selecting a concern moves focus to its details within the report. The phone layout exposes the same sidebar through compact navigation links. QR pairing and report access are outside this UI change.

Verified the sample report at 1280 and 390 px, including mouse and keyboard concern selection, measurement toggling, underlying records, and no horizontal page overflow on mobile. The frontend build and eight focused date and symptom checks passed. Production serves source `f861176` on Carmen and Shifa through Cloudflare Worker version `434ed2cf-35cb-4ad1-b708-02bf7fee934b`. Rollback version is `88f36731-8c3a-4f2f-b422-2ea2c36b1f72`. The live check followed Shifa’s View shared report link and confirmed the QR renders, the sample opens, concern selection works, and toggling a measurement removes and restores its chart. The direct Carmen report passed the 390 px phone layout and concern-switching check. The local preview uses the demo-only build.
