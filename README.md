# Al Gharbiah — AI Investment Intelligence Platform (prototype)

A clickable, frontend-only prototype of Al Gharbiah's investment intelligence platform, with the **Al Corniche** mixed-use development as the main use case.

- **No backend, database, auth or live AI.** All state lives in the browser tab (Zustand + `sessionStorage`), so scenarios, reports and new projects last for the session.
- **The financial engine reproduces the Al Corniche workbook** (`Al Corniche Project_20261218.xlsm`) month by month (m0–m84) and matches all 26 reference outputs (`npm run validate`).
- **Every number is labelled by source:** *Workbook* (from the Excel file), *Calculated* (engine output), *Illustrative* (demo data for other projects) or *Simulated AI*.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
npm run validate   # engine vs workbook reconciliation (26 checks)
```

## Demo flow (≈5 minutes)

1. **Role selection** (`/`). Pick *Investment Director*.
2. **Dashboard.** Portfolio KPIs, AI brief and the decision-journey tracker.
3. **Al Corniche → Financial Model.** Click *Edit assumptions*, change e.g. the off-plan price, watch the live impact rail, then *Save as new scenario*.
4. **Scenarios.** Drag the levers (construction cost, prices, hotel occupancy/ADR, interest, delay, exit cap). The results, "why it moved" waterfall and tornado chart all recalculate live. You can Save, Duplicate, Reset or Recalculate.
5. **Compare.** Pick 2–4 scenarios to see absolute and % variances, then *Select preferred* and *AI explanation*.
6. **AI Insights.** Ask in plain English ("What if construction costs rise 15%?", "Explain A vs C", "Summarise for the board").
7. **Reports.** *Generate report* builds an A4 investment paper; *Print / Save as PDF* exports it.

Also try *Create New Project* (a four-step wizard with a live feasibility preview) and *Admin settings* (switch to the Administrator role).

## Roles

| Role | Edit assumptions | Manage scenarios | Select preferred | Generate reports | Admin |
|---|---|---|---|---|---|
| Investment Director | ✓ | ✓ | ✓ | ✓ | |
| Financial Analyst | ✓ | ✓ | | ✓ | |
| Development Manager | Development only | ✓ | | | |
| Management / Board | | | | ✓ | |
| Administrator | ✓ | ✓ | ✓ | ✓ | ✓ |

## Structure

```
src/lib/engine/      monthly financial engine (model.ts = Al Corniche, simple.ts = illustrative projects)
src/lib/levers.ts    scenario levers and how they map onto assumptions
src/lib/fields.ts    assumption catalogue with workbook cell references
src/lib/analysis.ts  sensitivities, break-evens, attribution, risk register
src/lib/insights.ts  simulated AI analyst (intent router + answers composed from engine results)
src/lib/store.ts     session state (projects, scenarios, preferred, reports, activity, admin)
src/app/             routes (App Router); project pages live under projects/[id]/
src/components/      shell, charts, report renderer, shadcn/ui
scripts/             validation and insight checks (run with npx tsx)
```

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Recharts · Zustand · Motion · NumberFlow · cmdk · sonner.

## Deploy

The app is fully static and client-side. On Vercel, import the repository with the default Next.js settings; no environment variables are needed.

## Notes

- Brand imagery and logos are hot-linked from algharbiah.sa for the demo.
- Obhur Gardens and Aliyat Al Khaldiah use real public project facts with **illustrative** financials. Projects created in the wizard use the simplified illustrative engine, not the Al Corniche workbook logic.
- AI answers are simulated: deterministic text composed from real engine results (sensitivities, break-evens, attribution). Nothing leaves the browser.
