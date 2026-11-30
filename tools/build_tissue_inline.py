"""衛生紙（白天臥室・床頭櫃）→ assets/tissue/tissue_inline.js
來源：assets/tissue/*.png（T 包，GPT 畫的，256×192／192×192／384×192，透明背景）
用法：python3 tools/build_tissue_inline.py   （在專案根目錄執行）"""
import base64, glob, io, json, os
from PIL import Image

imgs = {}
for p in sorted(glob.glob("assets/tissue/tissue_*.png")):
    b = io.BytesIO(); Image.open(p).convert("RGBA").save(b, "WEBP", quality=90, method=6)
    imgs[os.path.basename(p)[:-4]] = "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()
open("assets/tissue/tissue_inline.js", "w", encoding="utf-8").write(
    "// 由 assets/tissue/*.png 產生，勿手動編輯（tools/build_tissue_inline.py）\nwindow.SUNLIGHT_TISSUE_INLINE="
    + json.dumps({"images": imgs}, separators=(",", ":")) + ";\n")
print("ok", len(imgs), os.path.getsize("assets/tissue/tissue_inline.js") // 1024, "KB")
