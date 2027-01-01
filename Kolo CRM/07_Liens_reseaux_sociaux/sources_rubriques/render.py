"""Rubriques du matin (1080 x 1350). Textes : textes.py. Usage : python3 render.py ; visuels et publications.json dans apps/web/public/calendrier/rubriques/."""
import os, sys, json, datetime, html, subprocess
ICI = os.path.dirname(os.path.abspath(__file__)); os.chdir(ICI); sys.path.insert(0, ICI)
from textes import R
DEPOT = os.path.abspath('../../..'); OUT = f'{DEPOT}/apps/web/public/calendrier/rubriques'; os.makedirs(OUT, exist_ok=True)
PH = '../sources_visuels_janvier_2027/photos'
LOGO = open(f'{DEPOT}/apps/web/public/brand/kolo-logo.svg').read()
INK, W = '#17181C', '#FFFFFF'
# (fond étiquette, texte étiquette, fond encadré, texte encadré, bordure)
STY = {'lun': ('#E4E8F6', INK, '#E4E8F6', INK, 0), 'mar': ('#F1E5E9', INK, '#F1E5E9', INK, 0), 'mer': ('#DCEBE4', INK, '#DCEBE4', INK, 0),
       'jeu': ('#EEF0F3', INK, '#EEF0F3', INK, 0), 'ven': (INK, W, INK, W, 0), 'sam': (W, INK, W, INK, 1), 'dim': (INK, W, W, INK, 1)}
JOUR = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim']; NOMJ = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']
MOISN = {1: 'janvier', 2: 'février'}
# Photos dont le haut est net (les autres portent l'ancienne carte en bas) ; valeur = position verticale du cadrage.
POOL = [(1600880292203, 30), (73, 20), (19, 30), (12, 0), (1556761175, 30), (45, 30), (1573497019940, 30), (20, 30), (1552664730, 30), (13, 30), (1441986300917, 30), (94, 0),
        (25, 30), (58, 30), (1517248135467, 30), (47, 30), (103, 0), (87, 30), (1, 30), (6, 0), (60, 0), (74, 0), (76, 30), (78, 30), (63, 0)]
FORCE = {('lun', 0): (1600880292203, 30), ('mer', 0): (19, 30)}   # les deux maquettes validées
PAGE = {'strategie-de-marque': 'Stratégie de marque', 'identite-de-marque': 'Identité de marque', 'offre-essentiel': 'Offre Essentiel', 'offre-croissance': 'Offre Croissance',
        'offre-sur-mesure': 'Offre sur mesure', 'nos-offres': 'Nos offres', 'site-vitrine': 'Site vitrine', 'audit-digital-complet': 'Audit digital complet', 'audit-offert': 'Audit gratuit (10 places)'}
CIBLE = {'lun': 'Dirigeants qui prennent des décisions de développement', 'mar': 'Entrepreneurs et PME qui veulent une marque reconnaissable', 'mer': 'Responsables marketing et entrepreneurs qui investissent en communication',
         'jeu': 'Dirigeants et commerciaux qui cherchent plus de clients', 'ven': 'Dirigeants attentifs à leur image et à leur réputation', 'sam': 'Entrepreneurs qui veulent faire le point sur leur marque', 'dim': 'Dirigeants et entrepreneurs'}
f = lambda t: html.escape(t, False).replace(' :', '\u00a0:').replace(' ?', '\u00a0?').replace('« ', '«\u00a0').replace(' »', '\u00a0»')
CSS = '''@font-face{font-family:O;src:url(file://FONT);font-weight:100 900}*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;overflow:hidden;font-family:O;color:#0A0A0A;background:#fff;position:relative}
.ph{position:absolute;left:48px;right:48px;top:48px;height:560px;border-radius:34px;background-size:cover}
.k{position:absolute;left:80px;top:80px;width:92px;height:92px;border-radius:50%;background:#fff;padding:9px}.k svg{display:block;width:74px}
.n{position:absolute;right:80px;top:80px;height:52px;padding:0 26px;border-radius:26px;background:#fff;font-weight:500;font-size:21px;letter-spacing:.1em;line-height:52px;text-transform:uppercase}
.tag{position:absolute;left:80px;top:548px;height:60px;line-height:56px;padding:0 30px;border-radius:30px;font-weight:600;font-size:21px;letter-spacing:.16em;text-transform:uppercase;border:2px solid transparent}
.body{position:absolute;left:80px;right:80px;top:636px;bottom:118px;display:flex;flex-direction:column;justify-content:center}
h1{font-weight:700;font-size:62px;line-height:1.06;letter-spacing:-.035em;text-wrap:balance}
.lead{font-size:29px;line-height:38px;margin-top:18px;color:#3a3b40;text-wrap:pretty}
.box{margin-top:30px;border-radius:26px;padding:22px 34px;border:2px solid transparent}
.l{display:flex;gap:22px;align-items:baseline;font-size:27px;line-height:34px;padding:12px 0}.l+.l{border-top:2px solid currentColor;border-top-color:rgba(127,127,127,.28)}
.l b{font-weight:600;font-size:22px;letter-spacing:.08em;min-width:34px}
.ft{position:absolute;left:80px;right:80px;bottom:52px;display:flex;justify-content:space-between;font-size:22px;letter-spacing:.02em;border-top:2px solid #0A0A0A;padding-top:18px}.ft b{font-weight:600}'''.replace('FONT', os.path.abspath('../sources_visuels_janvier_2027/outfit.woff2').replace(' ', '%20'))
def page(e, k, num, ph):
    tb, tf, bb, bf, bd = STY[k]; titre, lead, pistes = e[0], (e[8] if len(e) > 8 else e[1]), e[2]
    L = ''.join(f'<div class=l><b>0{i+1}</b><span>{f(x)}</span></div>' for i, x in enumerate(pistes))
    bord = lambda c: f'border-color:{INK};' if bd else ''
    img = 'file://' + os.path.abspath(f'{PH}/{ph[0]}.jpg').replace(' ', '%20')
    return f'''<meta charset=utf8><style>{CSS}</style><div class=ph style="background-image:url('{img}');background-position:50% {ph[1]}%"></div><div class=k>{LOGO}</div><div class=n>{num}</div>
<div class=tag style="background:{tb};color:{tf};{bord(0) if k == 'sam' else ''}">{f(R[k][0])}</div><div class=body><h1>{f(titre)}</h1><p class=lead>{f(lead)}</p><div class=box style="background:{bb};color:{bf};{bord(0)}">{L}</div></div>
<div class=ft><b>kolobrandstudio.com</b><span>Votre marque, visible et rentable.</span></div>'''
jobs, pubs, used, pi = [], [], {}, 0
d0 = datetime.date(2027, 1, 2)
for i in range(49):
    d = d0 + datetime.timedelta(days=i); k = JOUR[d.weekday()]; rang = sum(1 for x in pubs if x['_k'] == k); e = R[k][2][rang]
    ph = FORCE.get((k, rang))
    while ph is None:
        c = POOL[pi % len(POOL)]; pi += 1
        if c[0] not in [v for (kk, rr), v in FORCE.items() for v in [v[0]]] or i > 20:
            if i - used.get(c[0], -99) > 14: ph = c
    used[ph[0]] = i
    num = f'{NOMJ[d.weekday()]} · N°\u00a00{rang + 1}'
    cap = (f"{R[k][0]} · N° 0{rang + 1}\n\n{e[0]}\n\n{e[3]}\n\n{e[4]}\n\n{e[1]}\n" + '\n'.join(f'{j + 1}. {x}' for j, x in enumerate(e[2])) +
           f"\n\n{e[5]}\n\nAudit gratuit en {MOISN[d.month]} : 10 places, pour les 10 premières entreprises qui écrivent AUDIT sur WhatsApp.\n\nVotre marque, visible et rentable.\n\n{e[6]} #Abidjan #CoteDIvoire #KoloBrandStudio")
    nom = f'{i + 1:02d}.jpg'; jobs.append(dict(name=f'{OUT}/{nom}', h=page(e, k, num, ph)))
    pubs.append(dict(n=i + 1, date=d.strftime('%d/%m/%Y'), jour=NOMJ[d.weekday()], heure='07h00', format='Visuel portrait 4:5', plateformes='Instagram, Facebook, LinkedIn',
                     etape=R[k][1], cible=CIBLE[k], message=R[k][0], hook=e[0], cta='Écrire AUDIT sur WhatsApp ou cliquer sur le lien (en bio sur Instagram)',
                     legende=cap, kpi='Messages et demandes d’audit reçus après la publication', audit=True, page=e[7], pageNom=PAGE[e[7]], img=f'calendrier/rubriques/{nom}', slides=1, corrige=None, _k=k, photo=ph[0]))
for p in pubs: p.pop('_k')
json.dump(jobs, open('jobs.json', 'w'))
subprocess.run(['node', 'shot.js'], check=True)
open(f'{OUT}/publications.json', 'w').write(json.dumps({'mois': 'Rubriques du matin', 'publications': pubs}, ensure_ascii=False, indent=1))
print(len(pubs), 'publications')
