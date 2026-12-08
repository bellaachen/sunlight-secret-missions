"""浴室 v2 背景（2026-12-08，GPT 新圖：鏡子起霧、牙刷一支、沒有主人）
  夜晚：references/bathroom/bathroom_night_v2.png，浴缸是空的 → 把舊背景（v1）浴缸裡的水（含右邊那隻小鴨子，遊戲裡用 patch_duck 蓋掉）貼回去
  白天：references/bathroom/bathroom_day_v2.png，浴缸本來就沒有水（白天浴室這一關還在製作中，先放著）
輸出：assets/bathroom/bath_full.webp（夜晚）、assets/bathroom/bath_full_day.webp（白天）
用法：python3 tools/build_bath_v2.py OLD_BATH_FULL.webp（舊的 v1 背景，git 上一版的 assets/bathroom/bath_full.webp）"""
import sys, cv2, numpy as np
R = "references/bathroom/"; B = "assets/bathroom/"
old = cv2.imread(sys.argv[1]); night = cv2.imread(R + "bathroom_night_v2.png")
hv = cv2.cvtColor(old, cv2.COLOR_BGR2HSV).astype(int)
water = ((hv[..., 0] >= 85) & (hv[..., 0] <= 132) & (hv[..., 1] > 22)).astype(np.uint8)   # 左邊在玻璃門後面，顏色比較淡
water[:, :1000] = 0; water[:330] = 0; water[620:] = 0                          # 只要浴缸那一塊
water = cv2.morphologyEx(water * 255, cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8))
duck = np.zeros_like(water); cv2.ellipse(duck, (1548, 512), (58, 52), 0, 0, 360, 255, -1)   # 小鴨子（黃色，上面的藍色遮罩抓不到）
water = cv2.bitwise_or(water, cv2.bitwise_and(duck, cv2.dilate(water, np.ones((61, 61), np.uint8))))
k, lab, st, _ = cv2.connectedComponentsWithStats(water, 8)
water = (np.isin(lab, [i for i in range(1, k) if st[i, 4] > 800]) * 255).astype(np.uint8)   # 玻璃門框把水切成好幾塊，夠大的都留
cv2.drawContours(water, cv2.findContours(water, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], -1, 255, -1)
a = cv2.GaussianBlur(cv2.erode(water, np.ones((3, 3), np.uint8)), (0, 0), 2.2).astype(np.float32)[..., None] / 255
out = (old * a + night * (1 - a)).astype(np.uint8)
cv2.imwrite(B + "bath_full.webp", out, [cv2.IMWRITE_WEBP_QUALITY, 90])
cv2.imwrite(B + "bath_full_day.webp", cv2.imread(R + "bathroom_day_v2.png"), [cv2.IMWRITE_WEBP_QUALITY, 90])
print("ok")
