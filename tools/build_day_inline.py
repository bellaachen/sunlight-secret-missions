"""白天臥室（臥室・白天關卡）→ assets/bedroom_day/day_inline.js
來源：
  assets/bedroom_day/bedroom_full.webp、overlay_*.webp   白天房間＋家具遮擋（已有）
  references/owner_day/frames/*.png                      Bella 給的書桌區塊（660×490，房間座標從 (430,150) 開始）
處理：
  - 主人圖層：每一格取綠框（＋一點邊）那一塊，整塊不透明蓋在房間上（GPT 重畫了框內所有東西，無法只摳出人）
  - 筆筒：從 type_00 摳出筆筒（撥下去後用），並做一塊「沒有筆筒」的補丁蓋在主人圖層上
用法：python3 tools/build_day_inline.py   （在專案根目錄執行）"""
import base64, io, json
import cv2
import numpy as np
from PIL import Image

FR = "references/owner_day/frames/"
CROP_X, CROP_Y = 430, 150                       # frames 左上角在房間的座標
BOX = (164, 34, 506, 456)                       # 綠框（多 6px 邊），frame 座標
ORDER = ["type_00", "type_01", "type_02", "look_00", "look_01", "look_01b", "look_02", "look_03",
         "notice_00", "notice_01", "notice_02"]
CUP = (404, 124, 442, 192)                      # 筆筒範圍（frame 座標）


def webp(img, q=90):
    b = io.BytesIO(); img.save(b, "WEBP", quality=q, method=6)
    return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()


x0, y0, x1, y1 = BOX
W, H = x1 - x0, y1 - y0
BED = (436, 338)                                 # 框的右下角是床（frames 裡是還沒換羽絨被的舊床）→ 這塊透明，用房間的床
am = np.full((H, W), 255, np.uint8); am[BED[1] - y0:, BED[0] - x0:] = 0
am = Image.fromarray(cv2.GaussianBlur(am, (0, 0), 1.5))
sheet = Image.new("RGBA", (W * 4, H * 3), (0, 0, 0, 0))
for i, n in enumerate(ORDER):
    f = Image.open(FR + n + ".png").convert("RGB").crop(BOX).convert("RGBA"); f.putalpha(am)
    sheet.paste(f, ((i % 4) * W, (i // 4) * H))

# 筆筒：補丁（沒有筆筒）＋摳出來的筆筒
f0 = cv2.imread(FR + "type_00.png")
cx0, cy0, cx1, cy1 = CUP
mask = np.zeros(f0.shape[:2], np.uint8); mask[cy0:cy1, cx0:cx1] = 255
filled = cv2.inpaint(f0, cv2.dilate(mask, np.ones((5, 5), np.uint8)), 7, cv2.INPAINT_TELEA)
P = (cx0 - 8, cy0 - 8, cx1 + 8, cy1 + 8)
# GPT 畫的「沒有筆筒」版（references/owner_day/gpt_no_pencup.png，和 type_00 對齊）有的話用它，比 inpaint 乾淨
_g = cv2.imread("references/owner_day/gpt_no_pencup.png")
if _g is not None: filled = cv2.resize(_g, (f0.shape[1], f0.shape[0]), interpolation=cv2.INTER_AREA)
patch = Image.fromarray(cv2.cvtColor(filled[P[1]:P[3], P[0]:P[2]], cv2.COLOR_BGR2RGB)).convert("RGBA")
pa = np.zeros((P[3] - P[1], P[2] - P[0]), np.uint8); pa[4:-4, 4:-4] = 255
pa[:, cx1 + 3 - P[0]:] = 0                        # 右邊是書，GPT 畫的書差一點點位置 → 不蓋
patch.putalpha(Image.fromarray(cv2.GaussianBlur(pa, (0, 0), 2)))
hsv = cv2.cvtColor(f0[cy0:cy1, cx0:cx1], cv2.COLOR_BGR2HSV)
Hh, S, V = hsv[..., 0].astype(int), hsv[..., 1].astype(int), hsv[..., 2].astype(int)
cm = (((S < 75) & (V > 185)) | ((Hh >= 16) & (Hh <= 32) & (S > 110) & (V > 140))).astype(np.uint8) * 255   # 白色杯子＋黃色鉛筆
cm = cv2.morphologyEx(cm, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
n_, lab, st, _ = cv2.connectedComponentsWithStats(cm, 8)
keep = [i for i in range(1, n_) if st[i, 4] > 25 and 0.2 < (st[i, 0] + st[i, 2] / 2) / cm.shape[1] < 0.8]   # 偏左右兩邊的是頭髮、書
cm = np.isin(lab, keep).astype(np.uint8) * 255
cs, _ = cv2.findContours(cm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(cm, cs, -1, 255, -1)   # 補洞
# 每一格各一張補丁：筆筒那一格（CUP）一律蓋掉；外圍那一圈只在不是頭髮、皮膚的地方蓋（回頭時頭髮會跑進來）
PW, PH = P[2] - P[0], P[3] - P[1]
cup_patches = Image.new("RGBA", (PW * len(ORDER), PH), (0, 0, 0, 0))
pa0 = np.asarray(patch)[..., 3].astype(np.float32)
inner = np.zeros((PH, PW), np.uint8); inner[cy0 - P[1] - 1:cy1 - P[1] + 1, cx0 - P[0] - 1:cx1 - P[0] + 1] = 1
for i, n in enumerate(ORDER):
    fi = cv2.imread(FR + n + ".png")[P[1]:P[3], P[0]:P[2]]
    hv = cv2.cvtColor(fi, cv2.COLOR_BGR2HSV).astype(int)
    person = (hv[..., 0] >= 2) & (hv[..., 0] <= 24) & ((hv[..., 1] >= 110) | ((hv[..., 1] >= 40) & (hv[..., 2] >= 200)))
    keep = (person & (inner == 0)).astype(np.uint8)
    keep = cv2.dilate(keep, np.ones((3, 3), np.uint8)).astype(np.float32)
    a_i = (pa0 * (1 - cv2.GaussianBlur(keep, (0, 0), 1.0))).astype(np.uint8)
    pi = patch.copy(); pi.putalpha(Image.fromarray(a_i)); cup_patches.paste(pi, (i * PW, 0))
cup = Image.fromarray(cv2.cvtColor(f0[cy0:cy1, cx0:cx1], cv2.COLOR_BGR2RGB)).convert("RGBA")
cup.putalpha(Image.fromarray(cv2.GaussianBlur(cm, (0, 0), 0.8)))

# 筆電闔上的版本：references/owner_day/frames/<格>_closed.png（GPT 畫的，同一張底圖只把筆電闔上）
# 還沒有的格先用原本的（畫面上看不出闔上，只有聲音和主人的反應）
import os
closed = Image.new("RGBA", (W * 4, H * 3), (0, 0, 0, 0))
have_closed = []
for i, n in enumerate(ORDER):
    p = FR + n + "_closed.png"
    if os.path.exists(p): have_closed.append(n)
    f = Image.open(p if os.path.exists(p) else FR + n + ".png").convert("RGB").crop(BOX).convert("RGBA"); f.putalpha(am)
    closed.paste(f, ((i % 4) * W, (i // 4) * H))

B = "assets/bedroom_day/"
ov = json.load(open(B + "overlays.json"))
imgs = {"bedroom_full": webp(Image.open(B + "bedroom_full.webp").convert("RGB"))}
for n in ov:
    imgs["overlay_" + n] = webp(Image.open(B + f"overlay_{n}.webp").convert("RGBA"))
for k in ("rug_no_toys", "toy_fish", "toy_yarn", "toy_feather"):      # 地毯和玩具（白天光線，tools 之前調好的）
    imgs["ix_" + k] = webp(Image.open(f"assets/interact_day/{k}.webp").convert("RGBA"))
imgs["owner"] = webp(sheet, 88)
imgs["cup_patch"] = webp(patch)
imgs["cup_patches"] = webp(cup_patches)
imgs["pencup"] = webp(cup)
if have_closed: imgs["owner_closed"] = webp(closed, 88)   # 沒有闔上的格就不放（遊戲會用原本的）
meta = {
    "owner": {"x": CROP_X + x0, "y": CROP_Y + y0, "w": W, "h": H, "columns": 4, "frames": ORDER},
    "cupPatch": {"x": CROP_X + P[0], "y": CROP_Y + P[1], "w": PW, "h": PH},
    "closedFrames": have_closed,
    "pencup": {"x": CROP_X + (cx0 + cx1) / 2, "y": CROP_Y + cy1, "w": cx1 - cx0, "h": cy1 - cy0},
}
js = ("// 由 tools/build_day_inline.py 產生，勿手動編輯\n"
      "window.SUNLIGHT_DAY_INLINE=" + json.dumps({"images": imgs, "meta": meta}, separators=(",", ":")) + ";\n")
open(B + "day_inline.js", "w").write(js)
print("ok", len(js) // 1024, "KB", "closed:", have_closed)
