"""Render the original pixel garden panorama and launcher icons."""
from PIL import Image, ImageDraw
import random, math
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'assets'
out.mkdir(exist_ok=True)
r=random.Random(17)
im=Image.new('RGB',(680,164),'#e6edda')
d=ImageDraw.Draw(im)
for x,y in [(92,27),(240,18),(470,30),(585,14)]:
    for i in range(4): d.ellipse((x+i*9,y-i%2*4,x+22+i*9,y+8),fill='#faf9e9')
d.ellipse((365,14,392,41),fill='#efcf88')
for base,amp,c in [(78,17,'#bdcfb1'),(91,12,'#9fb99a'),(105,7,'#83a387')]:
    points=[(x,round((base+amp*math.sin(x/65+base))/2)*2) for x in range(0,685,4)]
    d.polygon(points+[(684,166),(0,166)],fill=c)
d.polygon([(0,103),(200,94),(402,104),(680,90),(680,164),(0,164)],fill='#acce92')
d.polygon([(457,108),(467,109),(432,125),(463,133),(439,164),(388,164),(432,136),(407,126)],fill='#e3cf9e')
def tree(x,y,s):
    d.rectangle((x-2*s,y-15*s,x+2*s,y),fill='#6c7153')
    for dx,dy,rr,col in [(0,-20,10,'#547c61'),(-5,-23,8,'#608a66'),(5,-25,8,'#74996d'),(-1,-30,7,'#8aab78')]:
        d.ellipse((x+(dx-rr)*s,y+(dy-rr)*s,x+(dx+rr)*s,y+(dy+rr)*s),fill=col)
for x in range(-5,685,15):
    if 365<x<520:continue
    tree(x,r.randint(93,105),r.uniform(.28,.8))
def house(x,y):
    d.rectangle((x,y,x+47,y+29),fill='#efe1b9')
    d.polygon([(x+47,y),(x+61,y-9),(x+61,y+21),(x+47,y+29)],fill='#c8ba95')
    d.rectangle((x+36,y-27,x+41,y-13),fill='#9c7965')
    d.polygon([(x-5,y),(x+7,y-18),(x+53,y-18),(x+46,y)],fill='#b66e52')
    for i in range(5):d.line((x+4-i*2,y-13+i*3,x+49-i,y-13+i*3),fill='#cd8a67')
    d.polygon([(x+46,y),(x+53,y-18),(x+65,y-8)],fill='#965c4a')
    d.rectangle((x+21,y+10,x+29,y+29),fill='#826e52')
    for a in (5,35):d.rectangle((x+a,y+6,x+a+7,y+14),fill='#729992');d.line((x+a+3,y+6,x+a+3,y+14),fill='#eadbb4')
house(437,82)
for x in range(485,537,8):d.rectangle((x,102,x+2,113),fill='#f6e5bb')
d.line((485,107,539,107),fill='#efdfba',width=2)
for x,y,s in [(390,110,.8),(550,117,1.35),(598,110,.85),(647,133,1.8),(34,126,1.35),(75,112,.85)]:tree(x,y,s)
for i in range(1800):
    x=r.randrange(680);y=r.randrange(117,164);d.line((x,y,x+2,y-1),fill=r.choice(['#94b67d','#bbd59a','#98b881']))
for x,y in [(60,144),(322,148),(520,132),(580,151),(365,124),(187,135),(660,148)]:
    for i in range(35):
        a=x+r.randrange(-20,20);b=y+r.randrange(-4,6);d.line((a,b,a,b-3),fill='#76966e');d.rectangle((a-1,b-4,a+1,b-3),fill=r.choice(['#faf0cd','#d79e88','#e9cc79']))
im.resize((1360,328),Image.Resampling.NEAREST).save(out/'garden.png')
for size in [192,512]:
    im=Image.new('RGB',(128,128),'#385d48');d=ImageDraw.Draw(im)
    d.line((64,94,64,52),fill='#e3ddad',width=5)
    d.ellipse((32,45,65,68),fill='#c1ce94');d.ellipse((62,34,96,56),fill='#e3ddad')
    d.arc((37,82,91,105),180,360,fill='#a4bc8b',width=4)
    im.resize((size,size),Image.Resampling.LANCZOS).save(out/f'icon-{size}.png')
# Eight pixel specimens, drawn at a shared scale for the achievement garden.
sheet=Image.new('RGBA',(8*64,64))
for i in range(8):
    plant=Image.new('RGBA',(64,64)); d=ImageDraw.Draw(plant)
    d.ellipse((10,52,54,60),fill='#89a56d')
    h=7+i*5
    d.rectangle((31,55-h,33,55),fill='#6b7150')
    for n in range(i+1):
        y=52-n*5; sign=1 if n%2 else -1
        d.polygon([(32,y),(32+sign*4,y-6),(32+sign*(8+n),y-7),(32+sign*(7+n),y-2)],fill=['#527952','#729957'][n%2])
    if i>3:
        for dx,dy in [(0,0),(-2,-2),(2,-2),(0,-4)]:
            d.rectangle((31+dx,54-h+dy,33+dx,56-h+dy),fill='#e5b47b')
    sheet.paste(plant,(64*i,0))
sheet.save(out/'specimens.png')
