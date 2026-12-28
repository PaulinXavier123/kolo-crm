"""prise.py <film> <dossier prises> A1 B1 … : met bout à bout les prises retenues au même niveau, reconnaît les mots -> prise.wav, prise.json"""
import sys,os,json,numpy as np,soundfile as sf,sherpa_onnx as so
H=os.path.dirname(os.path.abspath(__file__))+'/../films/'+sys.argv[1]+'/';o=[np.zeros(7200)]
for k,a in enumerate(sys.argv[3:]):
    x,sr=sf.read(f'{sys.argv[2]}/{sys.argv[1]}-{a}-{k}.wav');e=np.sqrt(np.convolve(x**2,np.ones(720)/720,'same'));i=np.where(e>.02*e.max())[0];x=x[max(0,i[0]-480):i[-1]+1700].copy();x[:240]*=np.linspace(0,1,240);x[-600:]*=np.linspace(1,0,600)
    v=x[np.abs(x)>.05*np.abs(x).max()];x*=.09/np.sqrt((v**2).mean());o+=[x,np.zeros(int(.4*sr))]
x=np.concatenate(o);sf.write(H+'prise.wav',x,24000)
P='/tmp/claude-0/s/628525520403/scratchpad/tts/asr/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/';R=so.OfflineRecognizer.from_transducer(encoder=P+'encoder.int8.onnx',decoder=P+'decoder.int8.onnx',joiner=P+'joiner.int8.onnx',tokens=P+'tokens.txt',model_type='nemo_transducer',num_threads=3)
s=R.create_stream();s.accept_waveform(24000,x.astype(np.float32));R.decode_stream(s);json.dump({'tok':s.result.tokens,'ts':s.result.timestamps,'texte':s.result.text},open(H+'prise.json','w'),ensure_ascii=False);print(len(x)/24000,s.result.text)
