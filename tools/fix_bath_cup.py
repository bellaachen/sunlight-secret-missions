"""漱口杯＋牙刷重新摳（2026-12-08）：之前的 sprite 帶到後面的牆和鏡框，撥下去時鏡框會跟著飛、牆上缺一塊
只留杯子、牙刷（白、藍、黃），補丁也只蓋這些地方 → 鏡框不會被裁到
用法：python3 tools/fix_bath_cup.py（會改 assets/bathroom/sprite_cup.png、patch_cup.png、props.json）"""
import cv2, numpy as np, json
B = "assets/bathroom/"
room = cv2.imread(B + "bath_full.webp")
H, S, V = [c.astype(int) for c in cv2.split(cv2.cvtColor(room, cv2.COLOR_BGR2HSV))]
poly = np.array([(480, 337), (484, 325), (477, 296), (481, 280), (503, 282), (502, 324), (507, 318), (512, 280), (534, 282), (532, 302), (518, 331), (521, 338), (520, 380), (482, 380)], np.int32)
inside = np.zeros(room.shape[:2], np.uint8); cv2.fillPoly(inside, [poly], 1)
body = np.zeros_like(inside); body[337:380, 488:517] = 1                        # 杯身整塊
blue = (H >= 85) & (H <= 120) & (S > 28)                                         # 牙刷頭、刷毛
yellow = (H >= 17) & (H <= 36) & (S > 70) & (V > 120)                           # 牙刷柄
white = (S < 45) & (V > 215); white[338:] = False                                # 刷毛、杯口（下面是檯面，不要）
frame = (H <= 13) & (S > 170)                                                    # 鏡框（不要）
obj = (inside > 0) & ((body > 0) | blue | yellow | white) & ~frame
obj = obj.astype(np.uint8) * 255
for a, b in [((490, 318), (495, 342)), ((519, 319), (511, 342))]:              # 牙刷柄（頸部顏色接近牆，用畫的補上）
    cv2.line(obj, a, b, 255, 5)
obj = cv2.morphologyEx(obj, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
obj = cv2.morphologyEx(obj, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
k, lab, st, _ = cv2.connectedComponentsWithStats(obj, 8)
keep = np.zeros_like(obj)
for i in range(1, k):                                                            # 留下杯子和連著的牙刷、夠大的碎塊
    comp = lab == i
    if (comp & (body > 0)).any(): keep[comp] = 255
x, y, w, h = cv2.boundingRect(keep)
spr = cv2.cvtColor(room, cv2.COLOR_BGR2BGRA); spr[..., 3] = cv2.GaussianBlur(keep, (0, 0), 0.7)
cv2.imwrite(B + "sprite_cup.png", spr[y:y + h, x:x + w])
pm = cv2.dilate(keep, np.ones((7, 7), np.uint8))
src = cv2.inpaint(room, cv2.dilate(pm, np.ones((5, 5), np.uint8)), 12, cv2.INPAINT_TELEA)
fx, fy, fw, fh = cv2.boundingRect(pm); P = (fx - 8, fy - 8, fx + fw + 8, fy + fh + 8)
pt = cv2.cvtColor(src, cv2.COLOR_BGR2BGRA); pt[..., 3] = cv2.GaussianBlur(pm, (0, 0), 2)
cv2.imwrite(B + "patch_cup.png", pt[P[1]:P[3], P[0]:P[2]])
meta = json.load(open(B + "props.json")); meta["cup"] = {"sprite": [x, y, w, h], "patch": [P[0], P[1]]}
json.dump(meta, open(B + "props.json", "w"), indent=1)
print("cup", meta["cup"])
