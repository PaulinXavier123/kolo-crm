"""Recompose les visuels de janvier 2027 (1080 x 1080). Textes : data.py. Usage : python3 render.py [numéros, ex. 02 09] ; résultat dans out/."""
import sys,os,re,json,html
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs("out",exist_ok=True)
from data import *
av=sys.argv[1:]; DEPOT=os.path.abspath("../../..")
# Hauteur de l'ancienne carte sur chaque photo : la nouvelle doit la recouvrir.
TOP={74: 670.0, 79: 570.0, 10: 574.0, 70: 564.0, 14: 433.0, 103: 634.0, 6: 670.0, 12: 622.0, 94: 622.0, 75: 566.0, 16: 580.0, 19: 812.0, 60: 670.0, 95: 565.0, 83: 566.0, 63: 670.0, 58: 804.0, 67: 804.0, 20: 822.0, 73: 756.0, 78: 812.0, 1: 822.0, 25: 808.0, 47: 798.0, 76: 806.0, 13: 806.0, 45: 804.0, 87: 806.0}
f=lambda t:re.sub(r'(\d) (\d{3})','\\1\u00a0\\2',re.sub(r' ([:?!»])','\u00a0\\1',html.escape(t,False).replace('voulez-vous','voulez\u2011vous').replace('a-t-elle','a\u2011t\u2011elle').replace('est-elle','est\u2011elle').replace('Dites-le','Dites\u2011le').replace('faites-vous','faites\u2011vous').replace('perdez-vous','perdez\u2011vous').replace('sert-il','sert\u2011il').replace('comprend-il','comprend\u2011il'))).replace('« ','«\u00a0').replace('000 FCFA','000\u00a0FCFA')
LOGO=open(DEPOT+'/apps/web/public/brand/kolo-logo.svg').read()
CSS='''@font-face{font-family:O;src:url(file://ICI/outfit.woff2);font-weight:100 900}*{box-sizing:border-box;margin:0}body{width:1080px;height:1080px;overflow:hidden;position:relative;font-family:O;color:#0A0A0A;background:#ddd}
.p{position:absolute;inset:0;background-size:1080px 1080px;transform-origin:50% 0}.k{position:absolute;left:56px;top:56px;width:100px;height:100px;border-radius:50%;background:#fff;padding:10px}.k svg{display:block;width:80px}
.n{position:absolute;right:56px;top:56px;height:54px;padding:0 28px;border-radius:27px;background:#fff;font-weight:500;font-size:22px;letter-spacing:.08em;line-height:54px}
.c{position:absolute;left:56px;right:56px;bottom:56px;border-radius:34px;padding:40px 46px 38px}.s{font-weight:500;font-size:21px;letter-spacing:.13em;text-transform:uppercase;margin-bottom:12px}
h1{font-weight:700;font-size:48px;line-height:1.09;letter-spacing:-.03em;text-wrap:balance}.t{font-size:30px;line-height:39px;margin-top:10px;text-wrap:pretty}.sl h1{font-size:54px}.ar .t,.sl .t{text-wrap:balance}.sl .t{font-size:34px;line-height:44px;margin-top:12px}
.l{border-top:2px solid rgba(10,10,10,.16);font-size:29px;line-height:36px;padding:12px 0;display:flex;justify-content:space-between}.ls{margin-top:14px}.pr .l{font-size:31px;font-weight:500;padding:14px 0}.pr .l b{font-weight:600}
.b{display:inline-block;margin-top:24px;height:74px;line-height:74px;padding:0 38px;border-radius:37px;background:#0A0A0A;color:#fff;font-weight:600;font-size:28px}
.a{position:absolute;right:38px;bottom:38px;width:68px;height:68px;border-radius:50%;background:#0A0A0A}.a svg{position:absolute;inset:20px}.ar h1,.ar .t{padding-right:96px}'''
CSS=CSS.replace('ICI',os.getcwd().replace(' ','%20'))
AR='<div class=a><svg viewBox="0 0 28 28" width=28 fill=none stroke=#fff stroke-width=3.2 stroke-linecap=round stroke-linejoin=round><path d="M3 14h22M15 4l10 10-10 10"/></svg></div>'
def page(ph,col,s,t,b,ls,btn,num=None,arrow=0,cls=''):
    L=''.join(f'<div class=l><span>{f(x[0])}</span><b>{f(x[1])}</b></div>' if isinstance(x,tuple) else f'<div class=l>{f(x)}</div>' for x in ls); pr='pr' if ls and isinstance(ls[0],tuple) else ''
    im=f'photos/{ph}.jpg'
    return f'''<meta charset=utf8><style>{CSS}</style><div class=p style="background-image:url({chr(39)}file://{os.getcwd()}/{im}{chr(39)})"></div><div class=k>{LOGO}</div>{f'<div class=n>{num}</div>' if num else ''}<div class="c {cls} {'ar' if arrow else ''}" style="background:{col}"><div class=s>{f(s)}</div><h1>{f(t)}</h1>{f'<p class=t>{f(b)}</p>' if b else ''}{f'<div class="ls {pr}">{L}</div>' if ls else ''}{f'<div class=b>{f(btn)}</div>' if btn else ''}{AR if arrow else ''}</div>'''
J=[]
for n,(ph,col,s,t,b,ls,btn) in V.items(): J.append((f'{n:02d}.jpg',ph,page(ph,col,s,t,b,ls,btn)))
for n,(s0,sl) in C.items():
    k=len(sl)
    for i,x in enumerate(sl):
        last=i==k-1; J.append((f'{n:02d}.jpg' if i==0 else f'{n:02d}-{i+1}.jpg',x[0],page(x[0],L if i==0 else (M if last else (L if x[0] in (67,83,45) else W)),x[3] if len(x)>3 else s0,x[1],x[2],[],WA if last else None,f'0{i+1} / 0{k}',not last,'' if i==0 else 'sl')))
if av: J=[j for j in J if j[0].split('.')[0].split('-')[0] in av]
json.dump([dict(name=a,h=c,old=TOP.get(b,0)) for a,b,c in J],open('jobs.json','w'))
import subprocess; subprocess.run(['node','shot.js'],check=True)
