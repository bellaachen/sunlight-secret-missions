"""白天的小貓檯燈：GPT 畫的「沒有檯燈」房間（references/owner_day/gpt_room_no_lamp.png，和白天房間完全對齊）
→ assets/bedroom_day/lamp_patch.png（蓋住原本檯燈的補丁）、lamp_sprite.png（摳出來、會掉下去的檯燈）
座標寫在 src/DayMode.js 的 DAY_LAMP
用法：python3 tools/build_day_lamp.py"""
import cv2, numpy as np
room = cv2.imread("assets/bedroom_day/bedroom_full.webp")
nol = cv2.imread("references/owner_day/gpt_room_no_lamp.png")
X0, Y0, X1, Y1 = 530, 266, 652, 400
r, n = room[Y0:Y1, X0:X1], nol[Y0:Y1, X0:X1]
# 檯燈的輪廓（燈罩和窗簾顏色太像，用差異摳不乾淨 → 照圖手描：圓頂燈罩＋兩個耳朵＋圓底座），座標 = 房間 - (X0, Y0)
lamp = np.zeros(r.shape[:2], np.uint8)
o = (520 - X0, 250 - Y0)
P = lambda pts: np.array([(px + o[0], py + o[1]) for px, py in pts], np.int32)
cv2.ellipse(lamp, (72 + o[0], 70 + o[1]), (44, 40), 0, 180, 360, 255, -1)
cv2.rectangle(lamp, (28 + o[0], 68 + o[1]), (116 + o[0], 92 + o[1]), 255, -1)
cv2.ellipse(lamp, (72 + o[0], 90 + o[1]), (44, 4), 0, 0, 180, 255, -1)
cv2.fillPoly(lamp, [P([(38, 52), (45, 30), (58, 40)]), P([(86, 40), (99, 29), (105, 50)])], 255)
cv2.ellipse(lamp, (72 + o[0], 110 + o[1]), (25, 22), 0, 180, 360, 255, -1)
cv2.rectangle(lamp, (47 + o[0], 108 + o[1]), (98 + o[0], 122 + o[1]), 255, -1)
cv2.ellipse(lamp, (72 + o[0], 122 + o[1]), (26, 7), 0, 0, 360, 255, -1)
x, y, w, h = cv2.boundingRect(lamp)
spr = cv2.cvtColor(r, cv2.COLOR_BGR2BGRA); spr[..., 3] = cv2.GaussianBlur(lamp, (0, 0), 0.8)
cv2.imwrite("assets/bedroom_day/lamp_sprite.png", spr[y:y + h, x:x + w])
pa = cv2.GaussianBlur(cv2.dilate(lamp, np.ones((15, 15), np.uint8)), (0, 0), 4)   # 補丁：檯燈範圍再大一點，邊緣羽化
patch = cv2.cvtColor(n, cv2.COLOR_BGR2BGRA); patch[..., 3] = pa
cv2.imwrite("assets/bedroom_day/lamp_patch.png", patch)
print({"patch": [X0, Y0], "sprite": [X0 + x, Y0 + y, w, h]})
