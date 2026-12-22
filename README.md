# Float

**Know your lowest point before you move.** Float helps first-job and new-job movers see how long their savings will last through the first 12 weeks in a new city. Edit one sentence to get a dated cash timeline, the lowest balance, and the extra buffer needed to stay above a safety floor.

Float was built with AI assistance under Urval Jain’s direction.

[Open Float](https://float-planner-blue.vercel.app) · [Remote MCP endpoint](https://float-planner-blue.vercel.app/api/mcp)

The starter Bengaluru plan moves on 1 January 2027 and receives its first salary on 29 January. Its lowest balance is −₹6,000 before salary arrives that day, so it needs ₹16,000 to keep a ₹10,000 floor. Replace the labelled city estimates with your own quotes. The planner saves edits in your browser. A copied plan link contains a snapshot of those inputs, including money amounts.

## Screenshots

[Desktop screenshot](docs/float-desktop.png) · [390px mobile screenshot](docs/float-mobile.png)

![Float’s centred planner and dated cash chart on desktop](docs/float-desktop.png)

## Connect to Claude

1. Open **Plugins → Connectors** in Claude. In versions that show **Customize**, open **Customize → Connectors**.
2. Choose **Add → Add custom connector**, paste `https://float-planner-blue.vercel.app/api/mcp` as the server URL, and continue.
3. Name it **Float**, confirm the detected **No sign-in** method, and choose **Add**.
4. Open a chat and enable **Float** in the tools or connectors menu.

Claude Free allows one custom connector. A new connector needs that slot to be available. The Bengaluru example was verified in Claude, where `calculate_plan` returned −₹6,000 on 29 January 2027, a ₹16,000 buffer, and Short status.

- **`calculate_plan`** gives the lowest balance, date, buffer, status, and 12 weekly summaries. Try “Use Float to calculate Bengaluru with ₹60,000 saved, a ₹30,000 monthly salary, and first salary in week five.”
- **`compare_cities`** uses the same dates, savings, and salary for two city estimates. Try “Compare Bengaluru and Hyderabad using those same inputs. Tell me how much less buffer the lower-cost city needs.”
- **`suggest_levers`** calculates the gains from changing one assumption at a time. Try “Which lever in the Bengaluru plan reduces the buffer most? Show the dates and amounts it changes.”

[Claude’s custom connector guide](https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities)

## Run locally

Use Node.js 22 or later and npm.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. The local Streamable HTTP endpoint is `http://localhost:3000/api/mcp`.

## Architecture and decisions

| Path | Responsibility |
| --- | --- |
| `lib/float/engine.ts` and `dates.ts` | Pure calculation over whole rupees and calendar dates. Build the transaction timeline, find its low point, and calculate buffers and levers. |
| `lib/float/presets.ts` | Editable illustrative ranges for a room in a shared home in Bengaluru, Hyderabad, and Pune. The file documents each common assumption. |
| `components/float/`, `components/ui/`, `hooks/` | Centred story and verdict, responsive SVG chart, editable costs, leverage previews, undo, and the weekly breakdown. Plan state is saved to `localStorage`, and share snapshots live in the link’s URL fragment. |
| `app/api/mcp/route.ts` and `lib/float/mcp.ts` | Public, stateless Streamable HTTP using the official MCP TypeScript SDK and Zod. All three read-only tools use the same engine as the app. |

- **Buffer** is `max(0, safety floor − lowest balance)`. Safe means the plan meets the floor, Tight means the low is nonnegative but below the floor, and Short means the balance goes negative.
- **Timing** covers 84 calendar days, starting on move day. Costs due on the same date as salary settle first. First rent covers the move-in calendar month, with later rent due on the chosen monthly day. Short months use their last day when needed. The slip scenario moves only the first salary by seven days.
- **Chart** shows opening savings, move-day change and close separately. The vertical scale follows plotted daily balances. Transaction lows are kept even when a salary payment raises the closing balance that day.
- **Split deposit** assumes the landlord accepts two payments. The first is due on the original deposit date and the second the day after first salary in the previewed scenario. Once applied, changing the salary date keeps the two scheduled payment dates. The buffer gain accounts for the full 12 weeks, including a low that moves to a later date.

## Testing

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Vitest covers calendar boundaries, salary timing, the deposit cliff, floor and zero-savings cases, split-deposit preview parity, comparison deltas, and chart scaling. Playwright covers story edits, verdict changes, levers and undo, salary slip, custom costs, storage and sharing, city-switch confirmation, and the 390px layout with an automated WCAG AA scan.

To list the public tools with the official Inspector:

```sh
npx @modelcontextprotocol/inspector --cli https://float-planner-blue.vercel.app/api/mcp --transport http --method tools/list
```

## Business plan

**Problem.** New hires compare offers using monthly salary, while relocation bills arrive on specific dates. A lease deposit, travel, brokerage, setup, and rent can all come due before the first paycheck. The decision is whether the mover has enough cash at the lowest point.

**Product.** The user enters savings, salary, city, and first payday. Float puts the move-in costs and upcoming paydays on a dated timeline, shows the buffer gap, and lets the user see what a realistic timing or cost change would do. A student can share a snapshot with family, and an employer can use the same planner in offer or onboarding material.

**Market.** An illustrative bottom-up model starts with 200 college placement teams, each with 400 graduating candidates a year. If 30% need to relocate, the cohort contains 24,000 potential planners a year. If partners reach half of them and 30% of those reached finish a plan, that is 3,600 completed plans a year. These are assumptions to validate with placement teams, not measured adoption. Employer onboarding is a second channel and may overlap with the college cohort.

**Business model.** Keep the planner free for movers. Sell optional onboarding packages, rollout support, and internal assumption templates to employers and colleges. At a hypothetical ₹50,000 annual fee per partner, 20 partners would bring in ₹10 lakh annually. Revenue is limited to planning partnerships, with a permanent exclusion for lending, credit referrals, and selling personal plans.

**First 100 users.** Recruit two placement teams and two early-career recruiting leads. Run a 15-minute session during their next relocation cohort and share an example attendees can edit. Four cohorts of 50 people at 50% completion would yield 100 completed plans. Measure completion and distribution with partner counts and opt-in feedback. Ask each cohort whether seeing the low point changed a decision about housing, savings, or move timing.

**Competition.** Spreadsheets can model bespoke scenarios but require setup and date formulas. Monthly budget apps help track categories. Cost-of-living comparisons help users estimate prices across cities. Float’s distinguishing output is a dated lowest balance and a buffer amount, with the assumptions in view and changes priced against the same timeline.

**Two- to three-year vision.** Establish a reusable relocation checklist with placement partners, then let employers publish an optional scenario with their own payroll and reimbursement dates. Expand city assumptions through partner input. Keep the same calculation and cost-level transparency across the web planner and MCP.

**Risks and mitigations.** Estimates may differ from actual quotes, so label the ranges and make the inputs editable. A payroll policy may change the result, so show actual dates and give users a salary-slip scenario. Partners may reach users after they've committed to a lease, so test distribution at the offer stage. Share links include money amounts, so make sharing explicit and keep the default plan in the browser.
