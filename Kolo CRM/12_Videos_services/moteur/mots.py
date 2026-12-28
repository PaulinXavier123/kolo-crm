"""mots.py <dossier> <préfixe> : reconnaît les mots de chaque prise -> mots-<préfixe>.json (gardés si déjà faits)"""
import sys,os,json,glob,numpy as np,soundfile as sf,sherpa_onnx as so
d,p=sys.argv[1:3];F=f'{d}/mots-{p}.json';J=json.load(open(F)) if os.path.exists(F) else {}
P=os.environ.get('ASR','/tmp/claude-0/s/628525520403/scratchpad/tts/asr/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8')+'/';R=so.OfflineRecognizer.from_transducer(encoder=P+'encoder.int8.onnx',decoder=P+'decoder.int8.onnx',joiner=P+'joiner.int8.onnx',tokens=P+'tokens.txt',model_type='nemo_transducer',num_threads=2)
for f in sorted(glob.glob(f'{d}/{p}-*.wav')):
    c=os.path.basename(f)[len(p)+1:-4]
    if c in J:continue
    x,sr=sf.read(f,dtype='float32');s=R.create_stream();s.accept_waveform(sr,np.r_[np.zeros(sr//5,'f4'),x,np.zeros(sr//4,'f4')]);R.decode_stream(s);w=[]
    for k,t in zip(s.result.tokens,s.result.timestamps):
        if k[0] in ' ▁' or not w:w.append([k.strip(' ▁'),round(max(0,t-.2),2)])
        else:w[-1][0]+=k
    J[c]=w
json.dump(J,open(F,'w'),ensure_ascii=False)
