import json, os, re, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageOps
BASE=os.path.dirname(os.path.abspath(__file__)); AS=os.path.join(BASE,'assets'); OUT=os.path.join(BASE,'banners'); os.makedirs(OUT,exist_ok=True)
SERIF='/usr/share/fonts/truetype/noto/NotoSerif-Black.ttf'; SANS='/usr/share/fonts/truetype/noto/NotoSans-Black.ttf'; SANSR='/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf'; SANSB='/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf'
def font(p,s): return ImageFont.truetype(p,s)
def crop_alpha(path, box=None):
 im=Image.open(path).convert('RGBA')
 if box: im=im.crop(box)
 b=im.getchannel('A').getbbox(); return im.crop(b) if b else im
logo=crop_alpha(os.path.join(AS,'logo-vetorizada.png')).crop((418,378,2300,1182))  # wordmark band, sem respiro vazio da arte
wink=crop_alpha(os.path.expanduser('~/workspace/pyxie-mascot-original.png'))
arms=crop_alpha(os.path.join(AS,'pyxie-1247.png'))
pixel_full=Image.open(os.path.join(AS,'pyxie-filtropixel.png')).convert('RGBA')
pixel=crop_alpha(os.path.join(AS,'pyxie-filtropixel.png'),(0,0,pixel_full.width,int(pixel_full.height*.78)))
arts=[arms,wink,arms,wink,arms,wink,arms,wink]
themes=[('Liberdade e Lei','base legal • pronome • escolha'),('Convivência Segura','respeito • DM • ambiente'),('Menores e ECA','proteção • canais +18 • responsáveis'),('Acolhimento e Crise','apoio • CVV 188 • emergência'),('Neurodivergentes','pró-neurodivergência • preferência • respeito'),('Arte, IA e Autoria','ferramenta livre • cópia proibida'),('Privacidade e LGPD','dados • direitos • exclusão'),('Moderação e Contato','denúncia • ticket • punições')]
random.seed(18)
for idx,((title,sub),art) in enumerate(zip(themes,arts),1):
 W,H=1600,520
 # layer 1 gradient
 img=Image.new('RGBA',(W,H))
 px=img.load()
 for y in range(H):
  for x in range(0,W,4):
   t=(x/W*.65+y/H*.35); r=int(24+58*t); g=int(12+8*t); b=int(42+55*t)
   for dx in range(4): px[x+dx,y]=(r,g,b,255)
 d=ImageDraw.Draw(img,'RGBA')
 # layer 2 pattern dots + diagonal glow shapes
 for x in range(70,W-60,64):
  for y in range(70,H-60,64): d.ellipse((x,y,x+5,y+5),fill=(255,255,255,34))
 ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
 od.polygon([(520,H),(980,0),(1130,0),(760,H)],fill=(230,0,103,72))
 od.polygon([(980,H),(1600,80),(1600,H)],fill=(124,58,237,58))
 _m=Image.new('L',(W,H),0); ImageDraw.Draw(_m).rounded_rectangle((52,52,W-53,H-53),radius=34,fill=255)
 ov.putalpha(Image.composite(ov.getchannel('A'),Image.new('L',(W,H),0),_m))
 img.alpha_composite(ov); d=ImageDraw.Draw(img,'RGBA')
 d.rounded_rectangle((64,132,1060,468),radius=34,fill=(18,10,34,255),outline=(168,85,247,160),width=2)
 # layer 3 sparkles only in free margins, clipped inside inner frame and outside panels
 spark=Image.new('RGBA',(W,H),(0,0,0,0)); sd=ImageDraw.Draw(spark)
 for _ in range(70):
  x,y=random.randint(72,W-72),random.randint(72,H-72); sz=random.randint(5,13); c=random.choice([(255,255,255,150),(255,105,180,170),(196,141,255,170)])
  sd.line((x-sz,y,x+sz,y),fill=c,width=3); sd.line((x,y-sz,x,y+sz),fill=c,width=3)
 mask=Image.new('L',(W,H),0); md=ImageDraw.Draw(mask)
 md.rounded_rectangle((52,52,W-53,H-53),radius=34,fill=255)
 md.rounded_rectangle((58,126,1066,474),radius=38,fill=0)
 md.rounded_rectangle((1104,52,1521,468),radius=190,fill=0)
 md.rounded_rectangle((80,66,396,134),radius=32,fill=0)
 spark.putalpha(Image.composite(spark.getchannel('A'),Image.new('L',(W,H),0),mask))
 img.alpha_composite(spark); d=ImageDraw.Draw(img,'RGBA')
 # layer 4 frame
 d.rounded_rectangle((24,24,W-25,H-25),radius=38,outline=(230,0,103,255),width=6)
 d.rounded_rectangle((42,42,W-43,H-43),radius=30,outline=(168,85,247,190),width=3)
 # layer 5 art panel arch
 panel=(1110,58,1515,462)
 glow=Image.new('RGBA',(W,H),(0,0,0,0)); gd=ImageDraw.Draw(glow); gd.rounded_rectangle(panel,radius=185,fill=(230,0,103,110)); img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(28))); d=ImageDraw.Draw(img,'RGBA')
 d.rounded_rectangle(panel,radius=185,fill=(43,29,66,235),outline=(255,255,255,220),width=5)
 d.rounded_rectangle((1128,76,1497,444),radius=168,outline=(230,0,103,220),width=3)
 # layer 6 original art, intact inside frame
 a=art.copy(); a.thumbnail((365,385),Image.LANCZOS)
 img.alpha_composite(a,(panel[0]+(panel[2]-panel[0]-a.width)//2,panel[1]+(panel[3]-panel[1]-a.height)//2))
 d=ImageDraw.Draw(img,'RGBA')
 # layer 7 pill + kicker
 pill=(86,72,390,128); d.rounded_rectangle(pill,radius=28,fill=(230,0,103,255))
 d.text((118,86),f'REGRAS • {idx}/8',font=font(SANS,30),fill='white')
 d.text((90,148),'CRINGELÂNDIA',font=font(SANS,34),fill=(255,170,210,255))
 # layer 8 title shadow layers, fit
 size=92
 while size>48:
  f=font(SERIF,size)
  if d.textlength(title,font=f)<=960: break
  size-=4
 for dx,dy,c in [(7,7,(124,58,237,255)),(4,4,(230,0,103,255))]: d.text((88+dx,190+dy),title,font=f,fill=c)
 d.text((88,190),title,font=f,fill='white')
 d.line((92,318,610,318),fill=(230,0,103,255),width=7); d.line((622,318,760,318),fill=(168,85,247,255),width=7)
 d.text((90,342),sub,font=font(SANSB,34),fill=(235,220,255,255))
 # layer 9 footer row on the same grid: left edge x=90 (title/subtitle), right edge x=1028 (panel margin)
 d.line((90,394,1028,394),fill=(168,85,247,140),width=2)
 lg=logo.copy(); lg.thumbnail((220,56),Image.LANCZOS); img.alpha_composite(lg,(90,402))
 d=ImageDraw.Draw(img,'RGBA')
 sf=font(SANSB,28); sw=d.textlength('pyxie.com.br',font=sf)
 d.text((1028-sw,414),'pyxie.com.br',font=sf,fill=(255,255,255,210))
 img.convert('RGB').save(os.path.join(OUT,f'banner-{idx}.png'),quality=95)
print('banners ok')

# Discord-like previews with banner image inside each embed
embeds=json.load(open(os.path.join(BASE,'embeds.json'),encoding='utf-8'))['embeds']
for e,i in zip(embeds,range(1,9)): e['image']={'url':f'attachment://banner-{i}.png'}
json.dump({'embeds':embeds},open(os.path.join(BASE,'embeds.json'),'w',encoding='utf-8'),ensure_ascii=False,indent=2)
emoji=re.compile(r'[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F]')
def clean(s): return emoji.sub('',s).replace('**','').replace('`','').strip()
def wrap(draw,text,f,width):
 words=clean(text).split(); lines=[]; cur=''
 for w in words:
  t=(cur+' '+w).strip()
  if draw.textlength(t,font=f)<=width: cur=t
  else: lines.append(cur);cur=w
 if cur:lines.append(cur)
 return lines
def preview(items,start,fn):
 W=900; blocks=[]
 # measure
 tmp=Image.new('RGB',(W,100)); td=ImageDraw.Draw(tmp)
 for j,e in enumerate(items):
  h=54+250+18 # head+banner
  h+=len(wrap(td,e['title'],font(SANSB,24),740))*32+12
  h+=len(wrap(td,e['description'],font(SANSR,21),740))*29+16
  for fld in e['fields']:
   n,v=(fld['name'],fld['value']) if isinstance(fld,dict) else fld; h+=30+len(wrap(td,v,font(SANSR,21),740))*29+16
  h+=44; blocks.append(h)
 H=sum(blocks)+70
 img=Image.new('RGB',(W,H),(49,51,56)); d=ImageDraw.Draw(img); y=28
 for j,e in enumerate(items):
  idx=start+j
  d.ellipse((28,y,76,y+48),fill=(230,0,103)); d.text((43,y+8),'P',font=font(SANS,28),fill='white')
  d.text((90,y+2),'Pyxie',font=font(SANSB,22),fill=(242,243,245)); d.rounded_rectangle((168,y+5,220,y+29),radius=5,fill=(88,101,242)); d.text((176,y+7),'BOT',font=font(SANSB,15),fill='white'); d.text((232,y+7),'hoje às 09:05',font=font(SANSR,17),fill=(148,155,164))
  y+=54; ex=90; ew=760; ey=y
  d.rounded_rectangle((ex,ey,ex+ew,ey+blocks[j]-54),radius=6,fill=(43,45,49)); d.rectangle((ex,ey,ex+6,ey+blocks[j]-54),fill=(230,0,103))
  banner=Image.open(os.path.join(OUT,f'banner-{idx}.png')).convert('RGB'); banner.thumbnail((724,236)); img.paste(banner,(ex+18,ey+16)); y=ey+16+236+18
  for line in wrap(d,e['title'],font(SANSB,24),724): d.text((ex+18,y),line,font=font(SANSB,24),fill=(242,243,245));y+=32
  y+=8
  for line in wrap(d,e['description'],font(SANSR,21),724): d.text((ex+18,y),line,font=font(SANSR,21),fill=(219,222,225));y+=29
  y+=12
  for fld in e['fields']:
   n,v=(fld['name'],fld['value']) if isinstance(fld,dict) else fld
   d.text((ex+18,y),clean(n),font=font(SANSB,21),fill=(242,243,245));y+=30
   for line in wrap(d,v,font(SANSR,21),724): d.text((ex+18,y),line,font=font(SANSR,21),fill=(219,222,225));y+=29
   y+=16
  d.text((ex+18,y),clean(e['footer']['text']),font=font(SANSR,16),fill=(148,155,164)); y=ey+blocks[j]-54+28
 img.save(os.path.join(BASE,fn))
 print(fn,img.size)
preview(embeds[:3],1,'preview-1.png');preview(embeds[3:6],4,'preview-2.png');preview(embeds[6:],7,'preview-3.png')
