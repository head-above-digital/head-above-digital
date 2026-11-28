"""Look up CRM accounts by name (and optionally website or city).
Usage: python3 scripts/find_accounts.py <<'JSON'
["Shine 99", {"name": "Coast Plumbing", "city": "Victoria"}, {"name": "", "website": "lonsdaleauto.ca"}]
JSON
Prints each match with what the research starts from. Short output on purpose."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crm import post  # noqa: E402


def main():
    raw = sys.stdin.read().strip()
    try:
        asked = json.loads(raw)
    except ValueError:
        asked = [line.strip() for line in raw.splitlines() if line.strip()]
    if isinstance(asked, dict):
        asked = asked.get("accounts", [])
    status, body = post("/api/knowledge-base/find", {"accounts": asked})
    if status != 200:
        print(f"LOOKUP FAILED ({status}): {body.get('error', 'unknown error')}")
        return 1
    for r in body.get("results", []):
        m = r.get("matches") or []
        if not m:
            print(f"? {r.get('asked')}: not in the CRM")
            continue
        if len(m) > 1:
            print(f"? {r.get('asked')}: {len(m)} possible accounts, ask the user which one:")
        for a in m:
            agents = ", ".join(f"{g['name']} ({g['lifecycle']}, {g['knowledgeItems']} items)" for g in a.get("agents", [])) or "no agents yet"
            flag = " [OWNED BY SOMEONE ELSE: will be refused]" if a.get("ownedByOther") else ""
            print(f"= {a['name']} | accountId={a['accountId']} | {a.get('website') or 'no website'} | {a.get('location') or 'no location'} | {a.get('industry') or 'industry unknown'} | stage {a.get('stage')} | {agents}{flag}")
            if a.get("notes"):
                print("  notes: " + a["notes"].replace("\n", " ")[:600])
    return 0


if __name__ == "__main__":
    sys.exit(main())
