# Call List Dashboard

A single static page for the Sales Development call-list review. The page loads its records at runtime from a replaceable local CSV adapter; account rows are not hard-coded in the UI.

## Run it

```bash
python3 -m http.server 3000 --bind 0.0.0.0
```

Then open the project through Preview. The project also declares this command as its managed `web` runtime.

## Data source

The page reads:

- `data/call_list.csv`: the ranked call-list source of truth.
- `data/notion_flagged_accounts_q3_2026.csv`: the customer-status file joined by `account_id`.

`call_list.csv` must include `account_id`, `account_name`, `rank`, `score`, `domain_type`, and `reason`. The score is numeric from 0 to 100. The page derives the priority band from the score: 80–100 is `Call now`, 50–79 is `Call this week`, and 0–49 is `Nurture`.

The status file must include `account_id` and `converted_to_paid`. Values `TRUE`, `true`, `1`, `yes`, and `y` are treated as paid. Replace the demo CSVs with the real exports using the same headers; no component changes are needed.

## Included behaviors

The search trims whitespace and ignores case, matching IDs, names, domains, and reasons. The account picker contains every loaded record. Filters support priority band, domain type, and sort order. The quick-intent control handles requests for the highest-ranked `university` or `k12_school` account. Unknown requests show a clear not-in-list message. Selected accounts show rank, score, derived band, call reason, and a paid-customer marker when applicable.

The included data is a generated demo fixture because the real 1,200-account export was not present in the workspace. It contains all 1,200 rows and 60 paid flags so the demo can exercise the complete page shape immediately.
