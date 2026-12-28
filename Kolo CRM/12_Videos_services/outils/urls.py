"""urls.py : ressort du journal de session les liens Stock obtenus ; sortie « id.ext url » (dernier lien par id), ids en arguments"""
import sys,re,glob
s=open('/root/.claude/projects/-home-user/3cff52bb-cd09-55f7-ad02-0cacf6163df3.jsonl',errors='ignore').read().replace('\\\\u0026','&').replace('\\u0026','&')
D={}
for u in re.findall(r'https://[^"\\ ]+?AdobeStock_\d+[^"\\ ]*',s):
    i=re.search(r'AdobeStock_(\d+)',u).group(1);D[i]=u
for i in sys.argv[1:]:
    u=D.get(i);print(i+('.mov' if u and 'video' in u.split('?')[0] else '.jpg'),u) if u else print('ABSENT',i,file=sys.stderr)
