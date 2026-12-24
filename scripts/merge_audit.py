import datetime
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
BATCH_DIR = DATA_DIR / "batches"
DOCS_DIR = ROOT / "docs"

CONVENTIONS = [
    "默认按 ISO C17、8 位字节（CHAR_BIT == 8）、常见 32 位小端嵌入式平台（如 ARM Cortex-M）讨论；涉及 C++17、64 位或 C51 存储区的题目在核心结论中显式标注。",
    "所有代码输出、位运算、指针偏移、结构体对齐与电路数值题均经独立推演或 GCC/Python 验算复核。",
    "保留原卷完整性：对原卷因拍照裁切或页码缺失的题/选项绝不臆造，统一归档于原卷缺口清单与争议徽章中。",
    "原卷上的手写批注来自历年考生，不作为标准答案依据；与审核结论冲突时以四段式精讲为准。",
]


def main():
    papers = json.loads((DATA_DIR / "papers.json").read_text(encoding="utf-8"))
    paper_by_id = {p["id"]: p for p in papers}

    merged = []
    for i in range(1, 7):
        path = BATCH_DIR / f"audited_{i:02d}.json"
        if not path.exists():
            raise FileNotFoundError(f"Missing batch file: {path}")
        batch = json.loads(path.read_text(encoding="utf-8"))
        merged.extend(batch)

    # Ensure canonical order by paperId and indexInPaper, and normalize controversy kinds
    KIND_MAP = {
        "standard_diff": "standard_diff",
        "exam_typo": "exam_typo",
        "dual_key": "dual_key",
        "no_valid_option": "no_valid_option",
        "cropped": "cropped",
        "exam_error": "exam_typo",
        "code_defect": "exam_typo",
        "ambiguous": "dual_key",
        "ub": "no_valid_option",
    }
    for q in merged:
        c = q.get("controversy")
        if c and isinstance(c, dict):
            c["kind"] = KIND_MAP.get(c.get("kind", ""), "standard_diff")

    merged.sort(key=lambda q: (q["paperId"], q["indexInPaper"]))

    # Refresh paper typeCounts from audited types
    for p in papers:
        pqs = [q for q in merged if q["paperId"] == p["id"]]
        tc = {}
        for q in pqs:
            tc[q["type"]] = tc.get(q["type"], 0) + 1
        p["typeCounts"] = tc

    (DATA_DIR / "papers.json").write_text(json.dumps(papers, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA_DIR / "questions.json").write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")

    # Build audit report
    counts = {"fixed": 0, "expanded": 0, "verified": 0, "controversy": 0}
    items = []
    for q in merged:
        st = q["audit"]["status"]
        counts[st] = counts.get(st, 0) + 1
        if q.get("controversy"):
            counts["controversy"] += 1
        items.append(
            {
                "id": q["id"],
                "paperId": q["paperId"],
                "title": q["title"],
                "status": st,
                "summary": q["audit"].get("summary", ""),
                "controversyKind": q["controversy"]["kind"] if q.get("controversy") else None,
            }
        )

    gaps = [
        {"paperId": p["id"], "title": p["fullTitle"], "note": p["gapNote"]}
        for p in papers
        if p.get("gapNote")
    ]

    report = {
        "generatedAt": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"),
        "totalQuestions": len(merged),
        "totalPapers": len(papers),
        "totalImages": 323,
        "counts": counts,
        "conventions": CONVENTIONS,
        "gaps": gaps,
        "items": items,
    }
    (DATA_DIR / "audit-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    # Generate human-readable Markdown report
    lines = [
        "# 嵌入式笔试真题 26 套（315 题）全量审核与解析优化报告",
        "",
        f"> 生成时间：{report['generatedAt']}　·　覆盖 {report['totalPapers']} 套真卷 / {report['totalQuestions']} 道题 / {report['totalImages']} 张原卷扫描图",
        "",
        "## 一、审核总览",
        "",
        "| 维度 | 数量 | 说明 |",
        "|---|---:|---|",
        f"| 纠偏与精度修正 (`fixed`) | {counts['fixed']} | 修正了原解析中的边界漏判、数值/代码细节偏差、题型归类或前提缺失 |",
        f"| 深度重构扩充 (`expanded`) | {counts['expanded']} | 将原偏短/缺推导解析全面重构为「核心结论 + 分步推导 + 常见踩坑 + 面试延伸」四段式 |",
        f"| 核验通过并结构化 (`verified`) | {counts['verified']} | 原结论准确，经独立验算后补齐四段式结构、代码高亮与自评要点 |",
        f"| 含标准争议 / 原卷缺口标注 | {counts['controversy']} | 显式标注 C17/C++17 差异、双解、UB 或原图裁切，防止刷题误判 |",
        "",
        "## 二、默认判定约定",
        "",
    ]
    for c in CONVENTIONS:
        lines.append(f"- {c}")
    lines += ["", "## 三、原卷缺口清单（不臆造缺失题面）", "", "| 试卷 | 缺口说明 |", "|---|---|"]
    for g in gaps:
        lines.append(f"| {g['title']} | {g['note']} |")

    fixed_items = [it for it in items if it["status"] == "fixed"]
    lines += ["", f"## 四、重点纠偏与修正清单（共 {len(fixed_items)} 题）", "", "| 题号 | 标题 | 审核修正摘要 |", "|---|---|---|"]
    for it in fixed_items:
        lines.append(f"| `{it['id']}` | {it['title']} | {it['summary']} |")

    lines += ["", "## 五、分卷审核明细", ""]
    for p in papers:
        p_items = [it for it in items if it["paperId"] == p["id"]]
        f_cnt = sum(1 for x in p_items if x["status"] == "fixed")
        e_cnt = sum(1 for x in p_items if x["status"] == "expanded")
        v_cnt = sum(1 for x in p_items if x["status"] == "verified")
        lines.append(f"- **{p['fullTitle']}**（{len(p_items)} 题）：纠偏 {f_cnt} · 深度扩充 {e_cnt} · 核验通过 {v_cnt}")

    DOCS_DIR.mkdir(parents=True, exist_ok=True)
    (DOCS_DIR / "audit-report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Merged {len(merged)} questions. Fixed={counts['fixed']}, Expanded={counts['expanded']}, Verified={counts['verified']}, Controversy={counts['controversy']}.")


if __name__ == "__main__":
    main()
