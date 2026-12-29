"""couches.py : sépare le sujet du décor (u2net_human_seg) -> medias/25d/<nom>-av.webp (sujet détouré) et -ar.jpg (décor reconstruit)"""
import sys,os,cv2,numpy as np,onnxruntime as ort
M='/home/user/kolo-videos/medias/';os.makedirs(M+'25d',exist_ok=True);so=ort.SessionOptions();so.intra_op_num_threads=2
S=ort.InferenceSession('seg/hs.onnx',so,providers=['CPUExecutionProvider'])
for p in sys.argv[1:]:
    im=cv2.imread(M+p);h,w=im.shape[:2];x=cv2.resize(im,(320,320),interpolation=cv2.INTER_AREA)[:,:,::-1].astype('f4');x=x/x.max();x=(x-[.485,.456,.406])/[.229,.224,.225]
    m=S.run(None,{S.get_inputs()[0].name:x.transpose(2,0,1)[None].astype('f4')})[0][0,0];m=(m-m.min())/(m.max()-m.min());m=cv2.resize(m.astype('f4'),(w,h),interpolation=cv2.INTER_CUBIC).clip(0,1)
    # affinage du bord par grabCut puis filtre guidé
    g=np.where(m>.95,cv2.GC_FGD,np.where(m>.5,cv2.GC_PR_FGD,np.where(m>.05,cv2.GC_PR_BGD,cv2.GC_BGD))).astype('u1');cv2.grabCut(im,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK);b=((g==1)|(g==3)).astype('f4')
    I=im[:,:,::-1].astype('f4').mean(2)/255;r=max(4,w//260);bx=lambda a:cv2.boxFilter(a,-1,(2*r+1,)*2);mi,mp=bx(I),bx(b);a_=(bx(I*b)-mi*mp)/(bx(I*I)-mi*mi+1e-4);A=(bx(a_)*I+bx(mp-a_*mi)).clip(0,1);A=((A-.12)/.8).clip(0,1)
    k=max(9,w//70)|1;big=cv2.dilate((A>.02).astype('u1'),np.ones((k,k),'u1'));f=8;s=cv2.resize(im,(w//f,h//f),interpolation=cv2.INTER_AREA);ms=cv2.resize(big,(w//f,h//f),interpolation=cv2.INTER_NEAREST);ip=cv2.inpaint(s,ms,5,cv2.INPAINT_TELEA);ip=cv2.GaussianBlur(ip,(0,0),4);ip=cv2.resize(ip,(w,h),interpolation=cv2.INTER_CUBIC);q=cv2.GaussianBlur(big.astype('f4'),(0,0),k/3)[...,None];ar=im*(1-q)+ip*q
    n=M+'25d/'+p.replace('/','_').rsplit('.',1)[0];cv2.imwrite(n+'-ar.jpg',ar.astype('u1'),[1,90])
    # couleur du bord nettoyée du décor
    fg=im.astype('f4');e=A[...,None];fg=np.where(e>.05,(fg-ar*(1-e))/np.maximum(e,.05),fg).clip(0,255);cv2.imwrite(n+'-av.webp',np.dstack([fg,A*255]).astype('u1'),[cv2.IMWRITE_WEBP_QUALITY,92]);print(n,w,h,round(float(A.mean()),2))
