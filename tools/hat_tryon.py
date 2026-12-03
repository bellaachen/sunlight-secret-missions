from PIL import Image
import sys
R='/home/claude/sunlight-secret-missions/assets/ui/'
BY,BW,CX=float(sys.argv[1]),float(sys.argv[2]),float(sys.argv[3])
C={n:Image.open(f'hat_{n}.png') for n in ['bunny','cow','lubu','shark']}
cats=['sunlight','tuxedo','calico','orange']
sheet=Image.new('RGBA',(4*300,4*330),(255,248,238,255))
for i,n in enumerate(C):
  for j,c in enumerate(cats):
    p=Image.open(R+f'portrait_{c}.png').convert('RGBA')
    cv=Image.new('RGBA',(411,600),(0,0,0,0)); cv.alpha_composite(p,(0,120))
    hw=round(512*BW/300); h=C[n].resize((hw,hw),Image.LANCZOS)
    cv.alpha_composite(h,(round(CX-hw/2), round(120+BY-400*hw/512)))
    cv=cv.resize((206,300)); sheet.alpha_composite(cv,(j*300+47,i*330+15))
sheet.convert('RGB').save('tryon.png')
