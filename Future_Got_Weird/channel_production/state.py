"""Crash recovery on one compare-and-swap Git branch per Eastern release date."""
import argparse
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import subprocess
import tempfile
import time
from datetime import date
from pathlib import Path
from nacl.secret import SecretBox
from PIL import Image

from package import BLOCK, OUTBOX, check_brief, digest, pack, require
from quality import thumbnail_candidates
from revisions import REPLACEMENTS, revision_key, slot_key
from short_review import check_editorial

LEASE = 2 * 3600
SKIP = {".git","node_modules",".venv","__pycache__",".cache",".chrome","out"}


def git(*args, data=None, env=None):
    return subprocess.check_output(["git",*args],input=data,env=env)


def read_file(head, path):
    return git("show",head+":"+path)


def snapshot(ref):
    lines=git("ls-remote","--heads","origin",ref).decode().splitlines()
    if not lines:
        return None,{}
    git("fetch","--quiet","--no-tags","--depth=1","--filter=blob:none","origin",ref)
    head=git("rev-parse","FETCH_HEAD").decode().strip()
    return head,json.loads(read_file(head,"state.json"))


def commit(ref, head, state, entries, message):
    with tempfile.TemporaryDirectory() as tmp:
        env=dict(os.environ,GIT_INDEX_FILE=tmp+"/index",GIT_AUTHOR_NAME="FGW production",GIT_COMMITTER_NAME="FGW production",
                 GIT_AUTHOR_EMAIL="fgw@users.noreply.github.com",GIT_COMMITTER_EMAIL="fgw@users.noreply.github.com")
        if head:
            git("read-tree",head,env=env)
        entries["state.json"]=git("hash-object","-w","--stdin",data=json.dumps(state).encode()).decode().strip()
        rows="".join("100644 "+sha+"\t"+name+"\n" for name,sha in entries.items())
        git("update-index","--add","--index-info",data=rows.encode(),env=env)
        tree=git("write-tree",env=env).decode().strip()
        parent=["-p",head] if head else []
        new=git("commit-tree",tree,*parent,"-m",message,env=env).decode().strip()
        # Initial competing creates and stale descendants are rejected by Git.
        git("push","--quiet","origin",new+":"+ref)
        return new


def put(data):
    return git("hash-object","-w","--stdin",data=data).decode().strip()


def tracked(box, head, folder):
    rows, additions={},{}
    known=set(git("ls-tree","-r","--name-only",head,"objects").decode().splitlines()) if head else set()
    for base, dirs, files in os.walk(folder):
        dirs[:]=sorted(d for d in dirs if d not in SKIP and not d.startswith(".") and not (Path(base)/d).is_symlink())
        for name in sorted(files):
            path=Path(base)/name
            if name.startswith(".") or path.is_symlink() or not path.is_file():
                continue
            rel=path.relative_to(folder).as_posix()
            chunks=[]
            with path.open("rb") as f:
                while block:=f.read(BLOCK):
                    key="objects/"+hmac.new(bytes(box),block,hashlib.sha256).hexdigest()+".sealed"
                    if key not in known and key not in additions:
                        additions[key]=put(bytes(box.encrypt(block)))
                    chunks.append(key)
            rows[rel]=chunks
    require(bool(rows),"Checkpoint directory is empty")
    additions["checkpoint.sealed"]=put(bytes(box.encrypt(json.dumps(rows).encode())))
    return additions


def restore(box,head,folder):
    require(not any(folder.iterdir()),"Restore into an empty directory to preserve local edits")
    rows=json.loads(box.decrypt(read_file(head,"checkpoint.sealed")))
    for rel, chunks in rows.items():
        p=(folder/rel).resolve()
        require(p.is_relative_to(folder.resolve()) and not Path(rel).is_absolute(),"Invalid checkpoint path")
        p.parent.mkdir(parents=True,exist_ok=True)
        with p.open("wb") as out:
            for key in chunks:
                require(re.fullmatch(r"objects/[0-9a-f]{64}\.sealed",key),"Invalid chunk")
                block=box.decrypt(read_file(head,key))
                require(hmac.new(bytes(box),block,hashlib.sha256).hexdigest() in key,"Checkpoint hash mismatch")
                out.write(block)


def require_review_file(folder, relative_path):
    path = (folder / relative_path).resolve()
    require(
        path.is_relative_to(folder.resolve()) and path.is_file() and path.stat().st_size > 0,
        "Missing or invalid review file: " + relative_path,
    )
    return path


def check_revision_files(folder, reviews):
    require_review_file(folder, "qa/style-test.mp4")
    require_review_file(folder, "qa/style-test.md")
    for index, review in enumerate(reviews):
        require_review_file(folder, review["evidence"])
        if review["decision"] == "revise":
            require_review_file(folder, f"qa/revision-after-v{index + 1:02}.md")
            require(
                index + 1 < len(reviews)
                and reviews[index + 1]["render_sha256"] != review["render_sha256"],
                f"Revision after pass {index + 1} requires a changed render",
            )


def check_final_editorial(folder, brief, thumbnail, movie):
    require_review_file(folder, "qa/final-editorial.md")
    if brief["format"] == "short":
        review = check_editorial(brief)
        reference = require_review_file(folder, "qa/reference-comparison.jpg")
        with Image.open(reference) as picture:
            picture.verify()
        require(digest(reference) == review["comparison_sha256"], "Benchmark comparison evidence changed")
        hashes = [
            digest(require_review_file(folder, f"qa/opening-{index:02}.mp4"))
            for index in (1, 2)
        ]
        require(hashes == review["opening_sha256"], "Opening variant evidence changed")
        comparison = require_review_file(folder, "qa/pacing-comparison.jpg")
        with Image.open(comparison) as picture:
            picture.verify()
        require(digest(comparison) == brief["pacing_review"]["comparison_sha256"],
                "Pacing comparison evidence changed")
        duel = brief["pacing_review"]["cut_duel"]
        alternate = require_review_file(folder, "qa/competing-cut.mp4")
        require(digest(alternate) == duel["alternate_sha256"],
                "Competing full cut changed after review")
        from short_review import scan_motion, picture_samples, materially_different_samples
        measured = scan_motion(alternate)
        require(abs(measured["duration"] - duel["alternate_duration"]) <= 0.15,
                "Competing cut runtime does not match the reviewed full export")
        require(materially_different_samples(picture_samples(movie), picture_samples(alternate)),
                "Competing cut is visually too similar; render a genuinely different edit")
        return
    require_review_file(folder, "qa/thumbnail-phone-sheet.jpg")
    files, _ = thumbnail_candidates(folder)
    report = brief["thumbnail_review"]
    require([digest(file) for file in files] == [row["sha256"] for row in report["candidates"]],
            "Thumbnail candidates changed after review")
    require(thumbnail and digest(thumbnail) == report["winner_sha256"],
            "Upload the exact thumbnail approved by both reviewers")


def main():
    p=argparse.ArgumentParser()
    p.add_argument("action",choices=["status","export","claim","save","renew","yield","ready"])
    p.add_argument("day",type=date.fromisoformat)
    p.add_argument("folder",nargs="?",type=Path)
    p.add_argument("--stage",choices=["topic","script","voice_requested","voice","storyboard","render","review","package"])
    p.add_argument("--editorial",action="store_true")
    p.add_argument("--brief",type=Path)
    p.add_argument("--movie",type=Path)
    p.add_argument("--thumbnail",type=Path)
    a=p.parse_args()
    day=a.day.isoformat()
    slot=slot_key(day)
    ref="refs/heads/claude/fgw-slot-"+slot
    head,state=snapshot(ref)
    if a.action=="status":
        default_stage = "revision_pending" if day in REPLACEMENTS else "empty"
        report={"stage":state.get("stage",default_stage),"busy":state.get("until",0)>time.time(),"ready":bool(state.get("ready"))}
        if a.editorial and state.get("editorial"):
            report["editorial"]=json.loads(checkpoint_box().decrypt(read_file(head,"editorial.sealed")))
        print(json.dumps(report))
        return
    require(a.folder is not None,"Specify a dedicated episode workspace")
    a.folder.mkdir(parents=True,exist_ok=True)
    leasefile=a.folder/".fgw-lease"
    now=int(time.time())
    if a.action=="export":
        require(state.get("has_checkpoint"),"No durable checkpoint")
        restore(checkpoint_box(),head,a.folder)
        print("RESTORED read-only snapshot")
        return
    if a.action=="claim":
        if state.get("ready") or state.get("until",0)>now:
            print("READY" if state.get("ready") else "BUSY")
            return
        require(not any(a.folder.iterdir()),"Use an empty episode directory")
        token=secrets.token_hex(20)
        # Seed a new revision from the last editable checkpoint.
        if head is None and day in REPLACEMENTS:
            replacement = REPLACEMENTS[day]
            if replacement.get("recheck"):
                # A newly invalidated revision may still be rendering or may
                # never have started. Resume the newest durable checkpoint,
                # without waiting for the obsolete revision to become READY.
                for number in range(replacement["revision"] - 1, 0, -1):
                    previous = revision_key(day, number)
                    head,state=snapshot("refs/heads/claude/fgw-slot-"+previous)
                    if state.get("has_checkpoint"):
                        break
                else:
                    head,state=None,{}
                if head is not None:
                    restore(checkpoint_box(),head,a.folder)
                    prior_brief=a.folder/"brief.json"
                    original=json.loads(prior_brief.read_text(encoding="utf-8")) if prior_brief.is_file() else {}
                    state.update(ready=False,stage="revision_pending",original_sha256=original.get("final_sha256"))
            else:
                previous = revision_key(day, replacement["revision"] - 1)
                head,state=snapshot("refs/heads/claude/fgw-slot-"+previous)
                require(state.get("ready") and state.get("has_checkpoint"),"Previous ready checkpoint is unavailable")
                restore(checkpoint_box(),head,a.folder)
                original=json.loads((a.folder/"brief.json").read_text(encoding="utf-8"))
                state.update(ready=False,stage="revision_pending",original_sha256=original["final_sha256"])
        elif state.get("has_checkpoint"):
            restore(checkpoint_box(),head,a.folder)
        state.update(lease=token,until=now+LEASE)
        commit(ref,head,state,{},"FGW claim "+day)
        leasefile.write_text(token,encoding="ascii")
        print("CLAIMED",state.get("stage","empty"))
        return
    require(not state.get("ready") and leasefile.is_file() and leasefile.read_text()==state.get("lease"),"Lease belongs to another run")
    additions={}
    message="FGW "+a.action+" "+day
    if a.action in ("save","yield"):
        require(bool(a.stage),"Name the last completed stage")
        additions=tracked(checkpoint_box(),head,a.folder)
        editorial=a.folder/"editorial.json"
        if editorial.is_file():
            info=json.loads(editorial.read_text(encoding="utf-8"))
            additions["editorial.sealed"]=put(bytes(checkpoint_box().encrypt(json.dumps(info).encode())))
            state["editorial"]=True
        state.update(stage=a.stage,has_checkpoint=True)
    if a.action=="ready":
        require(a.brief and a.movie,"Provide brief and master")
        b=json.loads(a.brief.read_text(encoding="utf-8"))
        require(b["day"]==day,"Brief is for another date")
        check_brief(b, require_quality=True)
        require(REPLACEMENTS.get(day, {}).get("recheck") or b["final_sha256"] != state.get("original_sha256"),
                "Replacement must differ from the original master")
        require(state.get("stage")=="package" and state.get("has_checkpoint"),"Save the final source and evidence before queueing")
        check_revision_files(a.folder, b["reviews"])
        check_final_editorial(a.folder, b, a.thumbnail, a.movie)
        additions.update(tracked(checkpoint_box(), head, a.folder))
        with tempfile.TemporaryDirectory() as tmp:
            dest=pack(b,a.movie,a.thumbnail,Path(tmp),os.environ["FGW_PUBLIC_KEY"])
            for f in dest.iterdir():
                additions[OUTBOX+"/"+day+"/"+f.name]=git("hash-object","-w","--no-filters",str(f)).decode().strip()
        state.update(ready=True,stage="ready")
        message="FGW READY "+slot
    state["until"]=0 if a.action in ("yield","ready") else now+LEASE
    commit(ref,head,state,additions,message)
    print(message)


def checkpoint_box():
    return SecretBox(base64.b64decode(os.environ["FGW_CHECKPOINT_KEY"],validate=True))


if __name__=="__main__":
    main()
