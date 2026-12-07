#!/usr/bin/env python3
"""Measure delivery of each take on its own ElevenLabs word timestamps: per-word level (dB re median word) and
median pitch (semitones re the take's median), plus speaking rate per sentence and pause lengths.
usage: python3 tools/analyze_takes.py take1 take2 ..."""
import sys, json, subprocess, numpy as np
SR = 16000
def load(p):
    return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32)
def f0(x):
    # simple autocorrelation pitch per 40 ms frame, voiced frames only
    out=[]; n=640
    for i in range(0,len(x)-n,160):
        fr=x[i:i+n]*np.hanning(n)
        if np.sqrt((fr**2).mean())<0.01: continue
        ac=np.correlate(fr,fr,'full')[n-1:]
        lo,hi=SR//400,SR//70
        k=lo+np.argmax(ac[lo:hi])
        if ac[k]>0.45*ac[0]: out.append(SR/k)
    return np.array(out)
KEY=['STAB','swallow','flip','tortoise.','spring','sugar.','FIRES','needle','INSULIN.','pigs.','shot,','SWALLOW','needle.']
for t in sys.argv[1:]:
    y=load(f'audio/narration/takes/{t}.mp3'); W=json.load(open(f'audio/narration/takes/{t}_el_words.json'))['words']
    lv=[];pt=[]
    for w in W:
        seg=y[int(w['start']*SR):int(max(w['end'],w['start']+0.08)*SR)]
        lv.append(20*np.log10(np.sqrt((seg**2).mean())+1e-9)); p=f0(seg); pt.append(np.median(p) if len(p) else np.nan)
    lv=np.array(lv);pt=np.array(pt); mlv=np.median(lv); mpt=np.nanmedian(pt)
    print(f'### {t}  dur {len(y)/SR:.2f}s  speech {W[0]["start"]:.2f}-{W[-1]["end"]:.2f}  median f0 {mpt:.0f} Hz')
    for w,l,p in zip(W,lv,pt):
        if w['text'] in KEY: print(f'  {w["text"]:10s} {l-mlv:+5.1f} dB  {12*np.log2(p/mpt) if p==p else float("nan"):+5.1f} st  dur {w["end"]-w["start"]:.2f}')
    gaps=[(W[i]['text'],round(W[i+1]['start']-W[i]['end'],2)) for i in range(len(W)-1) if W[i+1]['start']-W[i]['end']>0.15]
    print('  pauses>0.15s:',gaps)
