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
- [ ] Validate the demo with the ten request patterns from `RepLookupRequestsfortheCallListDashboardDemo.md` once the real export is supplied.
