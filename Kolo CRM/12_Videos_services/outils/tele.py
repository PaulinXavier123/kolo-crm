"""tele.py <dossier medias> : lit « nom url » sur stdin, télécharge, planche vig/<dossier>.jpg"""
import sys,os,subprocess,concurrent.futures as c
from PIL import Image
d='/home/user/kolo-videos/medias/'+sys.argv[1];os.makedirs(d,exist_ok=True);V='/tmp/claude-0/s/628525520403/scratchpad/sv/vig/'
def g(l):
    n,u=l.split(None,1);r=subprocess.run(['curl','-s','-m','90','-o',f'{d}/{n}','-w','%{http_code} %{size_download}',u.strip()],capture_output=True,text=True).stdout
    t=V+n+'.jpg'
    if n.endswith('.mov'):
        p=subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height,r_frame_rate:format=duration','-of','csv=p=0',f'{d}/{n}'],capture_output=True,text=True).stdout.split();r+=' '+' '.join(p);D=float(p[-1])
        subprocess.run(['ffmpeg','-v','error','-y','-i',f'{d}/{n}','-vf',f'fps={6/D},scale=-2:260,tile=6x1','-frames:v','1',t])
    else:subprocess.run(['ffmpeg','-v','error','-y','-i',f'{d}/{n}','-vf','scale=-2:260','-frames:v','1',t])
    return n,r,t
with c.ThreadPoolExecutor(4) as e:R=list(e.map(g,[l for l in sys.stdin.read().split('\n') if l.strip()]))
x=y=0;W=1500;o=Image.new('RGB',(W,2600),'white')
for n,r,t in R:
    i=Image.open(t)
    if i.width>W:i=i.resize((W,int(i.height*W/i.width)))
    if x+i.width>W:x=0;y+=265
    o.paste(i,(x,y));x+=i.width+6;print(n,r,f'({x-i.width},{y})')
o.crop((0,0,W,y+262)).save(V+'planche-'+sys.argv[1]+'.jpg')
