import json
import pathlib
import shutil
from PIL import Image

SOURCE_IMG_DIR = pathlib.Path(r"D:\dev3\Y_32_code\嵌入式笔试真题详解\逐题版\题图")
ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "exam-images"
MAP_FILE = ROOT / "data" / "image-map.json"


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    MAP_FILE.parent.mkdir(parents=True, exist_ok=True)

    image_map = {}
    orig_total = 0
    out_total = 0
    webp_count = 0
    jpg_fallback = 0

    for src in sorted(SOURCE_IMG_DIR.iterdir()):
        if not src.is_file():
            continue
        orig_size = src.stat().st_size
        orig_total += orig_size

        stem = src.stem
        webp_path = OUT_DIR / f"{stem}.webp"
        with Image.open(src) as im:
            im = im.convert("RGB")
            im.save(webp_path, format="WEBP", quality=82, method=4)

        webp_size = webp_path.stat().st_size
        if webp_size < orig_size:
            image_map[src.name] = f"exam-images/{stem}.webp"
            out_total += webp_size
            webp_count += 1
        else:
            webp_path.unlink(missing_ok=True)
            dst_jpg = OUT_DIR / src.name
            shutil.copy2(src, dst_jpg)
            image_map[src.name] = f"exam-images/{src.name}"
            out_total += orig_size
            jpg_fallback += 1

    MAP_FILE.write_text(json.dumps(image_map, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        f"Optimized {len(image_map)} images: {webp_count} WebP, {jpg_fallback} JPG fallback. "
        f"{orig_total / 1024 / 1024:.2f} MB -> {out_total / 1024 / 1024:.2f} MB "
        f"({(1 - out_total / orig_total) * 100:.1f}% saved)"
    )


if __name__ == "__main__":
    main()
