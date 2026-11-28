"""Send one account's knowledge base to the Head Above CRM.
Usage: python3 scripts/send_kb.py kb-<slug>.json
The file is { accountId, agentName?, notes, profile } (check it first with check_profile.py).
On success it's renamed to kb-<slug>.sent.json. Output is short on purpose."""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from crm import post  # noqa: E402

MODES = {
    "refresh_demo": "demo agent refreshed",
    "new_demo": "new demo agent built",
    "draft_live": "drafts added to the live agent, waiting for review",
}


def main(path):
    with open(path, encoding="utf-8") as f:
        payload = json.load(f)
    status, body = post("/api/knowledge-base", payload)
    if status != 200:
        print(f"SEND FAILED ({status}): {body.get('error', 'unknown error')}")
        return 1
    sent = path[:-5] + ".sent.json" if path.endswith(".json") else path + ".sent"
    os.replace(path, sent)
    name = (payload.get("profile") or {}).get("business", {}).get("name", "account")
    print(f"SAVED {name}: {MODES.get(body.get('mode'), body.get('mode'))}, {body.get('entries', 0)} entries ({body.get('assumed', 0)} assumed).")
    print("Agent:", body.get("receptionist"))
    print("Research:", body.get("research"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]) if len(sys.argv) > 1 else print(__doc__) or 2)
