"""Evidence from a real MP4. Diagnostics flag moments; never give a creative verdict."""
from pathlib import Path
import argparse, hashlib, json, re, statistics as st, subprocess
from fractions import Fraction
from dataclasses import asdict

W,H=96,160
PIX=W*H

def run(*cmd):
    return subprocess.run(cmd, check=True, capture_output=True)

def ffmovie(path, *args):
    return run("ffmpeg","-hide_banner","-nostdin","-i",str(path), *args)

def rsp(x):
    return round(x,4)

def details(path):
    with path.open("rb") as f:
        sha=hashlib.file_digest(f,"sha256").hexdigest()
    metadata=json.loads(run("ffprobe","-v","error","-show_streams","-show_format",
                            "-of","json",str(path)).stdout)
    streams=metadata["streams"]
    video=next(x for x in streams if x["codec_type"]=="video")
    audio=next(x for x in streams if x["codec_type"]=="audio")
    seconds=float(metadata["format"]["duration"])
    if not 1<=seconds<=180:
        raise ValueError("Expected a complete Short of at most 180 seconds")
    times=json.loads(run("ffprobe","-v","error","-select_streams","v:0","-show_entries",
                        "frame=best_effort_timestamp_time","-of","json",str(path)).stdout)
    pts=[float(x["best_effort_timestamp_time"]) for x in times["frames"]]
    data=run("ffmpeg","-v","error","-xerror","-nostdin","-i",str(path),"-an","-sn",
             "-vf",f"scale={W}:{H}:flags=area,format=gray","-fps_mode","passthrough","-threads:v","1",
             "-c:v","rawvideo","-f","rawvideo","-").stdout
    if not pts or len(data)!=PIX*len(pts):
        raise ValueError("Decoded frames cannot be matched to source timestamps")
    origin=pts[0]
    intervals=[b-a for a,b in zip(pts,pts[1:]) if b>a]
    dt=st.median(intervals) if intervals else 0
    frame_groups=[]
    cut_candidates=[]
    low=[]
    start=None
    idx=-1
    # Exclude the top and bottom caption bands, not the whole foreground.
    # Camera motion, pans and captions entering the crop can still confound it.
    y0,y1=36,128
    for i in range(1,len(pts)):
        t=pts[i]-origin
        p=(i-1)*PIX
        a=data[p+y0*W:p+y1*W]
        p=i*PIX
        b=data[p+y0*W:p+y1*W]
        change=sum(abs(x-y)>10 for x,y in zip(a,b))/len(a)
        second=int(t)
        if second!=idx:
            frame_groups.append([second,[]])
            idx=second
        frame_groups[-1][1].append(change)
        if change>.4:
            cut_candidates.append(rsp(t))
        if change<.003:
            if start is None:
                start=pts[i-1]-origin
        elif start is not None:
            if t-start>=.35:
                low.append([rsp(start),rsp(t)])
            start=None
    if start is not None and pts[-1]-origin+dt-start>=.35:
        low.append([rsp(start),rsp(pts[-1]-origin+dt)])
    log=ffmovie(path,"-vn","-af","silencedetect=n=-42dB:d=0.20,ebur128=peak=true",
                "-f","null","-").stderr.decode(errors="replace")
    last=log.rsplit("Summary:",1)[-1]
    lu=re.search(r"\bI:\s+([-\d.]+) LUFS", last)
    peak=re.search(r"Peak:\s+([-\d.]+) dBFS",last)
    silence=[(part,rsp(float(val))) for part,val in re.findall(
          r"silence_(start|end):\s+([-\d.e]+)",log)]
    return {"sha256":sha,"duration_s":seconds,"width":video["width"],"height":video["height"],
            "fps":float(Fraction(video["avg_frame_rate"])),"decoded_frames":len(pts),
            "source_frame_start_s":origin,
            "stream_end_delta_s":rsp(float(audio.get("start_time",0))+float(audio.get("duration",seconds))-
                                  float(video.get("start_time",0))-float(video.get("duration",seconds))),
            "motion_low_windows_s":low,"high_change_candidates_s":cut_candidates,
            "motion_by_s":[[s,rsp(st.median(f)),rsp(max(f))] for s,f in frame_groups],
            "integrated_lufs":float(lu.group(1)) if lu else None,
            "true_peak_dbfs":float(peak.group(1)) if peak else None,
            "silence_boundaries_s":silence,
            "limitations":"Native cadence elapsed frame comparisons, not semantic action, listening or caption alignment; mixed audio may mask pauses."}

def transcript(path, model):
    # Optional: strictly local model. Never uploads unpublished audio.
    from faster_whisper import WhisperModel
    import numpy as np
    if not model.is_dir():
        raise ValueError("Provide the verified local ASR model directory")
    recognizer=WhisperModel(str(model),device="cpu",compute_type="int8",cpu_threads=4,local_files_only=True)
    pcm=run("ffmpeg","-v","error","-xerror","-nostdin","-i",str(path),"-map","0:a:0",
            "-ac","1","-ar","16000","-f","s16le","-").stdout
    audio=np.frombuffer(pcm,dtype="<i2").astype(np.float32) / 32768.0
    segs,_=recognizer.transcribe(audio,word_timestamps=True,vad_filter=False,beam_size=3,language="en")
    return [{"start":s.start,"end":s.end,"text":s.text,"words":[asdict(w) for w in s.words or []]}
            for s in segs]

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("movie",type=Path)
    p.add_argument("--asr-local-model",type=Path)
    p.add_argument("--output",type=Path)
    a=p.parse_args()
    result=details(a.movie)
    if a.asr_local_model:
        result["estimated_word_times_s"]=transcript(a.movie,a.asr_local_model)
    encoded=json.dumps(result,indent=2,allow_nan=False)
    if a.output:
        with a.output.open("x", encoding="utf-8") as f:
            f.write(encoded+"\n")
    else:
        print(encoded)
