"""浴室道具：從底圖摳出會被撥動的東西，並做「沒有它」的補丁 → assets/bathroom/
  tp（捲筒衛生紙）、cup（漱口杯＋牙刷）、duck（小鴨子）：sprite_<名>.png ＋ patch_<名>.png（房間大小座標見 props.json）
  towel：從 references/bathroom/towel_source.png（之前一版 GPT 圖）摳藍色浴巾；遊戲裡掛在玻璃外側
  litter_front：貓砂盆前面那一片（阿光在盆子裡時畫在阿光前面）
用法：python3 tools/build_bath_props.py"""
import cv2, numpy as np, json
B = "assets/bathroom/"
room = cv2.imread(B + "bath_full.webp")
hsv = cv2.cvtColor(room, cv2.COLOR_BGR2HSV).astype(int)
H_, S_, V_ = hsv[..., 0], hsv[..., 1], hsv[..., 2]
meta = {}

def clean(m, close=5):
    m = cv2.morphologyEx(m.astype(np.uint8) * 255, cv2.MORPH_CLOSE, np.ones((close, close), np.uint8))
    k, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if k > 1:
        big = 1 + int(np.argmax(st[1:, 4])); m = (lab == big).astype(np.uint8) * 255
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(m, cs, -1, 255, -1)
    return m

def prop(name, poly, shift, keep=None, grow=4, water=None):
    """poly：手描的輪廓（房間座標）；shift：補丁從哪裡借（同一面牆／同一片水，往旁邊平移 (dx, dy) 的地方）；
    keep(H,S,V)：輪廓裡要保留的像素（例：牙刷之間的牆不要），不給就整塊"""
    m = np.zeros(room.shape[:2], np.uint8); cv2.fillPoly(m, [np.array(poly, np.int32)], 255)
    if keep is not None: m = clean((m > 0) & keep(H_, S_, V_), 3)
    x, y, w, h = cv2.boundingRect(m)
    spr = cv2.cvtColor(room, cv2.COLOR_BGR2BGRA); spr[..., 3] = cv2.GaussianBlur(m, (0, 0), 0.7)
    cv2.imwrite(B + f"sprite_{name}.png", spr[y:y + h, x:x + w])
    full = np.zeros(room.shape[:2], np.uint8); cv2.fillPoly(full, [np.array(poly, np.int32)], 255)
    md = cv2.dilate(full, np.ones((grow * 2 + 1, grow * 2 + 1), np.uint8))
    if shift == "wall":                                   # 衛生紙架：拿掉紙捲後是一片牆＋一根金屬軸
        md[:, 252:] = 0                                   # 右邊是洗手台櫃子，不要蓋到
        src = room.copy(); src[:] = np.median(room[492:526, 178:196].reshape(-1, 3), axis=0).astype(np.uint8)   # 左邊那塊牆的顏色
        cv2.line(src, (206, 478), (252, 476), (150, 152, 158), 7, cv2.LINE_AA)
        cv2.line(src, (206, 476), (252, 474), (205, 207, 212), 2, cv2.LINE_AA)
    elif shift is None: src = cv2.inpaint(room, cv2.dilate(md, np.ones((5, 5), np.uint8)), 12, cv2.INPAINT_NS)   # 平平的牆：用周圍補
    else: src = np.roll(np.roll(room, -shift[1], 0), -shift[0], 1)          # 補丁的內容 = 旁邊那塊
    fx, fy, fw, fh = cv2.boundingRect(md)                 # 補丁範圍用整個輪廓（不是摳出來的 sprite），不然邊緣會被切成直線
    P = (fx - 10, fy - 10, fx + fw + 10, fy + fh + 10)
    if water is not None:                                 # 只蓋水面，不蓋到浴缸邊緣
        wm = ((H_ >= 92) & (H_ <= 128) & (S_ > 50)).astype(np.uint8) * 255
        wm = cv2.morphologyEx(wm, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
        wm = cv2.bitwise_or(wm, full)
        md = cv2.bitwise_and(md, cv2.erode(wm, np.ones((3, 3), np.uint8)))
    patch = cv2.cvtColor(src, cv2.COLOR_BGR2BGRA); patch[..., 3] = cv2.GaussianBlur(md, (0, 0), 3)
    cv2.imwrite(B + f"patch_{name}.png", patch[P[1]:P[3], P[0]:P[2]])
    meta[name] = {"sprite": [x, y, w, h], "patch": [P[0], P[1]]}

# 衛生紙：整捲（含垂下來的那截）；補丁借上面那段牆
prop("tp", [(198, 468), (212, 453), (251, 453), (251, 522), (209, 522), (197, 506)], "wall", grow=3)
# 漱口杯＋兩支牙刷：輪廓裡把牙刷之間的牆去掉；補丁借右邊一點的牆和檯面
_body = np.zeros(room.shape[:2], bool); _body[334:381, 481:522] = True      # 杯身整塊留著
prop("cup", [(480, 337), (484, 325), (477, 296), (481, 280), (503, 282), (502, 324), (507, 318), (512, 280), (534, 282), (532, 302), (518, 331), (521, 338), (520, 380), (482, 380)], None,
     keep=lambda H, S, V: _body | ~((S >= 30) & (S <= 105) & (H <= 22) & (V > 150) & (V < 252)))
# 小鴨子（含水裡的倒影）：補丁借左邊的水
prop("duck", [(1508, 470), (1560, 466), (1588, 500), (1592, 556), (1506, 556), (1504, 520)], (-124, -30), water=True, grow=7,
     keep=lambda H, S, V: ((H >= 5) & (H <= 34) & (S > 120) & (V > 120)) | (V < 70))

# 浴巾（舊版 GPT 圖裡掛在玻璃外的藍色浴巾）
src = cv2.imread("references/bathroom/towel_source.png")
src = cv2.resize(src, (room.shape[1], room.shape[0]), interpolation=cv2.INTER_AREA)
hv = cv2.cvtColor(src, cv2.COLOR_BGR2HSV).astype(int)
tx0, ty0, tx1, ty1 = 1180, 540, 1340, 800
sub = (((hv[..., 0] >= 95) & (hv[..., 0] <= 125) & (hv[..., 1] > 35)) | ((hv[..., 1] < 25) & (hv[..., 2] > 225)))[ty0:ty1, tx0:tx1]
m = np.zeros(room.shape[:2], np.uint8); m[ty0:ty1, tx0:tx1] = clean(sub, 7)
x, y, w, h = cv2.boundingRect(m)
spr = cv2.cvtColor(src, cv2.COLOR_BGR2BGRA); spr[..., 3] = cv2.GaussianBlur(m, (0, 0), 0.7)
cv2.imwrite(B + "sprite_towel.png", spr[y:y + h, x:x + w]); meta["towel"] = {"size": [w, h]}

# 貓砂盆前面那一片：盆子前壁（阿光坐在盆子裡時蓋在阿光前面）
front = np.array([(636, 522), (700, 528), (742, 560), (832, 563), (872, 532), (932, 516), (936, 590), (890, 610), (700, 622), (640, 604)], np.int32)
fm = np.zeros(room.shape[:2], np.uint8); cv2.fillPoly(fm, [front], 255)
x, y, w, h = cv2.boundingRect(fm)
lf = cv2.cvtColor(room, cv2.COLOR_BGR2BGRA); lf[..., 3] = cv2.GaussianBlur(fm, (0, 0), 1)
cv2.imwrite(B + "litter_front.png", lf[y:y + h, x:x + w]); meta["litter_front"] = [x, y]
json.dump(meta, open(B + "props.json", "w"), indent=1)
print(json.dumps(meta))

# ---- GPT 補圖（覆蓋上面的做法）----
def _al(f, dx, dy):
    g = cv2.resize(cv2.imread("references/bathroom/" + f), (room.shape[1], room.shape[0]), interpolation=cv2.INTER_AREA)
    return np.roll(np.roll(g, dy, 0), dx, 1)
# 小鴨子原本的位置：用 GPT「右邊沒有鴨子」那張（references/bathroom/gpt_no_duck_right.png，往右 13、下 1 對齊）的水面，調色到底圖
nd = _al("gpt_no_duck_right.png", 13, 1).astype(np.float32)
dm = np.zeros(room.shape[:2], np.uint8)
cv2.fillPoly(dm, [np.array([(1500, 466), (1562, 460), (1596, 498), (1600, 560), (1500, 562), (1496, 520)], np.int32)], 255)
wm = ((H_ >= 92) & (H_ <= 128) & (S_ > 50)).astype(np.uint8) * 255
wm = cv2.morphologyEx(wm, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)) | dm
ring = (cv2.dilate(dm, np.ones((31, 31), np.uint8)) > 0) & (dm == 0) & (wm > 0)
for c in range(3):
    nd[..., c] = (nd[..., c] - nd[..., c][ring].mean()) + room[..., c][ring].mean()
a = cv2.GaussianBlur(cv2.bitwise_and(cv2.dilate(dm, np.ones((9, 9), np.uint8)), cv2.erode(wm, np.ones((3, 3), np.uint8))), (0, 0), 3)
x, y, w, h = cv2.boundingRect((a > 5).astype(np.uint8))
pt = cv2.cvtColor(np.clip(nd, 0, 255).astype(np.uint8), cv2.COLOR_BGR2BGRA); pt[..., 3] = a
cv2.imwrite(B + "patch_duck.png", pt[y:y + h, x:x + w]); meta["duck"]["patch"] = [x, y]

# 浴巾：GPT 掛在前面那片玻璃上的版本（references/bathroom/gpt_towel_right.jpg，往右 3、上 4 對齊）
# → sprite_towel.png（布，改成淡米色）＋ sprite_towel_bar.png（桿子，扯掉後還在）
tw = _al("gpt_towel_right.jpg", 3, -4)
th = cv2.cvtColor(tw, cv2.COLOR_BGR2HSV).astype(int)
box = np.zeros(room.shape[:2], np.uint8); box[392:745, 1418:1602] = 1
dif = np.abs(tw.astype(int) - room.astype(int)).sum(-1) > 45            # 跟底圖不一樣的地方＝浴巾（旁邊的水兩張一樣，不會被摳進來）
tp = np.zeros(room.shape[:2], np.uint8); cv2.fillPoly(tp, [np.array([(1436, 400), (1604, 440), (1600, 740), (1430, 705)], np.int32)], 1)
cloth = ((((th[..., 0] >= 116) & (th[..., 0] <= 135) & (th[..., 1] > 20) & (th[..., 1] < 110)) | ((th[..., 1] < 40) & (th[..., 2] > 200))) & dif & (tp > 0)).astype(np.uint8)
cloth = clean(cloth, 7)
# 前片和後片中間那條縫（顏色比較暗，沒被挑到）補起來：上下方向用長條把縫接起來，再把洞填滿
cloth = cv2.morphologyEx(cloth, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (19, 9)))
cs, _ = cv2.findContours(cloth, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(cloth, cs, -1, 255, -1)
cloth = (cloth > 0).astype(np.uint8) * 255
lum = cv2.cvtColor(tw, cv2.COLOR_BGR2GRAY).astype(np.float32)
k = np.clip(lum / np.percentile(lum[cloth > 0], 90), 0, 1.08)[..., None]
beige = np.array([196, 222, 238], np.float32)            # BGR：淡米色 (238, 222, 196)
cl = cv2.cvtColor(np.clip(beige * k, 0, 255).astype(np.uint8), cv2.COLOR_BGR2BGRA); cl[..., 3] = cv2.GaussianBlur(cloth, (0, 0), 0.7)
x, y, w, h = cv2.boundingRect(cloth); cv2.imwrite(B + "sprite_towel.png", cl[y:y + h, x:x + w]); meta["towel"] = {"pos": [x, y], "size": [w, h]}
meta["towel_bar"] = [[1445, 410], [1602, 452]]        # 桿子兩端（遊戲裡用程式畫，扯掉浴巾後還在）
json.dump(meta, open(B + "props.json", "w"), indent=1)
print("gpt:", json.dumps({k: meta[k] for k in ("duck", "towel", "towel_bar")}))
