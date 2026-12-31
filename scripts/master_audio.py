"""Master Gravehold's original Sound recordings for the browser.
Run on the authoring machine only. Game builds use the checked-in MP3s.
The originals remain in .sound-originals, outside the Vite asset tree.
Requires Python 3, numpy, scipy and ffmpeg. No live generation or network.
"""
from pathlib import Path
import json, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / ".sound-originals"
OUT = ROOT / "public" / "audio"
OUT.mkdir(exist_ok=True)
WORK = SOURCE / "masters"
WORK.mkdir(exist_ok=True)
FS = 32000

def read(key):
    with wave.open(str(SOURCE/(key+".wav")), "rb") as f:
        assert f.getframerate() == 48000 and f.getsampwidth() == 2
        x = np.frombuffer(f.readframes(f.getnframes()), "<i2").reshape(-1, f.getnchannels())
    return resample_poly(x.astype("float32") / 32768, 2, 3, axis=0)

def energy(x):
    return np.sqrt((x*x).mean())

def gain(x, target, peak=-2, window=0):
    if window:
        n = int(FS * window)
        frames=x[:len(x)//n*n].reshape(-1,n)
        rms = np.sqrt((frames*frames).mean(axis=1)).max() if len(frames) else energy(x)
    else:
        rms = energy(x)
    return x*min(10**(peak/20)/max(abs(x).max(),1e-8),10**(target/20)/max(rms,1e-8))

def filtered(x,cutoff):
    return sosfilt(butter(2,cutoff,btype='highpass',fs=FS,output='sos'),x,axis=0).astype("float32")

def save(key,x):
    path=WORK/(key+".wav")
    with wave.open(str(path),"wb") as f:
        f.setparams((x.shape[1] if x.ndim==2 else 1,2,FS,len(x),"NONE","not compressed"))
        f.writeframes(np.rint(x.clip(-1,1)*32766).astype("<i2").tobytes())
    output=OUT/(key+".mp3")
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path),'-codec:a','libmp3lame','-q:a','2','-map_metadata','-1',str(output)],check=True)
    decoded=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(output),'-f','f32le','-']),"<f4").reshape(x.shape)
    result={"duration":round(len(x)/FS,5),"bytes":output.stat().st_size,
        "peakDb":round(float(20*np.log10(abs(decoded).max())),2),"rmsDb":round(float(20*np.log10(energy(decoded))),2)}
    assert result['peakDb']<0 and np.isfinite(decoded).all(),key
    report[key]=result
    print(key,result)
    return decoded

report={}
# Cue boundaries were checked on the individual takes. Each clip has its own
# short in/out taper, a clean start, and a guard region for MP3 frame overlap.
clips = {
 'signals':[
 ('tap',.225,.403),('select',.402,.67),('lock',.96,1.37),('deny',2.952,3.43),
 ('place',3.68,4.1),('coins',4.51,5.26),('mason',5.94,6.95),
 ('forge',7.438,8.61),('horn',10.42,12.43),('crack',12.95,14.45)],
 'armaments':[
 ('swipe',.369,1.0),('bash',2,3.02),('bolt',3.936,4.48),('thwip',5.943,6.46),
 ('clang',7.94,8.73),('pike',9.95,10.64),('wood',11.92,12.55),
 ('timber',12.58,13.19),('rubble',13.2,14.58)],
 'host':[
 ('ribs',.2,.77),('bones',.78,1.45),('skeletal',1.46,2.05),('step',2.4,2.91),
 ('mail',3.095,4.29),('snarl',5.06,6.17),('growl',6.23,7.16),('bow',9.92,10.86),
 ('mortar',12.44,13.92),('smash',14.91,16.17),('blade',17.415,18.89)],
 'spirits':[
 ('arc',0,.598),('sparks',.61,1.47),('frost',2.91,4.405),('chip',4.415,4.94),
 ('soul',6,8.62),('heal',8.945,10.45),('windup',10.59,11.965),
 ('chime',11.984,14.75),('blast',14.935,17.96)],
 'bells':[('moon',0,3.56),('thorn',4.92,9.837),('ember',9.923,13.72)],
 'garden':[('owl',0,2.48),('crow',5.93,8.57),('breeze',11.58,16.97),('passing',18.04,22.88)]
}
def edge(x,attack=.001,release=.03):
    x=x.copy()
    a,b=round(attack*FS),min(round(release*FS),len(x)//3)
    x[:a]*=np.linspace(0,1,a).reshape((-1,)+(1,)*(x.ndim-1))
    x[-b:]*=np.linspace(1,0,b).reshape((-1,)+(1,)*(x.ndim-1))
    return x

bank=[np.zeros(round(.125*FS))]
markers={}
for take,cues in clips.items():
    source=filtered(read(take).mean(1),76 if take!='bells' else 47)
    for key,start,end in cues:
        x=source[round(start*FS):round(end*FS)]
        cutoff=abs(x).max()*.04
        i=max(0,int(np.argmax(abs(x)>cutoff)) - 160)
        x=x[i:]
        attack=.015 if key in ['soul','snarl','owl','growl','crow','passing','breeze'] else .001
        fade=.18 if take=='garden' or len(x)>FS*1.3 else .035
        x=gain(edge(x,attack,fade),-14 if take!='garden' else -18,peak=-3,window=.04)
        markers[key]=[round(sum(len(p) for p in bank)/FS,5),round(len(x)/FS,5)]
        bank.extend([x,np.zeros(round(.09*FS))])
# The main mixer decodes the single sprite. A browser without Web Audio
# gets separate, tightly cut files so element seeking cannot bleed across
# adjacent clips.
singles=OUT/'individual'
singles.mkdir(exist_ok=True)
for name,clip in zip(markers,bank[1::2]):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(FS),'-ac','1',
        '-i','pipe:0','-codec:a','libmp3lame','-q:a','2',str(singles/(name+'.mp3'))],
        input=clip.astype('<f4').tobytes(),check=True)
save('cues',np.concatenate(bank))
loops={}
# Crossfade an exact musical cycle back onto its head. Play the pickup
# once, then loop into the blend. These periods are measured, in seconds.
for key,period,blend,level,title in [
 ('vespers',220/3,3.32,-22,'Haven at Dusk'),
 ('charge',340/4.5,2.22,-21.5,'The Dawn Host'),
 ('procession',82.5,3.75,-21,'Procession of Ash'),
 ('marshal',56.25,2.74,-21,'The Golden Standard'),
 ('churchyard',36,4.0,-25,'The Churchyard')]:
    x=read(key)
    if key=='churchyard': x=x.mean(1,keepdims=True)
    x=filtered(x,65 if key=='churchyard' else 34)
    n,overlap=round(period*FS),round(blend*FS)
    y=x[:n+overlap].copy()
    t=np.linspace(0,np.pi/2,overlap,endpoint=False)[:,None]
    y[n:]=y[n:]*np.cos(t)+x[:overlap]*np.sin(t)
    y=gain(y,level)
    # Keep a short guard beyond the loop end so a codec's trailing padding
    # isn't heard. Native Web Audio loop bounds use uncompressed seconds.
    loops[key]={'name':title,'start':blend,'end':round(len(y)/FS,6)}
    audio=save(key,np.concatenate([y,gain(x,level)[overlap:overlap+round(.04*FS)]]))
    seam=np.concatenate([audio[-(round(.04*FS)+3*FS):-round(.04*FS)],audio[overlap:overlap+3*FS]])
    with wave.open(str(WORK/(key+'-seam.wav')),'wb') as f:
        f.setparams((y.shape[1],2,FS,len(seam),'NONE','not compressed'))
        f.writeframes((seam.clip(-1,1)*32767).astype('<i2').tobytes())

for key,start,end in [('triumph',.716,6.65),('lament',.0,5.24)]:
    y=filtered(read(key)[round(start*FS):round(end*FS)],38)
    save(key,gain(edge(y,.03,.5),-21))
(ROOT/'src'/'sound-bank.json').write_text(json.dumps({'clips':markers,'loops':loops},indent=1)+'\n',encoding='utf8')
(ROOT/'reports'/'audio'/'masters.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
print('Cues',len(markers))
