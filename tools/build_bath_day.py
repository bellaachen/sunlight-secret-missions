"""浴室・白天：主人刷牙（GPT 五張，Bella 2026-12-08）＋白天版的漱口杯、貓砂盆前片
GPT 每張都整張重畫 → 只取主人＋鏡子那一塊，對齊（邊緣比對的平移）＋調色到白天底圖，邊緣羽化
  references/bathroom/day/gpt_<動作>.png → assets/bathroom/owner_day_<動作>.png（房間座標 X0, Y0）
  動作：brush 刷牙（鏡中閉眼）、mirror 抬頭照鏡子、rinse 彎腰漱口、ouch 被撲腳跟、caught 轉身發現
  漱口杯那一塊不取（GPT 有時多畫一個杯子、位置也會跑）→ 露出底圖的杯子，撥杯子的任務照舊
另外：
  sprite_cup_day.png／patch_cup_day.png：從白天底圖摳（跟 tools/fix_bath_cup.py 同一套）
  litter_front_day.png：夜晚那片的形狀＋白天底圖的顏色（兩張底圖位置只差 1 px）
用法：python3 tools/build_bath_day.py"""
import cv2, numpy as np
R = "references/bathroom/day/"; B = "assets/bathroom/"
base = cv2.imread(B + "bath_full_day.webp")
H, W = base.shape[:2]
X0, Y0, X1, Y1 = 188, 100, 560, 800
POSES = ["brush", "mirror", "rinse", "ouch", "caught"]

# 要取的範圍（房間座標）：上面是鏡子＋頭（右邊不碰窗框），中間避開漱口杯，下面是身體到腳
keep = np.zeros((H, W), np.uint8)
cv2.fillPoly(keep, [np.array([(X0, Y0), (522, Y0), (522, 296), (486, 296), (486, 386), (X1, 386), (X1, Y1), (X0, Y1)], np.int32)], 255)

def edges(a):
    return cv2.Canny(cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_BGR2GRAY), 60, 140).astype(np.float32)

eb = edges(base)
free = np.ones_like(eb); free[Y0 - 20:Y1 + 40, X0 - 20:X1 + 20] = 0     # 對齊時不看主人那一塊
for n in POSES:
    g = cv2.imread(R + f"gpt_{n}.png").astype(np.float32)
    if g.shape[:2] != (H, W): g = cv2.resize(g, (W, H), interpolation=cv2.INTER_AREA)
    eg = edges(g)
    _, dx, dy = max(((np.roll(np.roll(eg, dy, 0), dx, 1) * eb * free)[40:-40, 40:-40].sum(), dx, dy)
                    for dy in range(-14, 15) for dx in range(-14, 15))
    g = np.roll(np.roll(g, dy, 0), dx, 1)
    # 調色：用範圍外圈一圈（主人不在那裡）對到底圖
    ring = (cv2.dilate(keep, np.ones((61, 61), np.uint8)) > 0) & (cv2.erode(keep, np.ones((21, 21), np.uint8)) == 0)
    ring &= (keep > 0)
    b = base.astype(np.float32)
    for c in range(3):
        gs, bs = g[..., c][ring], b[..., c][ring]
        g[..., c] = (g[..., c] - gs.mean()) / (gs.std() + 1e-3) * bs.std() + bs.mean()
    a = cv2.GaussianBlur(cv2.erode(keep, np.ones((17, 17), np.uint8)).astype(np.float32) / 255, (0, 0), 6)
    out = np.dstack([np.clip(g, 0, 255), a * 255]).astype(np.uint8)[Y0:Y1, X0:X1]
    cv2.imwrite(B + f"owner_day_{n}.png", out)
    print(n, "shift", dx, dy)

# ---------- 白天的漱口杯（同 tools/fix_bath_cup.py，換成白天底圖）----------
room = base
Hh, S, V = [c.astype(int) for c in cv2.split(cv2.cvtColor(room, cv2.COLOR_BGR2HSV))]
poly = np.array([(484, 336), (482, 296), (524, 296), (522, 336), (521, 383), (486, 383)], np.int32)
inside = np.zeros(room.shape[:2], np.uint8); cv2.fillPoly(inside, [poly], 1)
body = np.zeros_like(inside); body[340:381, 490:518] = 1
blue = (Hh >= 85) & (Hh <= 120) & (S > 28)
white = (S < 45) & (V > 215); white[338:] = False
frame = (Hh <= 13) & (S > 170)
obj = ((inside > 0) & ((body > 0) | blue | white) & ~frame).astype(np.uint8) * 255
cv2.line(obj, (493, 306), (498, 343), 255, 4)                # 牙刷柄（中段顏色接近牆，用畫的接起來）
obj = cv2.morphologyEx(obj, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
obj = cv2.morphologyEx(obj, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
k, lab, st, _ = cv2.connectedComponentsWithStats(obj, 8)
cup = np.zeros_like(obj)
for i in range(1, k):
    comp = lab == i
    if (comp & (body > 0)).any(): cup[comp] = 255
x, y, w, h = cv2.boundingRect(cup)
spr = cv2.cvtColor(room, cv2.COLOR_BGR2BGRA); spr[..., 3] = cv2.GaussianBlur(cup, (0, 0), 0.7)
cv2.imwrite(B + "sprite_cup_day.png", spr[y:y + h, x:x + w])
pm = cv2.dilate(cup, np.ones((13, 13), np.uint8))
src = cv2.inpaint(room, cv2.dilate(pm, np.ones((5, 5), np.uint8)), 12, cv2.INPAINT_TELEA)
fx, fy, fw, fh = cv2.boundingRect(pm); P = (fx - 8, fy - 8, fx + fw + 8, fy + fh + 8)
pt = cv2.cvtColor(src, cv2.COLOR_BGR2BGRA); pt[..., 3] = cv2.GaussianBlur(pm, (0, 0), 2)
cv2.imwrite(B + "patch_cup_day.png", pt[P[1]:P[3], P[0]:P[2]])
print("cup_day", {"sprite": [x, y, w, h], "patch": [P[0], P[1]]})

# ---------- 貓砂盆前片：夜晚的形狀、白天的顏色 ----------
lf = cv2.imread(B + "litter_front.png", cv2.IMREAD_UNCHANGED)
lx, ly = 636, 516
lf[..., :3] = room[ly:ly + lf.shape[0], lx:lx + lf.shape[1]]
cv2.imwrite(B + "litter_front_day.png", lf)
print("ok")
