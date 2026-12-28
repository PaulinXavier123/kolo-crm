"""publier.py n [n…] : copie le film fini dans le dépôt et le site du CRM, met à jour publications.json, prépare le SQL de programmation."""
import sys,json,subprocess as sp,datetime as D,os,shutil
from catalogue import CAT,NOM
D0='/home/user/kolo-crm/apps/web/public/';D1='/tmp/claude-0/s/628525520403/scratchpad/ghp/';R='calendrier/videos-services/';F='/home/user/kolo-videos/films/'
J=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];APP='https://paulinxavier123.github.io/kolo-crm'
WS="'028d2176-05db-4dbb-8ae6-01a018e62a98'"
def heure(d): # images : 12h30 en semaine, 18h30 le week-end, 10h00 le 1er janvier
    if d<D.date(2027,1,1) or d.weekday()>=5: return (12,30)
    return (18,30)
def entree(n):
    f,slug,v,page,_,cible,msg,acc,his,blo,intro,et,q,tags=CAT[n];d=D.date(2026,12,28)+D.timedelta(n);h=heure(d)
    leg=f"{acc}\n\n{his}\n\n{blo}\n\n{intro}\n"+"\n".join(f"{i+1}. {x}" for i,x in enumerate(et))+f"\n\nEt vous ? {q}\n\nCliquez sur le lien, on en parle ensemble.\n\n(Histoire imaginée pour l'exemple.)\n\n{tags} #Abidjan #CoteDIvoire #KoloBrandStudio"
    assert len(leg)+leg.count('\n')+20<2200,(n,len(leg))
    b=f"{R}{n:02d}-{slug}-v{v}"
    return dict(n=n,date=d.strftime('%d/%m/%Y'),jour=J[d.weekday()],heure=f"{h[0]}h{h[1]:02d}",format="Vidéo verticale 9:16",plateformes="Instagram, Facebook, LinkedIn",etape="Convertir",cible=cible,message=msg,hook=acc,cta="Cliquer sur le lien (en bio sur Instagram, dans la légende ailleurs)",legende=leg,kpi="Clics vers la page "+NOM[page]+" et demandes reçues",audit=False,page=page,pageNom=NOM[page],img=b+'.jpg',video=b+'.mp4',slides=1,corrige=None),d,h
if __name__=='__main__':
    es=[]
    for n in map(int,sys.argv[1:]):
        e,d,h=entree(n);f,_,_,_,ta=CAT[n][:5];src=f"{F}{f}/{f}.mp4";assert os.path.exists(f"{F}{f}/rendu-ok"),f
        for base in (D0,D1):
            for x in os.listdir(base+R):
                if x.startswith(f"{n:02d}-") and base+R+x not in (base+e['img'],base+e['video']): os.remove(base+R+x)
            shutil.copy(src,base+e['video'])
        sp.run(['ffmpeg','-v','error','-y','-ss',str(ta),'-i',src,'-frames:v','1','-q:v','3',D0+e['img']],check=True);shutil.copy(D0+e['img'],D1+e['img']);es.append((e,d,h))
    for base in (D0,D1):
        p=base+R+'publications.json';j=json.load(open(p));ns={e['n'] for e,_,_ in es}
        j['publications']=sorted([x for x in j['publications'] if x['n'] not in ns]+[e for e,_,_ in es],key=lambda x:x['n']);json.dump(j,open(p,'w'),ensure_ascii=False,indent=1)
    lit=lambda s:"$k$"+s+"$k$"
    vals=[]
    for e,d,h in es: vals.append(f"({e['n']},'{d} {h[0]:02d}:{h[1]:02d}:00+00'::timestamptz,{lit(e['hook'])},{lit(e['legende'])},'{e['page']}','{e['video']}','{e['img']}')")
    sql=f"""with v(n,at,titre,leg,page,video,img) as (values {','.join(vals)}),
p as (insert into social_posts (workspace_id,source,source_ref,scheduled_at,title,caption,page,audit,networks,images,images_expected,validated_by,validated_at)
 select {WS}::uuid,'calendrier:videos-services',n::text,at,titre,leg,page,false,array['facebook','instagram','linkedin'],jsonb_build_array(jsonb_build_object('kind','video','path',video,'poster',img)),1,'582dad0e-ddc5-47c9-9ba8-7fc2e9a803d0'::uuid,now() from v
 on conflict (workspace_id,source,source_ref) do nothing returning id,workspace_id,caption,page,scheduled_at,source_ref),
t as (insert into social_targets (workspace_id,post_id,network,body,account,run_at)
 select p.workspace_id,p.id,a.network,p.caption||E'\\n\\n'||case when a.network='instagram' then 'Lien en bio.' else '{APP}/p/'||p.page||'/?utm_source='||a.network end,
 jsonb_build_object('route',a.route,'network',a.network,'externalId',a.external_id,'orgId',a.org_id,'name',a.name,'handle',a.handle,'url',a.url,'avatar',a.avatar,'blocked',null),p.scheduled_at
 from p join social_accounts a on a.workspace_id=p.workspace_id and a.network in ('facebook','instagram','linkedin') returning post_id,network,run_at,account->>'name' compte)
select p.source_ref,t.network,t.run_at,t.compte from t join p on p.id=t.post_id order by 1,2;"""
    open('programmer.sql','w').write(sql);print([ (e['n'],e['date'],e['heure'],os.path.getsize(D0+e['video'])//1000000) for e,_,_ in es])
