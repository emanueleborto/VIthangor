from PIL import Image; import os, sys
O='out/'; D='../src/assets/arte/'
def w(src,dst,size=None,q=84,crop=None,trim=False):
    im=Image.open(O+src).convert('RGBA' if trim or 's_' in src or 'r_' in src else 'RGB')
    if crop: im=im.crop(crop)
    if trim:
        b=im.getchannel('A').point(lambda a:255 if a>8 else 0).getbbox(); im=im.crop(b); s=max(im.size); c=Image.new('RGBA',(s,s)); c.paste(im,((s-im.size[0])//2,(s-im.size[1])//2)); im=c
    if size: im=im.resize(size if isinstance(size,tuple) else (size,round(size*im.size[1]/im.size[0])),Image.LANCZOS)
    im.save(D+dst,'WEBP',quality=q,method=6,alpha_quality=90); print(dst,im.size,os.path.getsize(D+dst)//1024,'KB')
w('s_figura.png','figura.webp'); w('s_basamento.png','basamento.webp',900)
for k in ('volto','anziano','mercante','guerriero','devoto'): w(f's_busto_{k}.png',f'busto-{k}.webp',420)
for k in ('anziano','mercante','guerriero','devoto'): w(f's_maschera_{k}.png',f'maschera-{k}.webp',200,trim=True)
for k in ('dado','chiavi','armi','amuleto','zaino','fuoco','tomo','scalpello'): w(f'r_{k}.png',f'{k}.webp',360,trim=True)
if os.path.exists(O+'hall_senza.png'): w('hall_senza.png','sala.webp',q=80); w('hall_senza.png','sala-piccola.webp',1240,q=76)

for k in ('anziano','mercante','guerriero','devoto'): w(f's_figura_{k}.png',f'figura-{k}.webp')
