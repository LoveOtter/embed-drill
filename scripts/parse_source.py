import json
import pathlib
import re

SOURCE_DIR = pathlib.Path(r"D:\dev3\Y_32_code\嵌入式笔试真题详解\逐题版")
ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"

DOMAIN_BY_TOPIC = {
    "t0": "c_cpp",
    "t1": "c_cpp",
    "t2": "c_cpp",
    "t3": "c_cpp",
    "t4": "c_cpp",
    "t5": "hardware",
    "t6": "c_cpp",
    "t7": "engineering",
    "t8": "c_cpp",
    "t9": "c_cpp",
    "t10": "rtos_algo",
    "t11": "c_cpp",
    "t12": "rtos_algo",
    "t13": "embedded",
    "t14": "hardware",
    "t15": "embedded",
    "t16": "embedded",
    "t17": "c_cpp",
    "t18": "engineering",
    "t19": "engineering",
    "t20": "embedded",
    "t21": "rtos_algo",
    "t22": "rtos_algo",
    "t23": "embedded",
    "t24": "embedded",
    "t25": "hardware",
    "t26": "embedded",
    "t27": "embedded",
    "t28": "hardware",
    "t29": "embedded",
    "t30": "embedded",
    "t31": "embedded",
    "t32": "rtos_algo",
    "t33": "c_cpp",
}

PAPER_GAPS = {
    "16": "原卷未见第 19～23 题（未补造）",
    "19": "原卷未见第 7 题，且第 9 题右侧裁切",
    "21": "原卷只见第 19、20 题（1～18 题缺失）",
    "22": "原卷仅 16 张截图（缺平台第 1 题；第 12、13 题选项不全）",
    "23": "原卷未见第 11 题（未补造）",
    "24": "第 4 题 D 项右端裁切；第 11 题无 C17 合法解",
}

# Explicit overrides for special choice / controversy questions discovered during recon
SPECIAL_OVERRIDES = {
    "01-01": {"type": "survey", "correctKeys": []},
    "01-03": {"type": "survey", "correctKeys": []},
    "01-04": {"type": "survey", "correctKeys": []},
    "01-05": {
        "type": "single",
        "correctKeys": ["B"],
        "controversy": {
            "kind": "standard_diff",
            "note": "前提是变量由硬件寄存器或中断异步修改；普通高频读写变量无需 volatile，且 volatile 不保证原子性。",
        },
    },
    "08-01": {
        "type": "single",
        "correctKeys": ["A"],
        "controversy": {
            "kind": "standard_diff",
            "note": "按 C++17 求值顺序选 A；若按纯 C17 标准，A/D 均非合法左值，B/C 存在未排序副作用（UB），无法单选。",
        },
    },
    "08-02": {
        "type": "single",
        "correctKeys": ["D"],
        "controversy": {
            "kind": "exam_typo",
            "note": "原卷「函数类型」措辞不严谨，按常见考法指「返回类型」；严格 C++ 术语中完整函数类型包含参数类型列表。",
        },
    },
    "08-10": {"type": "coding"},
    "11-03": {
        "type": "single",
        "correctKeys": ["C"],
        "acceptableKeys": ["B"],
        "controversy": {
            "kind": "dual_key",
            "note": "推荐选 C（标准大写判断写法）；但就本题两个纯比较表达式的真值而言 B 亦等价，原单选题存在双解。",
        },
    },
    "13-24": {"type": "multi", "correctKeys": ["B", "C"]},
    "13-25": {"type": "multi", "correctKeys": ["A", "D"]},
    "13-26": {
        "type": "single",
        "correctKeys": ["C"],
        "acceptableKeys": ["B", "D"],
        "controversy": {
            "kind": "dual_key",
            "note": "传递消息数据首选 C（消息队列）；若仅需线程间同步或事件通知，B（信号量）与 D（事件标志组）同样适用。",
        },
    },
    "22-04": {
        "type": "single",
        "correctKeys": ["C"],
        "controversy": {
            "kind": "standard_diff",
            "note": "依赖 32 位小端字节序、8 位字节与 ASCII 编码；大端平台高字节为 0x00，输出不可移植。",
        },
    },
    "22-08": {
        "type": "single",
        "correctKeys": ["B"],
        "acceptableKeys": ["C"],
        "controversy": {
            "kind": "dual_key",
            "note": "原题表述有歧义：若问引用元素值选 B，若问元素地址则对应地址表达式，已按最常见考意标注。",
        },
    },
    "22-09": {
        "type": "single",
        "correctKeys": ["A"],
        "controversy": {
            "kind": "exam_typo",
            "note": "原卷代码使用旧式 main 且省略头文件、格式串折行，按排版问题还原后选 A。",
        },
    },
    "22-12": {
        "type": "fill",
        "controversy": {
            "kind": "cropped",
            "note": "原截图选项区被遮挡仅见 A 项，且原卷循环增量 i++ 方向有误，应改为 i-- 并填 a[i+1]=a[i]。",
        },
    },
    "22-13": {
        "type": "fill",
        "controversy": {
            "kind": "cropped",
            "note": "原截图选项区被遮挡，按完整代码逻辑作填空分析。",
        },
    },
    "22-16": {
        "type": "single",
        "correctKeys": ["D"],
        "controversy": {
            "kind": "cropped",
            "note": "原截图 while 条件缺右括号且哨兵字符显示不全，按常规求字符串长度意图选 D。",
        },
    },
    "23-04": {
        "type": "single",
        "correctKeys": ["B"],
        "acceptableKeys": ["C"],
        "controversy": {
            "kind": "dual_key",
            "note": "常见半双工 RS-485 为 2 根差分线（选 B），全双工 RS-422/四线制 RS-485 为 4 根（选 C）。",
        },
    },
    "24-04": {
        "type": "single",
        "correctKeys": ["C"],
        "controversy": {
            "kind": "cropped",
            "note": "原卷 D 项右端被裁切，但可见前缀已违背宏参数规则；通用写法还应在最外层再套一对括号。",
        },
    },
    "24-10": {
        "type": "single",
        "correctKeys": ["C"],
        "controversy": {
            "kind": "standard_diff",
            "note": "常规机试按连续内存布局选 C；严格 C17 指针语义建议写 int *ptr = a + 5。",
        },
    },
    "24-11": {
        "type": "single",
        "correctKeys": [],
        "controversy": {
            "kind": "no_valid_option",
            "note": "宏展开后同一表达式内对 a 进行多次未排序修改，在 C17 中属于未定义行为（UB），无标准合法选项。",
        },
    },
    "24-13": {
        "type": "single",
        "correctKeys": ["D"],
        "controversy": {
            "kind": "exam_typo",
            "note": "原图缺失联合体分号与外层括号，且未声明平台对齐规则；按默认 4 字节对齐修复语法后选 D。",
        },
    },
    "25-07": {
        "type": "single",
        "correctKeys": ["D"],
        "controversy": {
            "kind": "standard_diff",
            "note": "按 ASCII 编码且未引入 <iso646.h> 的 C17 环境选 D。",
        },
    },
    "25-14": {
        "type": "single",
        "correctKeys": ["B"],
        "controversy": {
            "kind": "standard_diff",
            "note": "按数值字节地址、元素序号从 1 起算且 sizeof(short)==2 选 B；若按 C 指针算术 P+n 会自动乘以 sizeof(short)。",
        },
    },
}


def load_image_map():
    return json.loads((DATA_DIR / "image-map.json").read_text(encoding="utf-8"))


def parse_topics():
    txt = (SOURCE_DIR / "知识点索引.md").read_text(encoding="utf-8")
    topics = []
    for m in re.finditer(r"^\|\s*\[([^\]]+)\]\(#(t\d+)\)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|", txt, re.M):
        name, tid, qcount, pcount = m.group(1), m.group(2), int(m.group(3)), int(m.group(4))
        topics.append(
            {
                "id": tid,
                "name": name,
                "domain": DOMAIN_BY_TOPIC[tid],
                "questionCount": qcount,
                "paperCount": pcount,
            }
        )
    return topics


def parse_papers_table():
    txt = (SOURCE_DIR / "目录.md").read_text(encoding="utf-8")
    meta = {}
    for m in re.finditer(r"^\|\s*\[([^\]]+)\]\(分卷/(\d+)\.md\)\s*\|\s*(\d+)\s*\|\s*([^|]+)\|", txt, re.M):
        full_title, pid, qcount, key_topics = m.group(1).strip(), m.group(2), int(m.group(3)), m.group(4).strip()
        short_title = re.sub(r"^第\s*\d+\s*套\s*", "", full_title).strip()
        meta[pid] = {
            "id": pid,
            "code": f"P{pid}",
            "fullTitle": full_title,
            "title": short_title,
            "questionCount": qcount,
            "mainTopics": [t.strip() for t in key_topics.split("、") if t.strip()],
            "gapNote": PAPER_GAPS.get(pid),
        }
    return meta


def infer_non_choice_type(qid, section_label, topic_id, stem, answer_block):
    sec = section_label or ""
    if topic_id == "t19" or "英译汉" in sec or "翻译" in stem:
        return "translation"
    if "填空" in sec:
        return "fill"
    if "编程" in sec:
        return "coding"
    if topic_id in ("t5", "t14", "t27", "t28") or re.search(r"求\s*V\d|等效电阻|等效电容|分压|滤波|截止频率|占空比|磁珠|三极管|MOS", stem):
        return "circuit"
    if re.search(r"写(?:函数|程序|代码|一个|出.*函数|宏|语句)|实现|编程|排序函数|编写", stem) and (
        "```" in answer_block or re.search(r"函数|程序|代码|排序|链表|反转|回文|约瑟夫|冒泡|插入排序", stem)
    ):
        return "coding"
    if re.search(r"输出|打印|结果|值[是为？?]|sizeof|0x|十六进制", stem) and (
        "`" in stem or "```" in stem or re.search(r"int |char |printf|union |struct |#define", stem)
    ):
        return "code_output"
    if "```" in answer_block and len(re.findall(r"\n", answer_block)) >= 4:
        return "coding"
    return "short_answer"


def extract_single_key(answer_text):
    m = re.search(r"(?:^|选\s*|答案[：:\s]*)([A-H])(?=[。，、,\s（(\.]|$)", answer_text)
    if m:
        return [m.group(1)]
    m2 = re.search(r"\b([A-H])\b", answer_text)
    return [m2.group(1)] if m2 else []


def extract_code_block(text):
    m = re.search(r"```(\w*)\n(.*?)```", text, re.S)
    if m:
        return m.group(2).strip()
    return None


def parse_all():
    img_map = load_image_map()
    topics = parse_topics()
    topic_by_id = {t["id"]: t for t in topics}
    papers_meta = parse_papers_table()
    papers_list = []
    questions = []

    for md_path in sorted((SOURCE_DIR / "分卷").glob("*.md")):
        pid = md_path.stem
        txt = md_path.read_text(encoding="utf-8")
        note_m = re.search(r"^> (.+)$", txt, re.M)
        pmeta = papers_meta[pid]
        pmeta["note"] = note_m.group(1).strip() if note_m else ""
        papers_list.append(pmeta)

        blocks = re.split(r'\n(?=<a id="q)', txt)[1:]
        for idx, blk in enumerate(blocks, 1):
            hm = re.search(r"^###\s+(\S+)\s+(.+)$", blk, re.M)
            qid = hm.group(1).strip()
            rest = hm.group(2).strip()
            parts = [p.strip() for p in rest.split("·") if p.strip()]
            title = parts[0]
            section_label = " · ".join(parts[1:]) if len(parts) > 1 else None

            # Topic & links
            tm = re.search(r"\*\*知识点\*\*\s*\[([^\]]+)\]\(\.\./知识点索引\.md#(t\d+)\)(?:[^\n]*)", blk)
            topic_name = tm.group(1).strip()
            topic_id = tm.group(2).strip()
            refs = []
            if tm:
                for lm in re.finditer(r"\[([^\]]+)\]\((https?://[^)]+)\)", tm.group(0)):
                    refs.append({"label": lm.group(1), "url": lm.group(2)})

            # Split details (original images) vs stem/body
            details_imgs = []
            for dm in re.finditer(r"<details>.*?</details>", blk, re.S):
                for im in re.finditer(r"!\[[^\]]*\]\(\.\./题图/([^)]+)\)", dm.group(0)):
                    details_imgs.append(img_map[im.group(1)])

            clean_blk = re.sub(r"<details>.*?</details>", "", blk, flags=re.S)

            # Extract stem block up to **参考答案
            stem_m = re.search(r"\*\*题目\*\*\s*(.*?)(?=\n\*\*参考答案)", clean_blk, re.S)
            stem_raw = stem_m.group(1).strip() if stem_m else ""

            stem_imgs = []
            for im in re.finditer(r"!\[[^\]]*\]\(\.\./题图/([^)]+)\)", stem_raw):
                stem_imgs.append(img_map[im.group(1)])
            stem_no_img = re.sub(r"\n?!\[[^\]]*\]\(\.\./题图/[^)]+\)\n?", "\n", stem_raw).strip()

            # Check options in stem
            opt_matches = list(re.finditer(r"^- \*\*([A-H])\.\*\*\s*(.+)$", stem_no_img, re.M))
            override = SPECIAL_OVERRIDES.get(qid, {})

            # Answer section
            ans_section_m = re.search(r"(\*\*参考答案.*?)(?=\n\*\*知识点)", clean_blk, re.S)
            ans_section = ans_section_m.group(1).strip() if ans_section_m else ""

            # Parse raw components of explanation
            raw_ans_line = ""
            raw_process = ""
            raw_derive = ""
            opt_analyses = {}

            m_ans = re.search(r"\*\*参考答案(?:与解析)?\*\*\s*(.*?)(?=\n\*\*(?:解题过程|逐项解析|推导与应用)|$)", ans_section, re.S)
            if m_ans:
                raw_ans_line = m_ans.group(1).strip()
            m_proc = re.search(r"\*\*解题过程\*\*\s*(.*?)(?=\n\*\*(?:逐项解析|推导与应用)|$)", ans_section, re.S)
            if m_proc:
                raw_process = m_proc.group(1).strip()
            m_der = re.search(r"\*\*推导与应用\*\*\s*(.*?)$", ans_section, re.S)
            if m_der:
                raw_derive = m_der.group(1).strip()
            m_opts_a = re.search(r"\*\*逐项解析\*\*\s*(.*?)(?=\n```|\n\*\*|$)", ans_section, re.S)
            if m_opts_a:
                for oa in re.finditer(r"^- \*\*([A-H])(?:（[^）]*）)?\*\*\s*(.+)$", m_opts_a.group(1), re.M):
                    opt_analyses[oa.group(1)] = oa.group(2).strip()

            # Determine question type & options
            is_choice = len(opt_matches) >= 2 and override.get("type") not in ("coding", "fill", "short_answer", "code_output")
            if override.get("type") in ("single", "multi", "survey"):
                qtype = override["type"]
                is_choice = True
            elif is_choice:
                qtype = "single"
            else:
                qtype = override.get("type") or infer_non_choice_type(qid, section_label, topic_id, stem_no_img, ans_section)

            options = None
            correct_keys = None
            acceptable_keys = override.get("acceptableKeys")

            if is_choice:
                # Strip option lines from stem
                stem_text = re.sub(r"\n?(?:- \*\*[A-H]\.\*\*.*\n?)+$", "", stem_no_img).strip()
                if "correctKeys" in override:
                    correct_keys = override["correctKeys"]
                else:
                    correct_keys = extract_single_key(raw_ans_line)
                options = []
                for om in opt_matches:
                    k, text = om.group(1), om.group(2).strip()
                    if qtype == "survey":
                        verdict = "survey"
                    elif k in (correct_keys or []):
                        verdict = "correct"
                    elif acceptable_keys and k in acceptable_keys:
                        verdict = "acceptable"
                    else:
                        verdict = "wrong"
                    options.append(
                        {
                            "key": k,
                            "text": text,
                            "analysis": opt_analyses.get(k, ""),
                            "verdict": verdict,
                        }
                    )
            else:
                stem_text = stem_no_img

            # Merge all original images (if stem has direct diagram, keep it in stemImages; originalImages holds exam photos)
            orig_imgs = details_imgs if details_imgs else list(stem_imgs)

            ref_code = extract_code_block(ans_section)

            # Build raw question record
            q_rec = {
                "id": qid,
                "paperId": pid,
                "indexInPaper": idx,
                "title": title,
                "sectionLabel": section_label,
                "type": qtype,
                "difficulty": 2,
                "domain": topic_by_id[topic_id]["domain"],
                "topicId": topic_id,
                "topicName": topic_name,
                "subTags": [title],
                "stem": stem_text,
                "stemImages": stem_imgs,
                "originalImages": orig_imgs,
                "shortAnswer": raw_ans_line.split("\n")[0][:120],
                "rawAnswerSection": ans_section,
                "explanation": {
                    "conclusion": raw_ans_line,
                    "derivation": "\n\n".join(x for x in [raw_process, raw_derive] if x),
                    "pitfalls": "",
                    "followUp": "",
                    "keyPoints": [],
                },
                "relatedIds": [],
                "audit": {"status": "pending"},
            }
            if options is not None:
                q_rec["options"] = options
                q_rec["correctKeys"] = correct_keys
            if acceptable_keys:
                q_rec["acceptableKeys"] = acceptable_keys
            if ref_code:
                q_rec["explanation"]["referenceCode"] = ref_code
            if "controversy" in override:
                q_rec["controversy"] = override["controversy"]
            if refs:
                q_rec["references"] = refs

            questions.append(q_rec)

    # Compute cross-paper relatedIds for shared topic + overlapping keywords
    by_topic = {}
    for q in questions:
        by_topic.setdefault(q["topicId"], []).append(q)
    for tid, group in by_topic.items():
        for q in group:
            rel = []
            for other in group:
                if other["id"] == q["id"] or other["paperId"] == q["paperId"]:
                    continue
                # score title/stem overlap
                if (
                    q["title"] in other["title"]
                    or other["title"] in q["title"]
                    or any(
                        kw in q["title"] and kw in other["title"]
                        for kw in ["static", "volatile", "宏", "头文件", "死循环", "自增", "队列", "栈", "排序", "冒泡", "联合体", "结构体", "声明", "指针", "回文", "看门狗", "滤波", "位掩码", "判零"]
                    )
                ):
                    rel.append(other["id"])
            if not rel:
                rel = [o["id"] for o in group if o["id"] != q["id"]][:3]
            q["relatedIds"] = rel[:4]

    # Attach question type counts per paper
    for p in papers_list:
        pqs = [q for q in questions if q["paperId"] == p["id"]]
        type_counts = {}
        for q in pqs:
            type_counts[q["type"]] = type_counts.get(q["type"], 0) + 1
        p["typeCounts"] = type_counts

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    (DATA_DIR / "papers.json").write_text(json.dumps(papers_list, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA_DIR / "topics.json").write_text(json.dumps(topics, ensure_ascii=False, indent=2), encoding="utf-8")
    (DATA_DIR / "raw_parsed.json").write_text(json.dumps(questions, ensure_ascii=False, indent=2), encoding="utf-8")

    # Summary print
    tc = {}
    for q in questions:
        tc[q["type"]] = tc.get(q["type"], 0) + 1
    print(f"Parsed {len(papers_list)} papers, {len(topics)} topics, {len(questions)} questions.")
    print("Type distribution:", tc)


if __name__ == "__main__":
    parse_all()
