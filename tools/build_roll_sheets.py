"""貓咪在空浴缸裡打滾（GPT，Bella 2026-12-08）：4 隻貓各 6 格，白底 → 去背、切格、對齊
  references/cats/roll/gpt_<貓>.png → assets/cats/<貓>_roll.webp（6 格 × 256×256，一排；格子底部對齊 y=241，跟 _nap 一樣）
  GPT 的 6 格順序：0 往左歪、1 往左歪閉眼、2 肚子朝上、3 往右歪、4 往右歪閉眼、5 肚子朝上開心
  去背：GPT 給的已經是透明背景，只去掉外面一層很淡的雜訊（透明度 40 以下）
用法：python3 tools/build_roll_sheets.py"""
import cv2, numpy as np

CELL, BASE, TARGET_H = 256, 241, 112          # 打滾的貓在格子裡約 112 px 高（遊戲裡再乘 0.79，跟趴睡的大小差不多）
for cat in ["sunlight", "orange", "tuxedo", "calico"]:
    im = cv2.imread(f"references/cats/roll/gpt_{cat}.png", cv2.IMREAD_UNCHANGED)
    A = im[..., 3].astype(np.float32)
    fg = (A > 128).astype(np.uint8) * 255                          # GPT 給的是透明背景，但外面有一層很淡的雜訊
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # 6 隻：用連通區塊（太小的是雜點）
    k, lab, st, _ = cv2.connectedComponentsWithStats(fg, 8)
    comps = sorted([i for i in range(1, k) if st[i, cv2.CC_STAT_AREA] > 4000], key=lambda i: st[i, cv2.CC_STAT_LEFT])
    assert len(comps) == 6, (cat, len(comps))
    alpha = np.clip((A - 40) * (255 / 205), 0, 255) * (cv2.dilate(fg, np.ones((5, 5), np.uint8)) > 0)
    hs = [st[i, cv2.CC_STAT_HEIGHT] for i in comps]
    sc = TARGET_H / float(np.median(hs))
    sheet = np.zeros((CELL, CELL * 6, 4), np.uint8)
    for n, i in enumerate(comps):
        x, y, w, h = st[i, :4]
        m = (lab[y:y + h, x:x + w] == i)
        a = (alpha[y:y + h, x:x + w] * m).astype(np.uint8)
        fr = np.dstack([im[y:y + h, x:x + w, :3], a])
        nw, nh = max(1, round(w * sc)), max(1, round(h * sc))
        fr = cv2.resize(fr, (nw, nh), interpolation=cv2.INTER_AREA)
        ox, oy = CELL * n + (CELL - nw) // 2, BASE - nh
        sheet[oy:oy + nh, ox:ox + nw] = fr
    cv2.imwrite(f"assets/cats/{cat}_roll.webp", sheet, [cv2.IMWRITE_WEBP_QUALITY, 92])
    print(cat, "scale", round(sc, 3))
