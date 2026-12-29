"""feuilles.py : images des icônes 3D -> medias/ico3/<nom>.webp (5 x 5 images de 480 px) + liste.json"""
import glob,os,json;from PIL import Image
I='/tmp/claude-0/s/628525520403/scratchpad/bl/ic/';M=os.path.dirname(os.path.abspath(__file__))+'/../medias/ico3/'
for k in glob.glob(I+'*.ok'):
    n=os.path.basename(k)[:-3];o=M+n+'.webp'
    if os.path.exists(o):continue
    s=Image.new('RGBA',(2400,2400))
    for i in range(25):s.paste(Image.open(f'{I}{n}{i:02d}.png'),(i%5*480,i//5*480))
    s.save(o,quality=90,method=4)
json.dump(sorted(os.path.basename(x)[:-5] for x in glob.glob(M+'*.webp')),open(M+'liste.json','w'));print(open(M+'liste.json').read())
