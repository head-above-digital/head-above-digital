"""Check one account's knowledge-base file against the CRM's format, then save it.
Usage: python3 scripts/check_profile.py kb-<slug>.json <<'JSON'
{ "accountId": "...", "agentName": "Ava", "notes": "...", "profile": { ... } }
JSON
Prints OK, or FIX lines saying exactly what to correct. Mirrors DemoProfileSchema in the CRM
(src/lib/demo-research-rules.ts), so a file that passes here is accepted there."""
import json
import re
import sys

CATS = {"HOURS", "LOCATION", "SERVICE", "POLICY", "FAQ", "OTHER"}
PRICE_SRC = {"own_website", "elsewhere", "none"}
BIZ = ["name", "description", "trade", "phone", "email", "address", "yearsInBusiness", "licensing", "website", "logoUrl", "brandColor", "ownerName"]
NULLABLE_TOP = ["serviceArea", "hours", "holidayHours", "afterHours", "booking", "bookingUrl", "tone"]
PRICE_WORDS = re.compile(r"\$\s?\d|\d+\s?(dollars|bucks)", re.I)


def check(d):
    fix = []
    if not isinstance(d, dict):
        return ["the file must be a JSON object"]
    if not isinstance(d.get("accountId"), str) or not d["accountId"].strip():
        fix.append("accountId is missing (from find_accounts.py)")
    p = d.get("profile")
    if not isinstance(p, dict):
        return fix + ["profile is missing"]

    def text(v, path, nullable=True):
        if v is None and nullable:
            return
        if not isinstance(v, str):
            fix.append(f"{path} must be {'text or null' if nullable else 'text'}")

    def arr(v, path):
        if not isinstance(v, list):
            fix.append(f"{path} must be a list ([] if none)")
            return []
        return v

    if p.get("match") not in ("confirmed", "not_confirmed"):
        fix.append('profile.match must be "confirmed" or "not_confirmed"')
    b = p.get("business")
    if not isinstance(b, dict):
        fix.append("profile.business is missing")
    else:
        for k in BIZ:
            if k not in b:
                fix.append(f"profile.business.{k} is missing (use null if unknown)")
            else:
                text(b[k], f"profile.business.{k}", nullable=k not in ("name", "description"))
        if isinstance(b.get("brandColor"), str) and not re.fullmatch(r"#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})", b["brandColor"].strip()):
            fix.append("profile.business.brandColor must be a hex code like #1F3B2D, or null")
    for k in NULLABLE_TOP:
        if k not in p:
            fix.append(f"profile.{k} is missing (use null if unknown)")
        else:
            text(p[k], f"profile.{k}")
    for i, s in enumerate(arr(p.get("services"), "profile.services")):
        for k in ("name", "description"):
            text((s or {}).get(k), f"profile.services[{i}].{k}", nullable=False)
        text((s or {}).get("price"), f"profile.services[{i}].price")
        if (s or {}).get("priceSource") not in PRICE_SRC:
            fix.append(f"profile.services[{i}].priceSource must be own_website, elsewhere or none")
    for i, x in enumerate(arr(p.get("policies"), "profile.policies")):
        for k in ("topic", "detail"):
            text((x or {}).get(k), f"profile.policies[{i}].{k}", nullable=False)
    for i, x in enumerate(arr(p.get("staff"), "profile.staff")):
        for k in ("name", "role"):
            text((x or {}).get(k), f"profile.staff[{i}].{k}", nullable=False)
    for i, x in enumerate(arr(p.get("faqs"), "profile.faqs")):
        for k in ("question", "answer"):
            text((x or {}).get(k), f"profile.faqs[{i}].{k}", nullable=False)
    for i, x in enumerate(arr(p.get("differentiators"), "profile.differentiators")):
        text(x, f"profile.differentiators[{i}]", nullable=False)
    r = p.get("reviews")
    if not isinstance(r, dict):
        fix.append("profile.reviews is missing: { rating, praise: [], complaints: [], callerQuestions: [] }")
    else:
        text(r.get("rating"), "profile.reviews.rating")
        for k in ("praise", "complaints", "callerQuestions"):
            for i, x in enumerate(arr(r.get(k), f"profile.reviews.{k}")):
                text(x, f"profile.reviews.{k}[{i}]", nullable=False)
    for i, x in enumerate(arr(p.get("competitors"), "profile.competitors")):
        for k in ("name", "notes"):
            text((x or {}).get(k), f"profile.competitors[{i}].{k}", nullable=False)
    for i, x in enumerate(arr(p.get("assumed"), "profile.assumed")):
        x = x or {}
        if x.get("category") not in CATS:
            fix.append(f"profile.assumed[{i}].category must be one of {sorted(CATS)}")
        for k in ("title", "content"):
            text(x.get(k), f"profile.assumed[{i}].{k}", nullable=False)
        if isinstance(x.get("content"), str) and PRICE_WORDS.search(x["content"]):
            fix.append(f"profile.assumed[{i}].content must not include a price")
    qs = arr(p.get("ownerQuestions"), "profile.ownerQuestions")
    if len(qs) > 8:
        fix.append("profile.ownerQuestions: at most 8")
    for i, x in enumerate(qs):
        text(x, f"profile.ownerQuestions[{i}]", nullable=False)
    if "notes" in d and not isinstance(d["notes"], str):
        fix.append("notes must be text")
    elif len(d.get("notes") or "") > 60000:
        fix.append("notes: keep under 60,000 characters")
    return fix


def main(path):
    try:
        d = json.loads(sys.stdin.read())
    except ValueError as e:
        print(f"FIX: not valid JSON ({e})")
        return 1
    fix = check(d)
    if fix:
        for f in fix[:12]:
            print("FIX:", f)
        return 1
    with open(path, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    p = d["profile"]
    print(f"OK {p['business']['name']}: {len(p['services'])} services, {len(p['faqs'])} FAQs, {len(p['assumed'])} assumed, match {p['match']}. Saved {path}.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]) if len(sys.argv) > 1 else print(__doc__) or 2)
