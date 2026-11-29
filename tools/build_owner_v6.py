"""夜晚床上的主人 v6（照近景頭像的樣子重畫，蓋羽絨被）→ 遊戲用 spritesheet
來源：
  references/owner_v6/duvet_base.png   整張床＋羽絨被＋熟睡的她（所有格共用的底圖）
  references/owner_v6/duvet_base.json  它對齊到主人圖層（3 倍大小 1859×1155）的仿射轉換
  references/owner_v6/frames/*.png     GPT 產的各格（1859×846，= 619×282 的 3 倍，舊的薄被）
處理：
 1. 底圖縮成 619×385（主人圖層大小），不調色
 2. 每一格縮成 619×282、顏色對齊底圖（GPT 每張髮色會飄），只取「和 sleeping_00 不一樣的地方」（眼睛、嘴巴、手）
    羽化後貼到底圖上 → 被子用羽絨被，表情和動作用各格的
 3. 上半部整塊不透明（床頭板、抽屜櫃位置和背景一致，左邊抽屜櫃用背景的）；
    下半部只留羽絨被本身（GrabCut 抓範圍），床墊側面、木頭床架和地板用房間背景
    （羽絨被圖裡的床比房間背景的床低一點，所以床架不能用它的）
輸出：assets/owner_v6/owner_scene_{sleeping,restless,awake}.webp、owner_scene.json、owner_v6_inline.js
      （owner_v6_inline.js 要放在 bedroom_inline.js 後面載入；目前只有 dev.html 載入）
用法：python3 tools/build_owner_v6.py   （在專案根目錄執行）"""
import base64, json, os
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REF, SRC, OUT = "references/owner_v6/", "references/owner_v6/frames/", "assets/owner_v6/"
ORDER = {   # 播放順序（b = GPT 補的中間格，只畫了頭部特寫，已對齊貼回原格）
    "sleeping": ["sleeping_00", "sleeping_01"],
    "restless": ["restless_00", "restless_00b", "restless_01", "restless_01b", "restless_02", "restless_02b", "restless_03"],
    "awake": ["awake_00", "awake_00b", "awake_01", "awake_02", "awake_02b", "awake_03", "awake_04", "awake_04b", "awake_05"],
}
SETS = {k: len(v) for k, v in ORDER.items()}
HI = 2                                         # 輸出解析度倍數：手機直拿時鏡頭會放大房間，主人圖用 2 倍才不會糊（遊戲裡 setScale(1/HI)）
meta = json.load(open("assets/bedroom/owner_scene.json"))
FW, TOP, COLS, OX, OY = meta["frameWidth"], meta["frameHeight"], meta["columns"], meta["x"], meta["y"]
HEAD_BOX = (290, 0, FW, 205)                   # 表情／手會動的範圍（frame 座標）
DRAWERS = [(0, 0), (158, 0), (158, 160), (0, 178)]   # 左邊書桌抽屜櫃：用房間背景
WALL = [(150, 0), (372, 0), (372, 32), (320, 48), (270, 60), (220, 70), (150, 86)]   # 床頭板左邊的牆：用房間背景（GPT 的牆色略不同）
SPLIT = 198                                    # 這條線以上整塊用新圖，以下只留被子（中間 12px 漸變）
DIFF_T = 0.07                                  # 各格和 sleeping_00 差多少才算「有動」
FACE = [(410, 45), (580, 45), (580, 195), (410, 195)]   # 臉和手：大部分格只換這塊（頭髮尾端、床單不換，避免舊圖的床單冒出來）
WHOLE_GIRL = {"restless_01b", "restless_02", "restless_02b"}                                # 頭整個往枕頭埋的格，才換整個她
GIRL = [(270, 100), (325, 30), (400, 2), (565, 2), (575, 120), (560, 175), (480, 200), (380, 200), (330, 150)]  # 她（頭髮、臉、手臂）的範圍：有動的地方只取這裡面，被子不換


def F(x):
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    return np.stack([np.ones_like(r), r, g, b, r * r, g * g, b * b, r * g, r * b, g * b, r ** 3, g ** 3, b ** 3], -1)


def fit(a, b):
    return np.linalg.lstsq(F(a.reshape(-1, 3)), b.reshape(-1, 3), rcond=None)[0]


def feather(arr_u8, r):
    return np.asarray(Image.fromarray(arr_u8).filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255


def load_frame(name):
    return np.asarray(Image.open(SRC + name + ".png").convert("RGB").resize((FW, TOP), Image.LANCZOS), dtype=np.float32) / 255


# ---- 羽絨被底圖 ----
D = json.load(open(REF + "duvet_base.json"))
W3, H3 = D["size3x"]; FH = round(H3 / 3)
duv = cv2.warpAffine(cv2.imread(REF + "duvet_base.png"), np.array(D["M"], np.float32), (W3, H3),
                     flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE)
base = np.asarray(Image.fromarray(cv2.cvtColor(duv, cv2.COLOR_BGR2RGB)).resize((FW, FH), Image.LANCZOS), dtype=np.float32) / 255

base_hi = np.asarray(Image.fromarray(cv2.cvtColor(duv, cv2.COLOR_BGR2RGB)).resize((FW * HI, FH * HI), Image.LANCZOS), dtype=np.float32) / 255
up = lambda a: cv2.resize(a, (FW * HI, a.shape[0] * HI), interpolation=cv2.INTER_LINEAR)
ref = load_frame("sleeping_00")                # 顏色基準（你選定的栗棕色）
x0, y0, x1, y1 = HEAD_BOX
hb = (slice(y0, y1), slice(x0, x1))
# 底圖（羽絨被那張）一律不調色，反過來把每一格的顏色對齊到底圖 → 不會出現色塊
gm = Image.new("L", (FW, FH), 0); ImageDraw.Draw(gm).polygon(GIRL, fill=255); girl = np.asarray(gm, dtype=np.uint8)
gsel = (girl > 0)[y0:y1, x0:x1]

# ---- 透明度：上半整塊（扣掉抽屜櫃），下半只留被子 ----
km = Image.new("L", (FW, FH), 255); kd = ImageDraw.Draw(km)
kd.polygon(DRAWERS, fill=0); kd.polygon(WALL, fill=0); kd.rectangle((0, 0, FW - 1, FH - 1), outline=0, width=2)
top_keep = np.asarray(km.filter(ImageFilter.GaussianBlur(4)), dtype=np.float32) / 255
# 羽絨被範圍：GrabCut（亮、低彩度的被子當前景，木頭床架和地板當背景），在 2 倍大小上算再縮回
big = cv2.resize(cv2.cvtColor((base * 255).astype(np.uint8), cv2.COLOR_RGB2BGR), (FW * 2, FH * 2), interpolation=cv2.INTER_CUBIC)
hsv = cv2.cvtColor(big, cv2.COLOR_BGR2HSV).astype(np.float32)
cream = ((hsv[..., 2] > 185) & (hsv[..., 1] < 90)).astype(np.uint8)
_, lab, st, _ = cv2.connectedComponentsWithStats(cream, 8)
cream = (lab == np.argmax(st[1:, 4]) + 1).astype(np.uint8)
gc = np.full(big.shape[:2], cv2.GC_PR_BGD, np.uint8)
gc[cream > 0] = cv2.GC_PR_FGD
gc[cv2.erode(cream, np.ones((15, 15), np.uint8)) > 0] = cv2.GC_FGD
gc[hsv[..., 1] > 170] = cv2.GC_BGD
cv2.setRNGSeed(0)
cv2.grabCut(big, gc, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
bl = (((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)) * 255).astype(np.uint8)
bl = cv2.morphologyEx(bl, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
cs, _ = cv2.findContours(bl, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
bl = np.zeros_like(bl); cv2.drawContours(bl, [max(cs, key=cv2.contourArea)], -1, 255, -1)   # 補洞
bl = cv2.resize(bl, (FW, FH), interpolation=cv2.INTER_AREA)
blanket = feather(bl, 1.2)
t = np.clip((np.arange(FH) - SPLIT) / 12, 0, 1)[:, None]
girl_soft = feather(girl, 2)
# 床頭板：GPT 畫的木頭比房間背景鮮豔，頭髮之間露出來的木頭改用房間背景（木頭＝很飽和、很亮的橘色，頭髮比較暗）
hsv_b = cv2.cvtColor((base * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)
wood = ((hsv_b[..., 1] >= 205) & (hsv_b[..., 2] >= 200) & (hsv_b[..., 0] >= 8) & (hsv_b[..., 0] <= 17)).astype(np.uint8)
wood[200:, :] = 0; wood[:, :330] = 0
wood = cv2.morphologyEx(wood, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
wood_soft = feather(wood * 255, 0.8)
alpha = (np.maximum(np.maximum(top_keep * (1 - t) + np.minimum(top_keep, blanket) * t, blanket), girl_soft) * (1 - wood_soft))[..., None]   # 被子整塊都留（不被抽屜櫃那塊切掉）

# ---- 各格 ----
W_ref = fit(ref[hb][gsel], base[hb][gsel])
fm = Image.new("L", (FW, FH), 0); ImageDraw.Draw(fm).polygon(FACE, fill=255); face = np.asarray(fm, dtype=np.uint8)
os.makedirs(OUT, exist_ok=True)
sheets = {}
for s, n in SETS.items():
    rows = (n + COLS - 1) // COLS
    sheet = Image.new("RGBA", (FW * HI * COLS, FH * HI * rows), (0, 0, 0, 0))
    for i in range(n):
        name = ORDER[s][i]
        fr = load_frame(name)
        # 頭有移動的格，同一個位置對不到同一個東西，顏色改用 sleeping_00 的對應（GPT 各格本來色調就接近）
        Wc = W_ref if name in WHOLE_GIRL else fit(fr[hb][gsel], base[hb][gsel])
        fr = np.clip(F(fr) @ Wc, 0, 1)   # 顏色對齊底圖
        fr_hi = np.asarray(Image.open(SRC + name + ".png").convert("RGB").resize((FW * HI, TOP * HI), Image.LANCZOS), dtype=np.float32) / 255
        fr_hi = np.clip(F(fr_hi) @ Wc, 0, 1)
        moved = np.zeros((FH, FW), np.uint8)
        r0 = np.clip(F(ref) @ fit(ref[hb][gsel], base[hb][gsel]), 0, 1)
        d = (np.abs(fr - r0).max(-1) > DIFF_T)
        d[:, :x0] = False; d[y1:TOP, :] = False
        # 兩邊都是被子／床單那種淡色（低彩度）的地方不換 → 舊圖的薄被、床單不會在羽絨被上冒出灰色一塊
        sat = lambda im: cv2.cvtColor((im[:TOP] * 255).astype(np.uint8), cv2.COLOR_RGB2HSV)[..., 1]
        d &= ~((sat(fr) < 60) & (sat(base) < 60))
        moved[:TOP] = d * 255
        region = girl if name in WHOLE_GIRL else face
        moved &= region
        if name in WHOLE_GIRL:                          # 頭整個動了：有變的地方補滿（不然新舊兩顆頭疊在一起），床單那種淡色不換
            moved = cv2.morphologyEx(moved, cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8)) & girl
            pale = np.zeros_like(moved); pale[:TOP] = ((sat(fr) < 140) & (np.arange(FW)[None, :] < 400)) * 255   # 臉左邊只換頭髮（飽和），牆和舊床單不換
            moved &= ~pale                              # 左邊頭髮外面那種淡色（舊床單）不換
        moved = cv2.morphologyEx(moved, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        moved = cv2.dilate(moved, np.ones((9, 9), np.uint8))
        m = up(feather(moved, 3))[..., None]
        full = base_hi.copy(); full[:TOP * HI] = fr_hi
        comp = base_hi * (1 - m) + full * m
        rgba = np.concatenate([comp, up(alpha[..., 0])[..., None]], -1)
        sheet.paste(Image.fromarray((np.clip(rgba, 0, 1) * 255 + .5).astype(np.uint8), "RGBA"), ((i % COLS) * FW * HI, (i // COLS) * FH * HI))
    p = OUT + f"owner_scene_{s}.webp"
    sheet.save(p, quality=90, method=6)
    sheets[s] = p

m = dict(meta); m["frames"] = dict(SETS); m["frameHeight"] = FH; m["hi"] = HI
m["_note"] = "v6：照近景頭像重畫、羽絨被（references/owner_v6），tools/build_owner_v6.py 產生"
json.dump(m, open(OUT + "owner_scene.json", "w"), ensure_ascii=False, indent=1)
b64 = lambda p: "data:image/webp;base64," + base64.b64encode(open(p, "rb").read()).decode()
js = ("// 由 tools/build_owner_v6.py 產生，勿手動編輯\n"
      "// 夜晚床上的主人 v6：覆蓋 SUNLIGHT_BEDROOM_INLINE 的主人圖層與格數（要放在 bedroom_inline.js 後面）\n"
      "(function(){var B=window.SUNLIGHT_BEDROOM_INLINE;if(!B)return;var S=" +
      json.dumps({k: b64(v) for k, v in sheets.items()}, separators=(",", ":")) + ";\n"
      "for(var k in S)B.images['owner_scene_'+k]=S[k];B.ownerScene.frames=" + json.dumps(SETS) +
      ";B.ownerScene.frameWidth=" + str(FW * HI) + ";B.ownerScene.frameHeight=" + str(FH * HI) + ";B.ownerScene.hi=" + str(HI) + ";\n"
      "var o=B.config.ownerScene=B.config.ownerScene||{};o.restlessFps=3.5;o.awakeFps=3.3;o.use={};window.SUNLIGHT_OWNER_V6=true;})();\n")
open(OUT + "owner_v6_inline.js", "w").write(js)
print("ok", {k: os.path.getsize(v) // 1024 for k, v in sheets.items()}, "KB")
