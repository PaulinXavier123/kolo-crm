"""Moyenne les sous-images en lumière linéaire, puis encode."""
import sys,struct,subprocess,numpy as np,cv2
cv2.setNumThreads(1);so,W,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3])
lin=((np.arange(256)/255)**2.2*65535/13).astype(np.uint16)
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r','60','-i','-','-vf','scale=out_range=tv:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','11','-g','30','-threads','2','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',so],stdin=subprocess.PIPE)
I=sys.stdin.buffer;inv={}
while True:
    h=I.read(4)
    if len(h)<4:break
    n=struct.unpack('<I',h)[0];s=None
    for _ in range(n):
        k=struct.unpack('<I',I.read(4))[0];im=cv2.imdecode(np.frombuffer(I.read(k),np.uint8),1)
        if n>1:im=cv2.LUT(im,lin);s=im if s is None else cv2.add(s,im)
        else:s=im
    if n>1:
        if n not in inv:m=lin[255]*n;inv[n]=(np.clip((np.arange(65536)/m),0,1)**(1/2.2)*255+.5).astype(np.uint8)
        s=inv[n][s]
    ff.stdin.write(s.tobytes())
ff.stdin.close();sys.exit(ff.wait())
