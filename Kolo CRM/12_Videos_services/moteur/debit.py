"""débit : syllabes françaises et temps de parole hors silences"""
import re,sys,json,soundfile as sf,numpy as np
def syl(t):
    t=t.lower().replace('’',"'");n=0
    for w in re.findall(r"[a-zàâäéèêëîïôöùûüçœæ'\-0-9]+",t):
        w=w.replace('qu','k').replace('gu','g');v=re.findall(r'(?:[aâàeéèêëiîïoôöuùûüyœæ])+',w);k=len(v)
        if len(v)>1 and re.search(r'[^aâàéèêëiîïoôöuùûüy](e|es|ent)$',w):k-=1
        n+=max(1,k)
    return n
def parole(x,sr):
    e=np.sqrt(np.convolve(x**2,np.ones(int(.02*sr))/int(.02*sr),'same'));a=e>.05*np.percentile(e,98)
    # comble les trous < 0,18 s
    i=np.flatnonzero(np.diff(np.r_[0,a,0]));s=i.reshape(-1,2).tolist();o=[]
    for p,q in s:
        if o and p-o[-1][1]<.18*sr:o[-1][1]=q
        else:o.append([p,q])
    return sum(q-p for p,q in o)/sr
