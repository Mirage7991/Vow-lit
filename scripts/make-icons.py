from PIL import Image, ImageDraw
def bez(p0,p1,p2,p3,n=60):
    return [tuple((1-t)**3*p0[i]+3*(1-t)**2*t*p1[i]+3*(1-t)*t*t*p2[i]+t**3*p3[i] for i in (0,1)) for t in (k/n for k in range(n+1))]
S=1024
im=Image.new("RGBA",(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((0,0,S-1,S-1),220,fill=(59,29,143,255))
pts=(bez((50,8),(62,27),(76,39),(76,58))+bez((76,58),(76,72.4),(64.4,84),(50,84))+bez((50,84),(35.6,84),(24,72.4),(24,58))
     +bez((24,58),(24,45),(33,37),(39,28))+bez((39,28),(41,37),(44,41),(49,43))+bez((49,43),(45,30),(46,19),(50,8)))
m=lambda p:(p[0]*9.4+42,p[1]*9.4+60)
d.polygon([m(p) for p in pts],fill=(255,122,69,255))
t=[m(p) for p in [(37,62),(46,71),(64,52)]]
d.line(t,fill="white",width=66,joint="curve")
for x,y in t: d.ellipse((x-33,y-33,x+33,y+33),fill="white")
im.save("resources/icon.png"); im.resize((192,192),Image.LANCZOS).save("www/icon.png")
for k,v in {"mdpi":48,"hdpi":72,"xhdpi":96,"xxhdpi":144,"xxxhdpi":192}.items():
    im.resize((v,v),Image.LANCZOS).save(f"resources/icon-{k}.png")
