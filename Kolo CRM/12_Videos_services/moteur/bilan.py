"""bilan.py <film…> : durée estimée par phrase"""
import sys,re,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from debit import syl
I=dict(question=(.98,.42),complice=(.97,.34),elan=(1.04,.3),constat=(.98,.34),deception=(.92,.5),grave=(.88,.58),revelation=(.94,.46),kolo=(.97,.36),etape=(1,.34),trouvaille=(.95,.48),haleine=(1,.42),suspense=(.95,.36),joie=(.97,.55),vous=(.93,.4),pose=(.92,.46),lien=(.95,.1))
C=float(os.environ.get('C','5.0'));G=float(os.environ.get('G','.8'))
for f in sys.argv[1:]:
    T=0;o=[]
    for k,l in enumerate([l for l in open(f'films/{f}/script.txt').read().split('\n') if l.strip()][1:]):
        b,i,t=l.split(';',2);u=re.sub(r'\{[^}]*\}','',t);n=re.sub('[*|]','',u);d=syl(n)/C/I[i.strip()][0]*1.07+I[i.strip()][1]*G+.02
        if not b.startswith('#'):T+=d
        o.append(f'{k:2}{"#" if b[0]=="#" else " "}{d:4.1f} {re.sub(" +"," ",n)}')
    print(f'== {f} {T:.1f}');
    if '-v' in os.environ.get('V',''):print('\n'.join(o))
