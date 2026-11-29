"""夜晚床上的主人 v6（照近景頭像的樣子重畫）→ 遊戲用 spritesheet
來源：references/owner_v6/frames/*.png（GPT 產的 1859×846，= 619×282 的 3 倍）
處理：
 1. 縮成 619×282
 2. 髮色校正：每一格的頭部區塊對齊 sleeping_00 的顏色（GPT 每格髮色會飄，播起來會閃）
 3. 被子／床統一用 sleeping_00，只取每一格的頭部區塊（羽化）貼上 → 動畫時被子不會抖
 4. 被子往下延伸：references/owner_v6/blanket_ext.png（GPT 補畫的下半段）對齊接到 sleeping_00 下面，
    圖層加高；延伸那段只保留被子本身（床架和地板用房間背景，因為補畫的床架位置和背景不完全一樣）
 5. 上半部整塊不透明蓋在背景上（床架、床頭板位置和背景一致），左邊的抽屜櫃用背景的，邊緣羽化
輸出：assets/owner_v6/owner_scene_{sleeping,restless,awake}.webp、owner_scene.json、owner_v6_inline.js
      （owner_v6_inline.js 要放在 bedroom_inline.js 後面載入；目前只有 dev.html 載入）
用法：python3 tools/build_owner_v6.py   （在專案根目錄執行）"""
import base64, json, os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = "references/owner_v6/frames/", "assets/owner_v6/"
SETS = {"sleeping": 2, "restless": 4, "awake": 6}
meta = json.load(open("assets/bedroom/owner_scene.json"))
FW, FH, COLS, OX, OY = meta["frameWidth"], meta["frameHeight"], meta["columns"], meta["x"], meta["y"]
HEAD_BOX = (290, 0, FW, 205)          # 每格只取這一塊（頭、頭髮、臉、手）
# 左邊書桌抽屜櫃那一塊用房間背景（frame 座標），其他整塊用新圖
DRAWERS = [(0, 0), (158, 0), (158, 160), (0, 178)]


def F(x):
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    return np.stack([np.ones_like(r), r, g, b, r * r, g * g, b * b, r * g, r * b, g * b, r ** 3, g ** 3, b ** 3], -1)


def fit(a, b):
    return np.linalg.lstsq(F(a.reshape(-1, 3)), b.reshape(-1, 3), rcond=None)[0]


def load(name):
    return np.asarray(Image.open(SRC + name + ".png").convert("RGB").resize((FW, meta["frameHeight"]), Image.LANCZOS), dtype=np.float32) / 255


def feather(mask_img, r):
    return np.asarray(mask_img.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255


# ---- sleeping_00 往下延伸（3 倍大小接好再縮）----
EXT = json.load(open("references/owner_v6/blanket_ext.json"))
H3 = EXT["height3x"]; FH = round(H3 / 3)
A3 = cv2.imread(SRC + "sleeping_00.png").astype(np.float32)
B3 = cv2.warpAffine(cv2.imread("references/owner_v6/blanket_ext.png"), np.array(EXT["M"], np.float32), (A3.shape[1], H3),
                    flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
s0, s1 = EXT["seam3x"]
w = np.clip((np.arange(H3) - s0) / (s1 - s0), 0, 1)[:, None, None]
canvas = np.zeros_like(B3); canvas[:A3.shape[0]] = A3
ext3 = np.clip(canvas * (1 - w) + B3 * w, 0, 255).astype(np.uint8)
base = np.asarray(Image.fromarray(cv2.cvtColor(ext3, cv2.COLOR_BGR2RGB)).resize((FW, FH), Image.LANCZOS), dtype=np.float32) / 255
TOP = meta["frameHeight"]                         # 原本的圖層高度（GPT 每一格只有這麼高）

bg = np.asarray(Image.open("assets/bedroom/bedroom_full.webp").convert("RGB").crop((OX, OY, OX + FW, OY + FH)), dtype=np.float32) / 255
x0, y0, x1, y1 = HEAD_BOX
hm = Image.new("L", (FW, FH), 0); ImageDraw.Draw(hm).rectangle((x0 + 12, y0 - 20, x1 + 20, y1 - 12), fill=255)
head_mask = feather(hm, 7)[..., None]
km = Image.new("L", (FW, FH), 255); kd = ImageDraw.Draw(km)
kd.polygon(DRAWERS, fill=0); kd.rectangle((0, 0, FW - 1, FH - 1), outline=0, width=2)
top_keep = feather(km, 4)
# 延伸段：只留被子（奶油色、低彩度的最大一塊，補洞）
hsv = cv2.cvtColor((base * 255).astype(np.uint8), cv2.COLOR_RGB2HSV).astype(np.float32)
cream = ((hsv[..., 2] > 175) & (hsv[..., 1] < 95)).astype(np.uint8)
n_, lab, st, _ = cv2.connectedComponentsWithStats(cream, 8)
bl = ((lab == (np.argmax(st[1:, 4]) + 1)) * 255).astype(np.uint8)
bl = cv2.morphologyEx(bl, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
ff = bl.copy(); cv2.floodFill(ff, np.zeros((FH + 2, FW + 2), np.uint8), (0, FH - 1), 255); bl = bl | (~ff & 255)
blanket = feather(Image.fromarray(bl), 1.2)
SPLIT = 198                                         # 這條線以上整塊用新圖，以下只留被子（中間 12px 漸變）
t = np.clip((np.arange(FH) - SPLIT) / 12, 0, 1)[:, None]
keep_mask = (top_keep * (1 - t) + np.minimum(top_keep, blanket) * t)[..., None]

os.makedirs(OUT, exist_ok=True)
sheets = {}
for s, n in SETS.items():
    rows = (n + COLS - 1) // COLS
    sheet = Image.new("RGBA", (FW * COLS, FH * rows), (0, 0, 0, 0))
    for i in range(n):
        fr = load(f"{s}_{i:02d}")
        hb = (slice(y0, y1), slice(x0, x1))
        W = fit(fr[hb], base[hb])                     # 髮色／色調對齊 sleeping_00
        fr = np.clip(F(fr) @ W, 0, 1)
        full = base.copy(); full[:TOP] = fr
        comp = base * (1 - head_mask) + full * head_mask
        rgba = np.concatenate([comp, keep_mask], -1)
        sheet.paste(Image.fromarray((rgba * 255 + .5).astype(np.uint8), "RGBA"), ((i % COLS) * FW, (i // COLS) * FH))
    p = OUT + f"owner_scene_{s}.webp"
    sheet.save(p, quality=90, method=6)
    sheets[s] = p

m = dict(meta); m["frames"] = dict(SETS); m["frameHeight"] = FH; m["_note"] = "v6：照近景頭像重畫（references/owner_v6），tools/build_owner_v6.py 產生"
json.dump(m, open(OUT + "owner_scene.json", "w"), ensure_ascii=False, indent=1)
b64 = lambda p: "data:image/webp;base64," + base64.b64encode(open(p, "rb").read()).decode()
js = ("// 由 tools/build_owner_v6.py 產生，勿手動編輯\n"
      "// 夜晚床上的主人 v6：覆蓋 SUNLIGHT_BEDROOM_INLINE 的主人圖層與格數（要放在 bedroom_inline.js 後面）\n"
      "(function(){var B=window.SUNLIGHT_BEDROOM_INLINE;if(!B)return;var S=" +
      json.dumps({k: b64(v) for k, v in sheets.items()}, separators=(",", ":")) + ";\n"
      "for(var k in S)B.images['owner_scene_'+k]=S[k];B.ownerScene.frames=" + json.dumps(SETS) + ";B.ownerScene.frameHeight=" + str(FH) + ";\n"
      "var o=B.config.ownerScene=B.config.ownerScene||{};o.restlessFps=2;o.awakeFps=2.2;o.use={};window.SUNLIGHT_OWNER_V6=true;})();\n")
open(OUT + "owner_v6_inline.js", "w").write(js)
print("ok", {k: os.path.getsize(v) // 1024 for k, v in sheets.items()}, "KB")
