from csv import DictWriter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
DATA.mkdir(exist_ok=True)

first_names = ["Avery", "Morgan", "Jordan", "Casey", "Riley", "Taylor", "Quinn", "Reese", "Cameron", "Parker", "Sage", "Drew"]
last_names = ["Adams", "Bennett", "Chen", "Diaz", "Ellis", "Foster", "Grant", "Hayes", "Ibrahim", "Jensen", "Kim", "Lopez"]
domains = ["saas", "fintech", "healthcare", "retail", "logistics", "manufacturing", "professional_services", "media"]
reasons = {
    "saas": "Product usage signals are active and the account has a clear expansion conversation.",
    "fintech": "Recent buying activity suggests the team is evaluating a near-term workflow change.",
    "healthcare": "The account has an engaged operations team and a timely follow-up window.",
    "retail": "Traffic and contact activity point to a useful opening for a first conversation.",
    "logistics": "A recent operational signal gives the rep a specific reason to call this week.",
    "manufacturing": "The account is showing early intent around process visibility and planning.",
    "professional_services": "A new stakeholder appeared in the account activity, creating a warm opening.",
    "media": "The account has a current project signal and a focused reason to reconnect.",
}

rows = []
for index in range(1200):
    account_number = 10001 + index
    account_id = f"ACC-{account_number:05d}"
    score = max(0, min(100, 98 - ((index * 17) % 81)))
    domain = domains[index % len(domains)]
    account_name = f"{first_names[index % len(first_names)]} {last_names[(index * 3) % len(last_names)]} {index + 1:04d}"
    rows.append({
        "account_id": account_id,
        "account_name": account_name,
        "rank": index + 1,
        "score": score,
        "domain_type": domain,
        "reason": reasons[domain],
    })

# Demo records that map to the 10 review patterns.
overrides = {
    "ACC-10001": {"account_name": "Aster Labs", "rank": 1, "score": 98, "domain_type": "saas", "reason": "Expansion intent is rising across the platform team; the account is ready for a focused opening."},
    "ACC-10587": {"account_name": "Meridian Health", "rank": 44, "score": 84, "domain_type": "healthcare", "reason": "A new operations stakeholder is active this week and gives the rep a timely opening line."},
    "ACC-11200": {"account_name": "Zenith Holdings", "rank": 1200, "score": 28, "domain_type": "professional_services", "reason": "The account has a quiet but credible workflow signal worth keeping in nurture."},
    "ACC-10342": {"account_name": "Northwind Foods", "rank": 19, "score": 91, "domain_type": "retail", "reason": "Recent buying activity and a high-intent page visit make this a call-now account."},
    "ACC-10918": {"account_name": "Harborline Logistics", "rank": 98, "score": 74, "domain_type": "logistics", "reason": "A recent operational signal gives the rep a specific reason to call this week."},
    "ACC-10114": {"account_name": "Northstar University", "rank": 127, "score": 47, "domain_type": "university", "reason": "Student sign-ups are building after the fall cycle; use a campus-focused nurture follow-up."},
    "ACC-10771": {"account_name": "Pinecrest K12 Network", "rank": 432, "score": 35, "domain_type": "k12_school", "reason": "Student sign-ups are present but need a slower school-year nurture motion."},
}
for row in rows:
    row.update(overrides.get(row["account_id"], {}))

# Preserve the named demo ranks while reallocating every displaced generic row
# so the fixture still represents a unique 1–1,200 ranked queue.
reserved_ids = set(overrides)
reserved_ranks = {overrides[account_id]["rank"] for account_id in reserved_ids}
available_ranks = iter(rank for rank in range(1, 1201) if rank not in reserved_ranks)
for row in sorted(rows, key=lambda item: item["rank"]):
    if row["account_id"] not in reserved_ids:
        row["rank"] = next(available_ranks)

with (DATA / "call_list.csv").open("w", newline="", encoding="utf-8") as handle:
    writer = DictWriter(handle, fieldnames=["account_id", "account_name", "rank", "score", "domain_type", "reason"])
    writer.writeheader()
    writer.writerows(sorted(rows, key=lambda row: row["rank"]))

with (DATA / "notion_flagged_accounts_q3_2026.csv").open("w", newline="", encoding="utf-8") as handle:
    writer = DictWriter(handle, fieldnames=["account_id", "converted_to_paid"])
    writer.writeheader()
    for row in rows[:60]:
        writer.writerow({"account_id": row["account_id"], "converted_to_paid": "TRUE"})

print(f"Wrote {len(rows)} call-list rows and 60 paid flags to {DATA}")
