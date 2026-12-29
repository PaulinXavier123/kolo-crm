"""noir.py <mp4> : repère les taches de noir pur (défaut de transition du navigateur)"""
import sys,subprocess as sp,numpy as np
w,h,f=108,192,12;b=sp.run(['ffmpeg','-v','error','-i',sys.argv[1],'-vf',f'fps={f},scale={w}:{h}:flags=neighbor','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout
a=np.frombuffer(b,'u1').reshape(-1,h,w,3);n=(a.max(3)<6).reshape(len(a),-1).mean(1);L=[(round(i/f,2),round(float(x)*100,1)) for i,x in enumerate(n) if x>.02];print('NOIR',L[:14] if L else 'aucun')
