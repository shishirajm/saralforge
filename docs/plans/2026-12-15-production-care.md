# Production care and founder credibility — 15 December 2026

Source: marketing review in chat on 15 December 2026. Shishir approved it and said "go ahead".

## Decisions from Shishir (15 December 2026)

- New lead offer alongside building: production launch safety and ongoing maintenance.
- Positioning: one accountable partner across the software lifecycle: plan, build, launch, run, grow.
- **Launch Safety Review: A$400, fixed price.** **Care Plan: from A$100 a month (raised from A$50 on 15 December 2026). Prices exclude GST.** These override brief Q7 ("Talk to us") for these two offers only. Build work stays "talk to us".
- **Outage response: within 1 hour, 7am–9pm AEST**, every day. The page says this means starting the investigation, not a fix time.
- Business email stays `forgesaral@gmail.com`.
- Founder section approved: Shishir Mallasandra, with a LinkedIn link. "18+ years" (career began July 2008), not 20. Commonwealth Bank and ubank may be named as past employers. Never name the current employer (brief Q4). Employer metrics are not published.
- No photo yet. The section is built so a photo can be added later without a layout change.

## In scope

1. **Home hero.** H1 covers building and keeping software safe. A second action: "Already built something? Get a launch review", linking to `/care.html#review`. Keep the proof strip.
2. **Home: new "Launch and look after" section** after Selected work. Summarises the Review ($400) and Care Plan (from $50/month) and links to `/care.html`.
3. **Home services list and Services page reordered into a lifecycle:** Plan → Build → Launch → Run → Grow. "Cloud and cost clarity" (`#cloud`) becomes "Launch safely and keep it running" and keeps the `#cloud` anchor, because guides link to it.
4. **New `/care.html` page:** who it's for (apps built with AI tools or a freelancer), the Launch Safety Review deliverables, the Care Plan from A$50 (larger needs "quoted to suit" instead of named Care/Partner tiers, to avoid publishing unapproved tier prices), exact response-hours wording, a short note on what is quoted separately, and an FAQ. Add it to nav, footer, sitemap, url-inventory, llms.txt and the generated-guide shell.
5. **About: founder section** with approved facts and a LinkedIn link.
6. **Home about block:** replace generic "proven industry experience" with "18+ years".
7. **Start form:** add the need options "Review something I've already built" and "Ongoing maintenance and support", plus an optional "What is it built with or hosted on?" field included in the email body. Read `?need=` from the URL so the care page can preselect an option.
8. **Docs:** claims register (18+ years, employers, prices, response hours), publishing approvals (offer update), `guides.json` cloud service label and blurb.

## Out of scope

Founder photo, domain email, new guides, analytics, payment or booking.

## Verification

- Regression tests first: care page exists and is linked; prices and hours are stated exactly; founder section and LinkedIn link exist; the "20 years" figure and current employer are absent; new form options exist; `#cloud` anchor is kept.
- `npm test`, `npm run check:production`, then a browser check at 320, 768 and 1440 px.
- Reviewers: content-claims, a11y-responsive and perf-seo, run in parallel. Verify findings, fix what is warranted, then report. Deploy only when Shishir asks.
