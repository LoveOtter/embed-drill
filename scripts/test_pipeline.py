import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class TestPipeline(unittest.TestCase):
    def test_parsed_counts_and_special_cases(self):
        papers = json.loads((ROOT / "data/papers.json").read_text(encoding="utf-8"))
        topics = json.loads((ROOT / "data/topics.json").read_text(encoding="utf-8"))
        raw = json.loads((ROOT / "data/raw_parsed.json").read_text(encoding="utf-8"))
        img_map = json.loads((ROOT / "data/image-map.json").read_text(encoding="utf-8"))

        self.assertEqual(len(papers), 26)
        self.assertEqual(len(topics), 34)
        self.assertEqual(len(raw), 315)
        self.assertEqual(len(img_map), 323)

        by_id = {q["id"]: q for q in raw}
        self.assertEqual(by_id["01-01"]["type"], "survey")
        self.assertEqual(by_id["08-10"]["type"], "coding")
        self.assertEqual(by_id["13-24"]["type"], "multi")
        self.assertEqual(by_id["13-24"]["correctKeys"], ["B", "C"])
        self.assertEqual(by_id["24-11"]["correctKeys"], [])
        self.assertEqual(by_id["24-11"]["controversy"]["kind"], "no_valid_option")
        self.assertEqual(by_id["22-12"]["type"], "fill")
        self.assertEqual(by_id["22-12"]["controversy"]["kind"], "cropped")
        self.assertEqual(len(by_id["01-05"]["originalImages"]), 2)
        self.assertEqual(len(by_id["18-08"]["stemImages"]), 1)

        # Verify every mapped image actually exists on disk
        for mapped in img_map.values():
            self.assertTrue((ROOT / "public" / mapped).exists(), f"Missing {mapped}")


if __name__ == "__main__":
    unittest.main()
