"""毛巾桿兩端的座子重新摳（2026-12-08）：build_bath_props.py 摳的框太小，座子邊緣被切成直線
用法：python3 tools/fix_towel_mounts.py（改 assets/bathroom/sprite_towel_mounts.png；位置寫回 props.json 的 towel_mounts）"""
import cv2, numpy as np, json
B = "assets/bathroom/"
room = cv2.imread(B + "bath_full.webp")
g = cv2.resize(cv2.imread("references/bathroom/gpt_towel_beige.png"), (room.shape[1], room.shape[0]), interpolation=cv2.INTER_AREA)
tw = np.roll(np.roll(g, -2, 0), 7, 1)                                           # 跟 build_bath_props.py 一樣的對齊（右 7、上 2）
th = cv2.cvtColor(tw, cv2.COLOR_BGR2HSV).astype(int)
dif = np.abs(tw.astype(int) - room.astype(int)).sum(-1) > 30
cloth = (th[..., 0] >= 11) & (th[..., 0] <= 17) & (th[..., 1] < 120) & (th[..., 2] > 236)   # 米色浴巾（不要）
mt = np.zeros(room.shape[:2], np.uint8)
cv2.rectangle(mt, (1418, 386), (1468, 438), 1, -1); cv2.rectangle(mt, (1568, 430), (1630, 470), 1, -1)   # 框放大
metal = (mt > 0) & dif & ~cloth & (th[..., 2] > 100)
metal = cv2.morphologyEx(metal.astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
metal = cv2.morphologyEx(metal, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
k, lab, st, _ = cv2.connectedComponentsWithStats(metal, 8)
keep = np.zeros_like(metal)
for i in range(1, k):
    cx, cy = st[i, 0] + st[i, 2] / 2, st[i, 1] + st[i, 3] / 2
    if st[i, 4] > 60 and (cx < 1470 or cx > 1584): keep[lab == i] = 255   # 只留兩端的座子（中間是浴巾的陰影）
keep[455:, :1588] = 0                                                         # 右邊座子下面那塊浴巾陰影
keep = cv2.morphologyEx(keep, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
ms = cv2.cvtColor(tw, cv2.COLOR_BGR2BGRA); ms[..., 3] = cv2.GaussianBlur(keep, (0, 0), 0.6)
x, y, w, h = cv2.boundingRect(keep)
cv2.imwrite(B + "sprite_towel_mounts.png", ms[y:y + h, x:x + w])
meta = json.load(open(B + "props.json")); meta["towel_mounts"] = [x, y]; json.dump(meta, open(B + "props.json", "w"), indent=1)
print("mounts at", (x, y), "size", (w, h))
