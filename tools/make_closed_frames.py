"""白天主人：用 GPT 畫的「筆電闔上」圖（references/owner_day/gpt_laptop_closed.png，type_00 闔上版）
做出每一格的 <格>_closed.png：只換筆電那一塊；回頭、轉頭的格子，頭髮、臉跑進那一塊的地方保留原本的
用法：python3 tools/make_closed_frames.py  →  再跑 python3 tools/build_day_inline.py"""
import cv2, numpy as np
FR = "references/owner_day/frames/"
ORDER = ["type_00", "type_01", "type_02", "look_00", "look_01", "look_01b", "look_02", "look_03", "notice_00", "notice_01", "notice_02"]
BOX = (204, 120, 324, 232)
base = cv2.imread(FR + "type_00.png")
g = cv2.resize(cv2.imread("references/owner_day/gpt_laptop_closed.png"), (base.shape[1], base.shape[0]), interpolation=cv2.INTER_AREA)
g = np.roll(g, 1, 0)                                   # GPT 圖往下 1px 才對齊（邊緣比對）
x0, y0, x1, y1 = BOX
box = np.zeros(base.shape[:2], np.float32); box[y0:y1, x0:x1] = 1
box = cv2.GaussianBlur(box, (0, 0), 3)
for n in ORDER:
    f = cv2.imread(FR + n + ".png")
    moved = (np.abs(f.astype(int) - base.astype(int)).sum(-1) > 90).astype(np.uint8)   # 這一格跟 type_00 不一樣的地方（頭、頭髮、手）
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV).astype(int)
    lap = (((hsv[..., 0] >= 85) & (hsv[..., 0] <= 130) & (hsv[..., 1] > 15)) | ((hsv[..., 1] < 40) & (hsv[..., 2] < 205)))   # 螢幕藍、鍵盤灰黑
    moved[lap] = 0                                     # 原本的筆電不要留下來
    lid = np.zeros(moved.shape, np.uint8); cv2.fillPoly(lid, [np.array([(204, 203), (279, 179), (309, 189), (241, 231), (204, 217)], np.int32)], 1)
    skin_hair = (hsv[..., 0] >= 2) & (hsv[..., 0] <= 24) & (((hsv[..., 1] >= 30) & (hsv[..., 2] >= 165)) | (hsv[..., 1] >= 115))   # 手（亮）、頭髮（很飽和）；鍵盤是暗的
    moved[(lid > 0) & ~skin_hair] = 0                  # 上蓋範圍：只留手和頭髮，舊鍵盤一律換成闔上的
    moved = cv2.morphologyEx(moved, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    moved = cv2.dilate(moved, np.ones((3, 3), np.uint8)).astype(np.float32)
    if n.startswith("type"): moved[:] = 0             # 打字的格子：手的位置差一點，照 GPT 的闔上版
    a = (box * (1 - cv2.GaussianBlur(moved, (0, 0), 1.5)))[..., None]
    out = (g * a + f * (1 - a)).astype(np.uint8)
    cv2.imwrite(FR + n + "_closed.png", out)
print("ok")
