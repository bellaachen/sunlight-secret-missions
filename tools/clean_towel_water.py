"""浴巾 sprite 去掉 GPT 圖裡帶進來的浴缸水（藍色）→ 扯下來的時候浴巾／桿子邊不會帶著水紋（2026-12-08）
用法：python3 tools/clean_towel_water.py（在 build_bath_props.py 之後跑）"""
import cv2, numpy as np
P = "assets/bathroom/sprite_towel.png"
im = cv2.imread(P, cv2.IMREAD_UNCHANGED)
hv = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV).astype(int)
blue = ((hv[..., 0] >= 85) & (hv[..., 0] <= 135) & (hv[..., 1] > 25)).astype(np.uint8) * 255
blue = cv2.dilate(blue, np.ones((5, 5), np.uint8))
# 桿子露出來的兩截（玫瑰金、偏粉紅、比較暗）也拿掉：桿子在遊戲裡另外畫，浴巾掉下來時桿子要留在原地
bar = ((hv[..., 0] <= 10) | (hv[..., 0] >= 170)) & (hv[..., 2] < 242)
bar[100:] = False
bar[:92, 147:] = True                     # 右邊桿子的尾巴（浴巾右緣外面）
bar[:60, :10] = True                       # 左邊露出來的那截
blue |= cv2.dilate(bar.astype(np.uint8) * 255, np.ones((3, 3), np.uint8))
body = cv2.morphologyEx(((im[..., 3] > 20) & (blue == 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))   # 細細的殘線也去掉
k, lab, st, _ = cv2.connectedComponentsWithStats(body, 8)
keep = (lab == 1 + int(np.argmax(st[1:, 4]))).astype(np.uint8) * 255      # 只留最大那塊（浴巾本體）
a = np.minimum(im[..., 3], cv2.GaussianBlur(keep, (0, 0), 0.7))
print("removed px:", int(((im[..., 3] > 20) & (a <= 20)).sum()))
im[..., 3] = a
cv2.imwrite(P, im)
