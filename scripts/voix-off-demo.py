# Voix off de la vidéo de démo : synthèse française hors ligne (kokoro-onnx, voix ff_siwis), modèles téléchargés depuis les versions GitHub de thewh1teagle/kokoro-onnx (model-files-v1.0).
# Usage : python scripts/voix-off-demo.py (dans le dossier des modèles), puis ffmpeg pour assembler voix.wav et la vidéo.
import soundfile as sf, numpy as np, json
from kokoro_onnx import Kokoro
k = Kokoro("kokoro-v1.0.int8.onnx", "voices-v1.0.bin")
# (début souhaité en secondes, texte prononcé)
SEG = [
 (0.6, "Kolo, C R M. Une journée chez Kolo Brènde Stoudio, de la demande au client fidèle."),
 (5.0, "Vous vous connectez à votre espace sécurisé."),
 (8.5, "Le tableau de bord résume vos contacts, vos opportunités, vos campagnes et les tâches du jour."),
 (15.5, "Un prospect, Koffi, clique sur le lien de l'Offre Essentiel partagé sur vos réseaux. Il découvre l'offre, le prix et la méthode. Puis il remplit le formulaire de demande, en trente secondes."),
 (36.5, "Le C R M fait la suite tout seul. Koffi reçoit un e-mail de confirmation dans la minute, et vous, une notification. Sa fiche est créée, avec une opportunité, et une tâche : lui écrire sur Ouatsape sous deux heures."),
 (53.5, "Chaque offre a son scénario de relances, du premier au septième jour. Il s'arrête dès que le prospect devient client."),
 (62.5, "Dans la boîte de réception, vous répondez avec l'un des vingt-cinq modèles prêts. Le prénom du client s'insère seul."),
 (70.5, "L'opportunité de Koffi est déjà dans le pipeline."),
 (75.0, "Pour le devis, vous choisissez l'offre dans le catalogue : son prix s'ajoute en un clic. Trois mois d'engagement, T V A à dix-huit pour cent. Le total se calcule seul, et l'aperçu est prêt à envoyer."),
 (97.5, "Koffi paie par Ouève. Vous enregistrez le paiement reçu, avec sa référence."),
 (107.5, "Le C R M le remercie, passe le devis en accepté, et crédite ses points de fidélité. Koffi entre au palier Argent du Club Partenaires. La page Club Kolo lui explique comment gagner, et utiliser ses points."),
 (122.5, "Côté communication : le calendrier éditorial, les liens pour chaque réseau, et les campagnes de promotion sont prêts."),
 (135.5, "Et vous pilotez tout, avec les analyses et les intégrations."),
 (140.3, "Kolo Brènde Stoudio. Votre marque, visible et rentable."),
]
sr = 24000; clips = []
for t, txt in SEG:
    s, sr = k.create(txt, voice="ff_siwis", speed=1.0, lang="fr-fr")
    clips.append((t, s))
cur = 0.0; plan = []
for i, (t, s) in enumerate(clips):
    st = max(t, cur + 0.25); d = len(s) / sr; plan.append((st, d)); cur = st + d
    print(f"{i:2d} voulu {t:6.1f}  début {st:6.1f}  durée {d:5.1f}  fin {cur:6.1f}" + ("   <-- décalé" if st > t + 0.3 else ""))
total = max(cur + 0.5, 144.0)
out = np.zeros(int(total * sr), dtype=np.float32)
for (st, d), (t, s) in zip(plan, clips):
    a = int(st * sr); out[a:a + len(s)] += s
sf.write("voix.wav", out, sr); print("total", total)
