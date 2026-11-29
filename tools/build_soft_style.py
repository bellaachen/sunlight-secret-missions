"""把臥室關卡的圖調成新的柔和畫風（只改顏色，位置一個像素都不動）
- 色彩轉換：assets/soft/grade_night.json（用舊／新選關地圖夜晚版擬合）
- 兩盞檯燈附近保留原本的暖光（LAMPS，房間大圖座標）
- 原圖不動；輸出到 assets/soft/，再產生 assets/soft/soft_inline.js
  （載入在原本的 *_inline.js 之後，只覆蓋要換的圖；目前只有 dev.html 載入）
用法：python3 tools/build_soft_style.py   （在專案根目錄執行）"""
import base64, io, json, os
import numpy as np
from PIL import Image

OUT = "assets/soft/"
W = np.array(json.load(open(OUT + "grade_night.json"))["W"], dtype=np.float32)
LAMPS = [(590, 305, 135), (1575, 420, 145)]   # x, y, 半徑：書桌貓咪檯燈、床頭櫃檯燈
ROOM_W, ROOM_H = 1672, 941

yy, xx = np.mgrid[0:ROOM_H, 0:ROOM_W].astype(np.float32)
LAMP_MASK = np.zeros((ROOM_H, ROOM_W), np.float32)
for lx, ly, r in LAMPS:
    d = np.sqrt((xx - lx) ** 2 + (yy - ly) ** 2) / r
    t = np.clip(1 - d, 0, 1)
    LAMP_MASK = np.maximum(LAMP_MASK, t * t * (3 - 2 * t))   # smoothstep，中心 1、邊緣 0


def grade_rgb(rgb):
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    f = np.stack([np.ones_like(r), r, g, b, r * r, g * g, b * b, r * g, r * b, g * b, r ** 3, g ** 3, b ** 3], -1)
    return np.clip(f @ W, 0, 1)


def mask_for(w, h, ox, oy):
    """房間座標 (ox, oy) 起、w×h 這塊的檯燈遮罩；超出房間的地方是 0"""
    m = np.zeros((h, w), np.float32)
    x0, y0, x1, y1 = max(ox, 0), max(oy, 0), min(ox + w, ROOM_W), min(oy + h, ROOM_H)
    if x1 > x0 and y1 > y0:
        m[y0 - oy:y1 - oy, x0 - ox:x1 - ox] = LAMP_MASK[y0:y1, x0:x1]
    return m


def process(src, dst, place=None, sheet=None):
    """place=(ox, oy)：這張圖在房間裡的位置（要保留檯燈暖光）
    sheet=(fw, fh, cols, ox, oy)：spritesheet，每格都放在房間 (ox, oy)"""
    im = Image.open(src).convert("RGBA")
    a = np.asarray(im, dtype=np.float32) / 255
    rgb, alpha = a[..., :3], a[..., 3:]
    out = grade_rgb(rgb)
    h, w = rgb.shape[:2]
    m = None
    if place:
        m = mask_for(w, h, *place)
    elif sheet:
        fw, fh, cols, ox, oy = sheet
        cell = mask_for(fw, fh, ox, oy)
        m = np.zeros((h, w), np.float32)
        for y in range(0, h - fh + 1, fh):
            for x in range(0, cols * fw, fw):
                m[y:y + fh, x:x + fw] = cell
    if m is not None:
        out = out * (1 - m[..., None]) + rgb * m[..., None]
    res = np.concatenate([out, alpha], -1)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    Image.fromarray((res * 255 + .5).astype(np.uint8), "RGBA").save(dst, quality=88, method=6)
    return dst


def b64(path):
    return "data:image/webp;base64," + base64.b64encode(open(path, "rb").read()).decode()


B, I = "assets/bedroom/", "assets/interact/"
ov = json.load(open(B + "overlays.json"))
osc = json.load(open(B + "owner_scene.json"))
icfg = json.load(open(I + "interact_config.json"))

bed, inter = {}, {}
bed["bedroom_full"] = process(B + "bedroom_full.webp", OUT + "bedroom/bedroom_full.webp", place=(0, 0))
for n, p in ov.items():
    bed["overlay_" + n] = process(B + f"overlay_{n}.webp", OUT + f"bedroom/overlay_{n}.webp", place=(p["x"], p["y"]))
for k in ("sleeping", "restless", "awake"):
    bed["owner_scene_" + k] = process(B + f"owner_scene_{k}.webp", OUT + f"bedroom/owner_scene_{k}.webp",
                                      sheet=(osc["frameWidth"], osc["frameHeight"], osc["columns"], osc["x"], osc["y"]))
bed["cup"] = process("assets/cup/cup.webp", OUT + "cup/cup.webp")
bed["water_spill"] = process("assets/cup/water_spill.webp", OUT + "cup/water_spill.webp")
d = icfg["desk"]
for k in ("desk_o_s", "desk_o_t", "desk_o_f", "desk_c_s", "desk_c_t", "desk_c_f"):
    inter[k] = process(I + k + ".webp", OUT + f"interact/{k}.webp", place=(d["x"], d["y"]))
r = icfg["rug"]
inter["rug_no_toys"] = process(I + "rug_no_toys.webp", OUT + "interact/rug_no_toys.webp", place=(r["x"], r["y"]))
for k in ("toy_fish", "toy_yarn", "toy_feather"):
    inter[k] = process(I + k + ".webp", OUT + f"interact/{k}.webp")

js = ("// 由 tools/build_soft_style.py 產生，勿手動編輯\n"
      "// 柔和畫風：覆蓋 SUNLIGHT_BEDROOM_INLINE／SUNLIGHT_INTERACT_INLINE 裡的圖（要放在它們後面載入）\n"
      "(function(){var S=" + json.dumps({"bedroom": {k: b64(v) for k, v in bed.items()},
                                         "interact": {k: b64(v) for k, v in inter.items()}}, separators=(",", ":")) + ";\n"
      "function put(t,s){if(!t||!t.images)return;for(var k in s)t.images[k]=s[k];}\n"
      "put(window.SUNLIGHT_BEDROOM_INLINE,S.bedroom);put(window.SUNLIGHT_INTERACT_INLINE,S.interact);window.SUNLIGHT_SOFT_STYLE=true;})();\n")
open(OUT + "soft_inline.js", "w").write(js)
print("ok", len(bed) + len(inter), "images,", os.path.getsize(OUT + "soft_inline.js") // 1024, "KB")
