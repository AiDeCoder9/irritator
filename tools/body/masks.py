import sys; sys.path.insert(0,'/home/claude/mq')
from groups import GROUPS
import numpy as np
from PIL import Image, ImageFilter
LV=np.array([0,156,213,255])
def lvl(a): return np.abs(a[...,None].astype(int)-LV).argmin(-1)
for v in ('front','back'):
    def load(p):
        im=np.array(Image.open(p).convert('RGBA'))
        solid=im[...,3]>128
        d=lvl(im[...,0])+4*lvl(im[...,1])+16*lvl(im[...,2])
        grey=(abs(im[...,0].astype(int)-63)<4)&(abs(im[...,1].astype(int)-63)<4)
        return solid,d,grey
    solid,d,grey=load(f'/home/claude/mq/out/idA_{v}.png')
    solidB,dB,greyB=load(f'/home/claude/mq/out/idB_{v}.png')
    AB=GROUPS.index('abs')+1; OB=GROUPS.index('obliques')+1
    absB=solidB&~greyB&(dB==AB)
    for i,g in enumerate(GROUPS,1):
        m=solid&~grey&(d==i)
        if g=='abs': m=absB
        if g=='obliques': m=m&~absB
        if g=='lowerBack' and v=='back':
            lb=solidB&~greyB&(dB==i); rows=np.zeros_like(lb); rows[500:650]=True
            m=m|(lb&rows)
        a=Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
        out=Image.merge('RGBA',(Image.new('L',a.size,255),)*3+(a,))
        out.save(f'/home/claude/mq/out/m_{v}_{g}.png',optimize=True)
        print(v,g,int(m.sum()))
