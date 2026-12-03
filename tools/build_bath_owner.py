"""浴室主人三個動作：GPT 每張都整張重畫，位置差幾 px、顏色也偏 → 只取馬桶那一塊（X0..X1, Y0..Y1），
對齊（邊緣比對的平移）＋調色到底圖，邊緣羽化 → references/bathroom/frames/<動作>.png（完整房間大小，可直接疊）
用法：python3 tools/build_bath_owner.py"""
import cv2, numpy as np
B = "references/bathroom/"
b = cv2.imread(B + "bathroom_night_base.png").astype(np.float32)
X0, Y0, X1, Y1 = 20, 280, 300, 760
POSES = [("scroll", "owner_42bcc623.png", 11, 1), ("look", "owner_69554b88.png", 4, -1), ("laugh", "owner_67673fe8.png", 10, 1)]
for n, f, dx, dy in POSES:
    g = np.roll(np.roll(cv2.imread(B + f).astype(np.float32), dy, 0), dx, 1)
    ring = np.zeros(b.shape[:2], bool); ring[Y0:Y1, X0:X1] = True; ring[Y0 + 30:Y1 - 30, X0 + 30:X1 - 30] = False
    for c in range(3):
        gs, bs = g[..., c][ring], b[..., c][ring]
        g[..., c] = (g[..., c] - gs.mean()) / (gs.std() + 1e-3) * bs.std() + bs.mean()
    a = np.zeros(b.shape[:2], np.float32); a[Y0 + 12:Y1 - 12, X0 + 12:X1 - 12] = 1; a = cv2.GaussianBlur(a, (0, 0), 8)
    out = np.dstack([np.clip(g, 0, 255), a * 255]).astype(np.uint8)[Y0:Y1, X0:X1]
    cv2.imwrite(B + f"frames/{n}.png", out)
print("ok  crop at", (X0, Y0))
