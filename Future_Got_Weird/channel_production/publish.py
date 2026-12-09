"""Trusted publisher. Read encrypted data at an exact git object; never run episode code."""
import base64
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from time import monotonic, sleep
from zoneinfo import ZoneInfo

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload
from nacl.public import PrivateKey, SealedBox

from feedback import refresh_feedback
from package import CHANNEL, OUTBOX, check_brief, digest, require
from revisions import REPLACEMENTS, release_day, revision_key, slot_key
from short_review import check_editorial, check_motion, scan_motion

EAST = ZoneInfo("America/New_York")
SCOPES = ["https://www.googleapis.com/auth/youtube.force-ssl"]
DAY = r"\d{4}-\d{2}-\d{2}"
SLOT = "(" + DAY + r")(?:-r[1-9]\d*)?"
UPLOAD_FAILURES = {"deleted", "rejected", "failed"}


def git(*args):
    return subprocess.check_output(["git", *args])


def discover():
    # Fetch new branch tips and claim tags without their trees or large episode blobs.
    git("fetch","--quiet","--depth=1","--filter=tree:0","origin",
        "+refs/heads/claude/fgw-slot-*:refs/remotes/fgw-source/*",
        "+refs/tags/fgw-*:refs/tags/fgw-*")
    records = {}
    for line in git("for-each-ref","--format=%(objectname) %(subject)","refs/remotes/fgw-source").decode().splitlines():
        m = re.fullmatch(r"([0-9a-f]{40}) FGW READY (" + SLOT + ")",line)
        if m and m[2] == slot_key(m[3]):
            records.setdefault(m[3],set()).add(m[1])
    tags = {}
    for line in git("for-each-ref","--format=%(refname:short) %(objectname)","refs/tags/fgw-*").decode().splitlines():
        m = re.fullmatch(r"fgw-(upload|thumb|comment|done)-(" + SLOT + r") ([0-9a-f]{40})", line)
        if m and m[2] == slot_key(m[3]):
            tags[m[1],m[3]] = m[4]
            if m[1] == "upload":
                records.setdefault(m[3],set()).add(m[4])
    return records,tags


def claim(tags,kind,day,sha):
    if (kind,day) in tags:
        require(tags[kind,day] == sha, "Claim points to a different cut")
        return False
    git("push","--quiet","origin",sha+":refs/tags/fgw-"+kind+"-"+slot_key(day))
    tags[kind,day] = sha
    return True


def asset(box,sha,day,name):
    return box.decrypt(git("show",sha+":"+OUTBOX+"/"+day+"/"+name))


def youtube():
    secret = json.loads(os.environ["FGW_YOUTUBE_OAUTH"])
    return build("youtube","v3",credentials=Credentials.from_authorized_user_info(secret, SCOPES),cache_discovery=False)


def inventory(yt):
    owned = yt.channels().list(part="id,contentDetails",mine=True).execute()["items"]
    require([c["id"] for c in owned] == [CHANNEL], "OAuth must select exactly the Future Got Weird channel")
    playlist = owned[0]["contentDetails"]["relatedPlaylists"]["uploads"]
    items, token = [],None
    while True:
        page = yt.playlistItems().list(part="contentDetails",playlistId=playlist,maxResults=50,pageToken=token).execute()
        ids = [v["contentDetails"]["videoId"] for v in page["items"]]
        if ids:
            items.extend(yt.videos().list(part="snippet,status,statistics",id=",".join(ids)).execute()["items"])
        token=page.get("nextPageToken")
        if not token:
            return items


def same_comment(yt,video_id,body):
    token = None
    while True:
        page=yt.commentThreads().list(part="snippet",videoId=video_id,textFormat="plainText",maxResults=100,pageToken=token).execute()
        for thread in page["items"]:
            c=thread["snippet"]["topLevelComment"]
            s=c["snippet"]
            if s.get("authorChannelId",{}).get("value")==CHANNEL and (s.get("textOriginal") or s.get("textDisplay"))==body:
                return c["id"]
        token=page.get("nextPageToken")
        if not token:
            return None


def release_date(video):
    status=video["status"]
    stamp=status.get("publishAt") or (video["snippet"]["publishedAt"] if status["privacyStatus"]=="public" else None)
    return datetime.fromisoformat(stamp.replace("Z","+00:00")).astimezone(EAST).date() if stamp else None


def note(message):
    print(message,flush=True)
    if f := os.getenv("GITHUB_STEP_SUMMARY"):
        with open(f,"a",encoding="utf-8") as out:
            out.write(message+"\n\n")


def wait_for_processing(yt, video_id, timeout=180):
    deadline = monotonic() + timeout
    while True:
        items = yt.videos().list(part="status", id=video_id).execute()["items"]
        if items:
            status = items[0]["status"]
            stage = status.get("uploadStatus")
            if stage == "processed" or stage in UPLOAD_FAILURES:
                return items[0]
        remaining = deadline - monotonic()
        if remaining <= 0:
            return None
        sleep(min(10, remaining))


def superseded_uploads(items, day, replacement):
    markers = {"fgw-slot-" + revision_key(day, number) for number in range(1, replacement["revision"])}
    return [
        video for video in items
        if video["id"] == replacement.get("previous_video_id")
        or markers.intersection(video["snippet"].get("tags", []))
    ]


def is_held(status):
    return status["privacyStatus"] == "private" and not status.get("publishAt")


def hold_superseded(yt, items, day, revision):
    marker = "fgw-slot-" + revision_key(day, revision)
    matches = [video for video in items if marker in video["snippet"].get("tags", [])]
    require(len(matches) <= 1, "Multiple held uploads match the same marker")
    if not matches:
        return
    video = matches[0]
    status = video["status"]
    require(status["privacyStatus"] == "private", "Held cut is already visible; inspect in Studio")
    if status.get("publishAt"):
        keep = ("license", "embeddable", "publicStatsViewable",
                "selfDeclaredMadeForKids", "containsSyntheticMedia")
        body = {key: status[key] for key in keep if key in status}
        body["privacyStatus"] = "private"
        video["status"] = yt.videos().update(
            part="status", body={"id": video["id"], "status": body}
        ).execute()["status"]
    if not is_held(video["status"]):
        # The update response can echo the old time while YouTube applies the
        # change. Keep the replacement blocked until an inventory confirms it.
        note(f"{release_day(day)} quality hold submitted. Awaiting schedule removal confirmation.")
        return
    note(f"{release_day(day)} held cut confirmed private and unscheduled.")


def release(yt,box,items,tags,day,sha,now):
    if ("done",day) in tags:
        return
    slot=date.fromisoformat(release_day(day))
    b=json.loads(asset(box,sha,day,"release.sealed"))
    require(b["day"]==day,"Date mismatch")
    fmt=check_brief(b)
    marker="fgw-slot-"+slot_key(day)
    replacement=REPLACEMENTS.get(day)
    earlier = superseded_uploads(items, day, replacement) if replacement else []
    require(all(
        is_held(prior["status"])
        for prior in earlier
    ), "All earlier cuts must be private and off the release calendar before the replacement can go out")
    matches=[v for v in items if marker in v["snippet"].get("tags",[])]
    require(len(matches)<=1,"Multiple matching videos; reconcile in Studio")
    video=matches[0] if matches else None
    if not video or video["status"]["privacyStatus"]!="public":
        if fmt == "short":
            review = check_editorial(b)
            measured = b.get("measured_motion")
            require(isinstance(measured, dict), "Short package is missing measured motion")
            check_motion(review, measured)
        occupied=any(release_date(v)==slot and (not video or v["id"]!=video["id"]) for v in items)
        require(not occupied,"Another video already occupies this release date")
        require(slot>=now.date(),"Missed slot; preserve the cut for deliberate rescheduling")
    if not video:
        require(not any(v["snippet"]["title"].strip().casefold()==b["title"].strip().casefold() for v in items if v not in earlier),"Matching title already exists")
        require(("upload",day) not in tags,"Upload previously started; reconcile in Studio before restarting")
        with tempfile.TemporaryDirectory() as tmp:
            movie=Path(tmp)/"master.mp4"
            require(isinstance(b["chunks"],int) and 0<b["chunks"]<=4096,"Bad chunk count")
            with movie.open("wb") as out:
                for i in range(b["chunks"]):
                    out.write(asset(box,sha,day,f"media-{i:05}.sealed"))
            require(digest(movie)==b["final_sha256"],"Restored master differs from reviewed master")
            if fmt == "short":
                try:
                    scan = scan_motion(movie)
                except FileNotFoundError as exc:
                    raise ValueError("FFmpeg is unavailable for the Short motion check") from exc
                check_motion(review, scan)
            payload={"snippet":{"title":b["title"],"description":b["description"],"categoryId":"28","tags":[marker]},
                     "status":{"privacyStatus":"private","selfDeclaredMadeForKids":b["made_for_kids"],"containsSyntheticMedia":b["contains_synthetic_media"]}}
            request=yt.videos().insert(part="snippet,status",body=payload,media_body=MediaFileUpload(str(movie),mimetype="video/mp4",chunksize=8*1024*1024,resumable=True))
            claim(tags,"upload",day,sha)
            result=None
            while result is None:
                _,result=request.next_chunk(num_retries=3)
            require(result.get("id"),"Upload returned no ID")
            note(day+" uploaded privately. Waiting briefly for YouTube processing.")
        video=wait_for_processing(yt,result["id"])
        if not video:
            note(day+" still processing. The next publisher run will recheck it.")
            return
        now=datetime.now(EAST)
        require(slot>=now.date(),"Missed slot while processing; preserve the cut for deliberate rescheduling")
    status=video["status"]
    require(status.get("uploadStatus") not in UPLOAD_FAILURES,"YouTube rejected or failed this upload")
    if status["privacyStatus"]!="public":
        if status.get("uploadStatus")!="processed":
            note(day+" waiting for YouTube processing.")
            return
        if fmt=="long" and ("thumb",day) not in tags:
            with tempfile.TemporaryDirectory() as tmp:
                thumb=Path(tmp)/"thumb.jpg"
                thumb.write_bytes(asset(box,sha,day,"thumb.sealed"))
                require(digest(thumb)==b["thumb_sha256"],"Thumbnail mismatch")
                result=yt.thumbnails().set(videoId=video["id"],media_body=MediaFileUpload(str(thumb),mimetype="image/jpeg")).execute()
                require(result.get("items"),"YouTube did not confirm thumbnail")
            claim(tags,"thumb",day,sha)
        target=datetime.combine(slot,time(18),EAST)
        if status.get("publishAt") and datetime.fromisoformat(status["publishAt"].replace("Z","+00:00"))==target:
            require(now <= target+timedelta(minutes=45),"Scheduled release is overdue but still private; inspect channel or API restrictions")
            note(release_day(day)+" scheduled for 6 p.m. Eastern (production slot "+day+").")
            return
        target_status={"selfDeclaredMadeForKids":b["made_for_kids"],"containsSyntheticMedia":b["contains_synthetic_media"]}
        if target>now:
            target_status.update(privacyStatus="private",publishAt=target.astimezone(timezone.utc).isoformat())
        else:
            target_status.update(privacyStatus="public")
        confirmed=yt.videos().update(part="status",body={"id":video["id"],"status":target_status}).execute()["status"]
        if target>now:
            require(confirmed.get("publishAt") and datetime.fromisoformat(confirmed["publishAt"].replace("Z","+00:00"))==target,"YouTube did not confirm the requested schedule")
        else:
            require(confirmed.get("privacyStatus")=="public","YouTube retained private visibility; check project/channel eligibility")
        if target>now:
            note(release_day(day)+" scheduled for 6 p.m. Eastern.")
            return
    video_id=video["id"]
    link="https://www.youtube.com/watch?v="+video_id
    if b["made_for_kids"] or status.get("madeForKids"):
        note(day+" live. Comments unavailable on this episode. "+link)
    else:
        cid=same_comment(yt,video_id,b["comment"])
        if not cid:
            require(claim(tags,"comment",day,sha),"Prior comment request is unresolved; check moderation before retrying")
            result=yt.commentThreads().insert(part="snippet",body={"snippet":{"channelId":CHANNEL,"videoId":video_id,"topLevelComment":{"snippet":{"textOriginal":b["comment"]}}}}).execute()
            cid=result["snippet"]["topLevelComment"]["id"]
        note(day+" live. Creator comment posted; Pin pending in Studio. "+link+"&lc="+cid)
    claim(tags,"done",day,sha)


def main():
    now=datetime.now(EAST)
    records,tags=discover()
    pending = [
        day for day in sorted(records, key=release_day)
        if now.date()-timedelta(days=7) <= date.fromisoformat(release_day(day)) <= now.date()+timedelta(days=3)
        and ("done",day) not in tags
    ]
    holds = {day: record["hold_revision"] for day, record in REPLACEMENTS.items()
             if "hold_revision" in record and ("done", day) not in tags
             and now.date() - timedelta(days=7) <= date.fromisoformat(release_day(day))}
    yt=youtube()
    items=inventory(yt)
    if not pending and not holds:
        note("No pending releases in the delivery window.")
    failures=0
    for day, revision in holds.items():
        try:
            hold_superseded(yt, items, day, revision)
        except Exception as exc:
            msg = str(exc) if isinstance(exc, ValueError) else type(exc).__name__
            note(f"{release_day(day)} quality hold needs attention: {msg}")
            failures += 1
    if pending:
        box=SealedBox(PrivateKey(base64.b64decode(os.environ["FGW_DELIVERY_KEY"],validate=True)))
    for day in pending:
        try:
            candidates=records[day]
            require(len(candidates)==1,"Conflicting ready cuts for the same date")
            release(yt,box,items,tags,day,next(iter(candidates)),now)
        except Exception as exc:
            # Never log raw HTTP upload URLs, tokens, response bodies or private IDs.
            msg=str(exc) if isinstance(exc,ValueError) else type(exc).__name__
            if hasattr(exc,"resp"):
                msg+=" HTTP "+str(exc.resp.status)+" "+",".join(str(x.get("reason","")) for x in getattr(exc,"error_details",[]) if isinstance(x,dict))
            note(f"{day} needs attention: {msg}")
            failures+=1
    try:
        refresh_feedback(items, now.astimezone(timezone.utc))
        note("Public Shorts feedback checked.")
    except Exception as exc:
        # An analytics or Git error must never block publishing or disclose IDs.
        note(f"Public Shorts feedback unavailable: {type(exc).__name__}")
    sys.exit(bool(failures))


if __name__=="__main__":
    main()
