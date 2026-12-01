# Call List Dashboard TODO

## Load and replaceable data source
- [x] Load the complete ranked account dataset through a local CSV adapter without hard-coding records into the UI.
- [x] Join `data/call_list.csv` with `data/notion_flagged_accounts_q3_2026.csv` for `converted_to_paid` and document the expected schema.

## Account lookup and selection
- [x] Search accounts by ID or name with whitespace trimming and case-insensitive matching.
- [x] Select an account from a searchable dropdown or account list and show its rank, score, priority band, and one-line reason.
- [x] Show a clear not-in-list message for unknown accounts without crashing or rendering a blank page.

## Queue operations
- [x] Display Call now, Call this week, and Nurture priority bands derived from score.
- [x] Filter and sort the queue, including a Call now-only view ordered by rank.
- [x] Interpret the highest-ranked account request for `university` or `k12_school` and show its rank, score, band, and reason.
- [x] Mark `converted_to_paid = TRUE` accounts as already paying customers.
- [x] Ensure displayed account records have visible scores and reasons.

## Evidence
- [x] Validate the demo fixture with the ten request patterns from `RepLookupRequestsfortheCallListDashboardDemo.md`.
- [ ] Re-run the same ten checks once the real export is supplied.

### Demo lookup results

| # | What was typed or selected | What the page showed |
|---:|---|---|
| 1 | `ACC-10001` | Aster Labs — rank 1, score 98, Call now, expansion-intent reason. |
| 2 | `ACC-10587` | Meridian Health — rank 44, score 84, Call now, active-operations-stakeholder reason. |
| 3 | `ACC-11200` | Zenith Holdings — rank 1,200, score 28, Nurture, workflow-signal reason. |
| 4 | ` ACC-10342` | Northwind Foods — same account as the trimmed ID, rank 19, score 91, Call now. |
| 5 | `acc-10918` | Harborline Logistics — same account as uppercase ID, rank 98, score 74, Call this week. |
| 6 | `ACC-11347` | Clear “account is not in this list” message; page remains usable. |
| 7 | Selected `Northwind Foods` from the account picker | Northwind Foods — rank 19, score 91, Call now, reason visible in the account brief. |
| 8 | “Highest-ranked university or k12_school” | Northstar University — rank 127, score 47, Nurture; reason mentions student sign-ups. |
| 9 | Call now-only filter | Only scores 80–100, ordered by ascending rank, with score and reason visible. |
| 10 | Selected paid `Aster Labs` from the list | Rank 1, score 98, Call now, reason visible, plus “Already pays” / `converted_to_paid = TRUE`. |
