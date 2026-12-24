import argparse
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
PUBLIC_DIR = ROOT / "public"

VALID_TYPES = {
    "single",
    "multi",
    "fill",
    "code_output",
    "coding",
    "circuit",
    "short_answer",
    "translation",
    "survey",
}
VALID_DOMAINS = {"c_cpp", "embedded", "hardware", "rtos_algo", "engineering"}


def has_untagged_fence(text: str) -> bool:
    if not text:
        return False
    in_fence = False
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("```"):
            if not in_fence:
                lang = s[3:].strip()
                if not lang:
                    return True
                in_fence = True
            else:
                in_fence = False
    return False


def validate(mode: str):
    errors = []
    papers = json.loads((DATA_DIR / "papers.json").read_text(encoding="utf-8"))
    topics = json.loads((DATA_DIR / "topics.json").read_text(encoding="utf-8"))
    q_file = DATA_DIR / ("raw_parsed.json" if mode == "baseline" else "questions.json")
    questions = json.loads(q_file.read_text(encoding="utf-8"))

    if len(papers) != 26:
        errors.append(f"Expected 26 papers, got {len(papers)}")
    if len(topics) != 34:
        errors.append(f"Expected 34 topics, got {len(topics)}")
    if len(questions) != 315:
        errors.append(f"Expected 315 questions, got {len(questions)}")

    paper_ids = {p["id"] for p in papers}
    topic_ids = {t["id"] for t in topics}
    seen_ids = set()
    referenced_imgs = set()

    for q in questions:
        qid = q.get("id", "?")
        if qid in seen_ids:
            errors.append(f"{qid}: duplicate id")
        seen_ids.add(qid)

        if q.get("paperId") not in paper_ids:
            errors.append(f"{qid}: invalid paperId {q.get('paperId')}")
        if q.get("topicId") not in topic_ids:
            errors.append(f"{qid}: invalid topicId {q.get('topicId')}")
        if q.get("type") not in VALID_TYPES:
            errors.append(f"{qid}: invalid type {q.get('type')}")
        if q.get("domain") not in VALID_DOMAINS:
            errors.append(f"{qid}: invalid domain {q.get('domain')}")
        if not q.get("stem", "").strip():
            errors.append(f"{qid}: empty stem")

        for img in q.get("stemImages", []) + q.get("originalImages", []):
            referenced_imgs.add(img)
            if not (PUBLIC_DIR / img).exists():
                errors.append(f"{qid}: missing image file public/{img}")

        qtype = q.get("type")
        if qtype in ("single", "multi", "survey"):
            opts = q.get("options") or []
            if len(opts) < 2:
                errors.append(f"{qid}: choice question has <2 options")
            opt_keys = {o["key"] for o in opts}
            ck = q.get("correctKeys")
            if ck is None:
                errors.append(f"{qid}: missing correctKeys")
            else:
                for k in ck:
                    if k not in opt_keys:
                        errors.append(f"{qid}: correctKey {k} not in options")
                if qtype == "single" and len(ck) == 0 and (q.get("controversy") or {}).get("kind") != "no_valid_option":
                    errors.append(f"{qid}: single choice has empty correctKeys without no_valid_option controversy")
                if qtype == "multi" and len(ck) < 2:
                    errors.append(f"{qid}: multi choice has <2 correctKeys")

        if mode == "strict":
            exp = q.get("explanation") or {}
            for field in ("conclusion", "derivation", "pitfalls", "followUp"):
                val = (exp.get(field) or "").strip()
                if len(val) < 12:
                    errors.append(f"{qid}: explanation.{field} too short ({len(val)} chars)")
                if has_untagged_fence(val):
                    errors.append(f"{qid}: untagged code fence in explanation.{field}")
            if has_untagged_fence(q.get("stem", "")):
                errors.append(f"{qid}: untagged code fence in stem")
            if qtype not in ("single", "multi", "survey"):
                kps = exp.get("keyPoints") or []
                if not (2 <= len(kps) <= 5):
                    errors.append(f"{qid}: non-choice must have 2-5 keyPoints, got {len(kps)}")
            if qtype in ("single", "multi"):
                for o in q.get("options") or []:
                    if len((o.get("analysis") or "").strip()) < 4:
                        errors.append(f"{qid}: option {o.get('key')} missing analysis")
            if (q.get("audit") or {}).get("status") not in ("verified", "fixed", "expanded"):
                errors.append(f"{qid}: invalid audit.status")
            if q.get("difficulty") not in (1, 2, 3):
                errors.append(f"{qid}: invalid difficulty")
            if q.get("controversy"):
                ckind = q["controversy"].get("kind")
                if ckind not in ("standard_diff", "exam_typo", "dual_key", "no_valid_option", "cropped"):
                    errors.append(f"{qid}: invalid controversy.kind {ckind}")

    if len(referenced_imgs) != 323:
        errors.append(f"Expected 323 referenced images, got {len(referenced_imgs)}")

    if errors:
        print(f"VALIDATION FAILED ({len(errors)} errors):")
        for e in errors[:40]:
            print("  -", e)
        if len(errors) > 40:
            print(f"  ... and {len(errors) - 40} more")
        sys.exit(1)

    print(f"VALIDATION PASSED ({mode}): 26 papers, 34 topics, 315 questions, {len(referenced_imgs)} images verified.")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["baseline", "strict"], default="strict")
    args = ap.parse_args()
    validate(args.mode)
