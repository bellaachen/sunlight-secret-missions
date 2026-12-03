"""白天地板上的陽光範圍（從白天房間圖找比周圍亮的地板）→ assets/bedroom_day/sun_mask.png（1/4 大小，白＝有陽光）
只看地板（y ≥ 520）；家具上被標到也沒關係，阿光的腳踩不到那裡
用法：python3 tools/build_day_sunmask.py"""
import cv2, numpy as np
r = cv2.imread("assets/bedroom_day/bedroom_full.webp")
hsv = cv2.cvtColor(r, cv2.COLOR_BGR2HSV)
V = hsv[..., 2].astype(np.float32)
rel = V - cv2.GaussianBlur(V, (0, 0), 40)
m = ((rel > 14) & (V > 200)).astype(np.uint8) * 255
m[:520] = 0
m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((21, 21), np.uint8))
m = cv2.dilate(m, np.ones((9, 9), np.uint8))
small = cv2.resize(m, (r.shape[1] // 4, r.shape[0] // 4), interpolation=cv2.INTER_AREA)
cv2.imwrite("assets/bedroom_day/sun_mask.png", (small > 100).astype(np.uint8) * 255)
print("ok", small.shape)
