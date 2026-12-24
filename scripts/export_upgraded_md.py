import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
OUT_MD = ROOT / "docs" / "嵌入式笔试真题26套-审核优化精讲版.md"


def main():
    papers = json.loads((DATA_DIR / "papers.json").read_text(encoding="utf-8"))
    questions = json.loads((DATA_DIR / "questions.json").read_text(encoding="utf-8"))
    by_paper = {}
    for q in questions:
        by_paper.setdefault(q["paperId"], []).append(q)

    lines = [
        "# 嵌入式笔试真题 26 套 · 审核优化精讲版（315 题）",
        "",
        "> 本文档由 EmbedDrill 审核后规范题库自动导出，全量 315 题均升级为四段式精讲结构。",
        "",
    ]

    for p in papers:
        lines.append(f"## {p['fullTitle']}（{p['questionCount']} 题）")
        if p.get("gapNote"):
            lines.append(f"\n> 原卷缺口：{p['gapNote']}")
        lines.append("")
        for q in by_paper.get(p["id"], []):
            lines.append(f"### {q['id']} {q['title']}（{q['topicName']}）")
            lines.append("")
            lines.append(q["stem"])
            if q.get("options"):
                lines.append("")
                for o in q["options"]:
                    lines.append(f"- **{o['key']}.** {o['text']}")
            exp = q["explanation"]
            lines += [
                "",
                f"**核心结论**：{exp['conclusion']}",
                "",
                f"**分步推导**：\n\n{exp['derivation']}",
                "",
                f"**常见踩坑**：{exp['pitfalls']}",
                "",
                f"**面试延伸**：{exp['followUp']}",
                "",
                "---",
                "",
            ]

    OUT_MD.write_text("\n".join(lines), encoding="utf-8")
    print(f"Exported upgraded Markdown to {OUT_MD} ({OUT_MD.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
