from PIL import Image, ImageFilter
import numpy as np
from scipy import ndimage
im=Image.open('/mnt/user-data/uploads/45645119-image.png').convert('RGBA').crop((87,29,1189,1250))
a=np.asarray(im).astype(int); r,g,b,al=a[...,0],a[...,1],a[...,2],a[...,3]
H,W=al.shape
yy,xx=np.mgrid[0:H,0:W]
mx=np.maximum(np.maximum(r,g),b)
neutro=(np.abs(r-b)<=12)&(np.abs(r-g)<=12)
oscuro=(mx<120)&neutro&(al>0)
cab=((xx-548)/200.0)**2+((yy-235)/238.0)**2<1.0
zona=(((yy>=140)&(yy<250)&((xx<366)|(xx>711))) | ((yy>=250)&(yy<440)&((xx<395)|(xx>688))) | ((yy>=440)&(yy<540)&((xx<352)|(xx>719))))
cand=oscuro&zona
lab,n=ndimage.label(cand)
tam=ndimage.sum(cand,lab,range(1,n+1))
grandes=np.isin(lab,[i+1 for i,t in enumerate(tam) if t>60])
silla=ndimage.binary_closing(grandes,iterations=3)
silla=ndimage.binary_fill_holes(silla)&zona
silla=ndimage.binary_dilation(silla,iterations=2)&zona
nal=al.astype(float)
nal[silla]=0
A=Image.fromarray(nal.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))
A=np.minimum(np.asarray(A),al).astype(np.uint8)
out=im.copy(); out.putalpha(Image.fromarray(A))
bb=out.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()
out=out.crop(bb)
w=900; out=out.resize((w,int(out.height*w/out.width)),Image.LANCZOS)
out.save('medico-andrik.webp',quality=88,method=6)
for nombre,col in (('oscuro',(11,31,77)),('claro',(234,241,255))):
    bg=Image.new('RGBA',out.size,col+(255,)); bg.alpha_composite(out); bg.convert('RGB').save(f'/tmp/med2_{nombre}.png')
print(out.size, silla.sum())
