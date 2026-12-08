"""浴室主人三個動作：GPT 每張都整張重畫，位置差幾 px、顏色也偏 → 只取馬桶那一塊（X0..X1, Y0..Y1），
對齊（邊緣比對的平移）＋調色到底圖，邊緣羽化 → references/bathroom/frames/<動作>.png（完整房間大小，可直接疊）
用法：python3 tools/build_bath_owner.py"""
import cv2, numpy as np
B = "references/bathroom/"
b = cv2.imread(B + "bathroom_night_base.png").astype(np.float32)
X0, Y0, X1, Y1 = 20, 280, 300, 760
POSES = [("scroll", "owner_42bcc623.png", 11, 1), ("look", "owner_69554b88.png", 4, -1), ("laugh", "owner_67673fe8.png", 10, 1),
         ("caught", "owner_caught_gpt.png", None, None)]          # 被發現：嚇一跳（平移量自動找）

def find_shift(g):
    E = lambda a: cv2.Canny(cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_BGR2GRAY), 60, 140).astype(np.float32)
    eb, eg = E(b), E(g); m = np.ones_like(eb); m[250:780, 0:320] = 0
    best = max(((np.roll(np.roll(eg, dy, 0), dx, 1) * eb * m)[40:-40, 40:-40].sum(), dx, dy) for dy in range(-14, 15) for dx in range(-14, 15))
    return best[1], best[2]
for n, f, dx, dy in POSES:
    g = cv2.imread(B + f).astype(np.float32)
    if g.shape[:2] != b.shape[:2]: g = cv2.resize(g, (b.shape[1], b.shape[0]), interpolation=cv2.INTER_AREA)
    if dx is None: dx, dy = find_shift(g); print(n, "shift", dx, dy)
    g = np.roll(np.roll(g, dy, 0), dx, 1)
    ring = np.zeros(b.shape[:2], bool); ring[Y0:Y1, X0:X1] = True; ring[Y0 + 30:Y1 - 30, X0 + 30:X1 - 30] = False
    for c in range(3):
        gs, bs = g[..., c][ring], b[..., c][ring]
        g[..., c] = (g[..., c] - gs.mean()) / (gs.std() + 1e-3) * bs.std() + bs.mean()
    a = np.zeros(b.shape[:2], np.float32); a[Y0 + 12:Y1 - 12, X0 + 12:X1 - 12] = 1; a = cv2.GaussianBlur(a, (0, 0), 8)
    out = np.dstack([np.clip(g, 0, 255), a * 255]).astype(np.uint8)[Y0:Y1, X0:X1]
    cv2.imwrite(B + f"frames/{n}.png", out)
# 笑的那張：GPT 在睡衣領口畫了一件紅色內衣 → 改成睡衣的米色
im = cv2.imread(B + "frames/laugh.png", cv2.IMREAD_UNCHANGED)
hv = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV).astype(int)
red = (((hv[..., 0] <= 6) | (hv[..., 0] >= 172)) & (hv[..., 1] > 150) & (hv[..., 2] > 60)).astype(np.uint8)
box = np.zeros_like(red); box[190:240, 130:175] = 1
sel = cv2.dilate(red * box * 255, np.ones((3, 3), np.uint8)) > 0
out = im.copy(); out[sel, :3] = np.median(im[225:240, 120:135, :3].reshape(-1, 3), axis=0).astype(np.uint8)
out[..., :3] = np.where(sel[..., None], cv2.GaussianBlur(out[..., :3], (0, 0), 1.2), out[..., :3])
cv2.imwrite(B + "frames/laugh.png", out)
print("ok  crop at", (X0, Y0), "→ 再複製到 assets/bathroom/owner_<動作>.png")

# 牆上的植物：GPT 每張重畫的藤蔓位置都跟底圖差一點，補丁邊緣會看到斷掉／重影的葉子
# → 左上角（植物垂下來那塊）只留主人的頭髮，其他地方透明，直接露出底圖的植物（2026-12-08）
import shutil
RX, RY = 280, 150                                          # 補丁座標：上面這一整條（植物、鏡框、牆磚線）
for n, *_ in POSES:
    im = cv2.imread(B + f"frames/{n}.png", cv2.IMREAD_UNCHANGED)
    hv = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV).astype(int)
    hair = ((hv[..., 0] <= 14) & (hv[..., 1] > 150) & (hv[..., 2] < 248)).astype(np.uint8) * 255
    hair |= ((hv[..., 0] >= 18) & (hv[..., 0] <= 34) & (hv[..., 1] > 140) & (hv[..., 2] > 180)).astype(np.uint8) * 255   # 頭上的「！？」記號
    hair = cv2.morphologyEx(hair, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(hair, 8)          # 小碎點（葉子陰影）不算頭髮
    keep = np.zeros_like(hair)
    for i in range(1, k):
        if st[i, 4] >= 60: keep[lab == i] = 255
    keep = cv2.GaussianBlur(cv2.dilate(keep, np.ones((3, 3), np.uint8)), (0, 0), 1.2).astype(np.float32) / 255
    w = np.ones(im.shape[:2], np.float32)                  # 1 ＝ 照原本；0 ＝ 只留頭髮
    w[:RY, :RX] = 0
    w = cv2.GaussianBlur(w, (0, 0), 10); w[RY + 30:, :] = 1; w[:, RX + 30:] = 1
    a = im[..., 3].astype(np.float32) / 255
    im[..., 3] = np.clip(a * np.maximum(w, keep) * 255, 0, 255).astype(np.uint8)
    cv2.imwrite(B + f"frames/{n}.png", im)
    shutil.copy(B + f"frames/{n}.png", f"assets/bathroom/owner_{n}.png")
print("植物那塊改成透明，已複製到 assets/bathroom/")
