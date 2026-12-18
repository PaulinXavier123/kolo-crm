# Usage : dans un dossier contenant fr_FR-tom-medium.onnx (+ .json, voix Piper, huggingface.co/rhasspy/piper-voices) et un venv avec piper-tts : python voix-off-demo.py
# Voix off masculine (piper fr_FR-tom-medium), calée sur les chapitres de la vidéo de démo.
import subprocess, json, sys, wave, numpy as np, soundfile as sf
MODEL = sys.argv[1] if len(sys.argv) > 1 else 'fr_FR-tom-medium.onnx'
SPK = sys.argv[2] if len(sys.argv) > 2 else None
# (début à l'écran, fin disponible, texte prononcé : orthographe adaptée à la synthèse)
SEG = [
 (0.4, 8.0, "Voici Kolo, cé-erre-aime, l'outil qui fait tourner Kolo Brènde Studio. Je me connecte, et je vous montre comment il travaille."),
 (8.3, 15.0, "Dès l'accueil, je vois tout : mes contacts, mes opportunités, mes campagnes, et les tâches du jour."),
 (15.3, 36.0, "Maintenant, mettons-nous à la place d'un prospect. Koffi voit ma publication sur Facebook, et clique sur le lien de l'Offre Essentiel. Il découvre ce qui est inclus, et le prix : deux cent cinquante mille francs par mois. Ça l'intéresse. Il remplit le formulaire : nom, i-mèl, téléphone, entreprise. Trente secondes, c'est envoyé."),
 (36.3, 53.0, "Et là, c'est le CRM qui prend le relais. Koffi reçoit son i-mèl de confirmation dans la minute. Moi, je reçois une notification. Sa fiche est déjà créée, avec l'opportunité, et une tâche urgente : lui écrire sur Ouattsappe dans les deux heures. Rien ne se perd."),
 (53.3, 62.0, "Derrière, chaque offre a son scénario de relances : premier jour, deuxième, quatrième, septième. Dès que Koffi signe, les relances s'arrêtent."),
 (62.3, 70.0, "Quand un client m'écrit sur Ouattsappe, je réponds avec un de mes vingt-cinq modèles. Le prénom se met tout seul."),
 (70.2, 74.0, "Dans le païpe-laïne, l'affaire de Koffi est déjà là."),
 (74.3, 97.0, "Koffi veut avancer. Je prépare son devis. Je choisis l'Offre Essentiel dans mon catalogue : le prix arrive tout seul. Je mets trois mois d'engagement. La TVA à dix-huit pour cent est calculée, le total aussi. J'enregistre, et j'ai mon devis propre, prêt à envoyer. Pas de calculatrice, pas de fichier Oueurde."),
 (97.3, 107.0, "Koffi règle par Wave. J'enregistre le paiement reçu, avec la référence de la transaction. Un clic, c'est confirmé."),
 (107.3, 122.0, "Et regardez la suite : le CRM le remercie, passe le devis en accepté, et lui crédite huit cent quatre-vingt-cinq points de fidélité. Koffi passe au palier Argent du Club Partenaires. La page Club Kolo lui explique comment utiliser ses points."),
 (122.3, 135.0, "Pour ma communication, tout est prêt aussi : le calendrier éditorial du mois, les liens pour chaque réseau, et mes campagnes de promotion, que je lance quand je veux."),
 (135.3, 140.0, "Et je pilote l'ensemble : chiffres, conversions, intégrations."),
 (140.3, 144.3, "Kolo, cé-erre-aime. Votre marque, visible et rentable."),
]
SR = 22050
def synth(text, ls, i):
    out = f'seg{i:02d}.wav'
    cmd = ['./venv/bin/piper', '-m', MODEL, '-f', out, '--length-scale', str(ls), '--noise-scale', '0.6', '--noise-w-scale', '0.85', '--sentence-silence', '0.12']
    if SPK: cmd += ['-s', SPK]
    subprocess.run(cmd, input=text.encode(), check=True, capture_output=True)
    a, sr = sf.read(out, dtype='float32'); 
    # retire les silences de début et de fin
    nz = np.where(np.abs(a) > 0.01)[0]; a = a[max(0, nz[0] - 200): nz[-1] + 1200]
    return a, sr
plan = []; cur = 0.0
for i, (st, end, txt) in enumerate(SEG):
    ls = 0.9
    a, SR = synth(txt, ls, i)
    room = end - max(st, cur) - 0.2
    while len(a) / SR > room and ls > 0.78:
        ls = round(ls - 0.03, 2); a, SR = synth(txt, ls, i)
    start = max(st, cur + 0.15); d = len(a) / SR; cur = start + d
    plan.append((start, a)); print(f'{i:2d} début {start:6.1f} durée {d:5.1f} fin {cur:6.1f} / {end:6.1f} vitesse {ls}' + ('  DÉBORDE' if cur > end + 0.1 else ''))
out = np.zeros(int(144.6 * SR), dtype=np.float32)
for start, a in plan:
    s = int(start * SR); out[s:s + len(a)] += a[: len(out) - s]
sf.write('voix_homme.wav', out, SR)
