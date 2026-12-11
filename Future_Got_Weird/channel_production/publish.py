"""Trusted publisher. Read encrypted data at an exact git object; never run episode code."""
import base64
import json
import os
import re
import subprocess
import sys
import tempfile
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from time import monotonic, sleep

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload
from nacl.public import PrivateKey, SealedBox

from feedback import refresh_feedback
from package import CHANNEL, OUTBOX, check_brief, digest, require
from quality import VERSION, check_short_pace, check_timeline
from release_plan import DAYS_AHEAD, EAST, RELEASE_TIME
from revisions import REPLACEMENTS, release_day, revision_key, slot_key
from short_review import check_editorial, check_motion, scan_motion

SCOPES = ["https://www.googleapis.com/auth/youtube.force-ssl"]
DAY = r"\d{4}-\d{2}-\d{2}"
SLOT = "(" + DAY + r")(?:-r[1-9]\d*)?"
QUALITY_START = date(2026, 12, 10)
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


def same_comment(yt,video_id,body,moderation=None):
    token = None
    while True:
        query = dict(part="snippet", videoId=video_id, textFormat="plainText",
                     maxResults=100, pageToken=token)
        if moderation:
            query["moderationStatus"] = moderation
        page=yt.commentThreads().list(**query).execute()
        for thread in page["items"]:
            c=thread["snippet"]["topLevelComment"]
            s=c["snippet"]
            if s.get("authorChannelId",{}).get("value")==CHANNEL and (s.get("textOriginal") or s.get("textDisplay"))==body:
                return c["id"]
        token=page.get("nextPageToken")
        if not token:
            return None


def creator_comment(yt, video, brief, attempted=False):
    """Confirm one episode-specific creator comment, independent of media QA."""
    video_id = video["id"]
    status = video["status"]
    require(status["privacyStatus"] == "public", "Only comment on a public release")
    if brief["made_for_kids"] or status.get("madeForKids") or status.get("selfDeclaredMadeForKids"):
        note("Public release: comments unavailable on this made-for-kids episode.")
        return True
    body = brief["comment"]
    require(isinstance(body, str) and bool(body.strip()) and len(body) <= 10000,
            "Missing approved episode-specific comment")
    cid = same_comment(yt, video_id, body)
    if not cid and attempted:
        # A previous request may have succeeded but been held for moderation.
        # Reconcile before retrying; do not blindly duplicate the comment.
        held = same_comment(yt, video_id, body, "heldForReview")
        if held:
            note("Creator comment is held for moderation; no duplicate posted.")
            return False
    if not cid:
        result = yt.commentThreads().insert(part="snippet", body={
            "snippet": {"channelId": CHANNEL, "videoId": video_id,
                        "topLevelComment": {"snippet": {"textOriginal": body}}}
        }).execute()
        cid = result["snippet"]["topLevelComment"]["id"]
        require(bool(cid), "YouTube returned no creator comment ID")
    # An accepted insert is not yet a confirmed visible comment; retry the
    # read on the next scheduled run if YouTube has not indexed it.
    visible = same_comment(yt, video_id, body)
    if not visible:
        note("Creator comment accepted but not yet visible; confirmation pending.")
        return False
    note("Creator comment confirmed: https://www.youtube.com/watch?v="+video_id+"&lc="+visible)
    return True


def public_comment_sweep(yt, box, items, tags, now):
    """Recover comments for public uploads, even superseded or pre-gate cuts."""
    refs = {}
    for line in git("for-each-ref", "--format=%(refname:short) %(objectname)",
                    "refs/tags/fgw-*").decode().splitlines():
        fields = line.split()
        if len(fields) == 2:
            refs[fields[0]] = fields[1]
    failures = 0
    for video in items:
        if video["status"]["privacyStatus"] != "public":
            continue
        published = release_date(video)
        if published is None or not now.date()-timedelta(days=7) <= published <= now.date():
            continue
        markers = [re.fullmatch(r"fgw-slot-(" + SLOT + r")", t)
                   for t in video["snippet"].get("tags", [])]
        matches = [m for m in markers if m]
        if len(matches) != 1:
            continue
        slot, day = matches[0].groups()
        sha = refs.get("fgw-upload-"+slot)
        if not sha:
            note("Public managed upload has no matching upload receipt; comment not guessed.")
            continue
        try:
            # Use the actual upload receipt, not the current replacement mapping.
            # A historical public video's obsolete QA must never prevent commenting.
            if "fgw-commented-"+slot not in refs:
                brief = json.loads(asset(box, sha, day, "release.sealed"))
                require(brief["day"] == day and brief["title"] == video["snippet"]["title"],
                        "Public upload metadata does not match its comment manifest")
                intent = "fgw-comment-"+slot
                attempted = intent in refs
                if not attempted:
                    git("push", "--quiet", "origin", sha+":refs/tags/"+intent)
                    refs[intent] = sha
                if not creator_comment(yt, video, brief, attempted):
                    failures += 1
                    continue
                receipt = "fgw-commented-"+slot
                git("push", "--quiet", "origin", sha+":refs/tags/"+receipt)
                refs[receipt] = sha
            if slot == slot_key(day) and ("done",day) not in tags:
                claim(tags, "done", day, sha)
        except Exception as exc:
            msg = str(exc) if isinstance(exc, ValueError) else type(exc).__name__
            if hasattr(exc, "resp"):
                msg += " HTTP "+str(exc.resp.status)+" "+",".join(
                    str(x.get("reason","")) for x in getattr(exc,"error_details",[])
                    if isinstance(x,dict))
            note(day+" creator comment needs attention: "+msg)
            failures += 1
    return failures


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


def certified_short(brief):
    review = check_editorial(brief)
    measured = brief.get("measured_motion")
    require(isinstance(measured, dict), "Short package is missing measured motion")
    check_motion(review, measured)
    if brief.get("quality_version") == VERSION:
        check_timeline(review, measured["duration"])
        check_short_pace(brief, measured["duration"], measured["first_change"])
    return review


def recertified_upload(box, items, day, brief, replacement):
    """Reuse a private upload only when its original sealed bytes and metadata still match."""
    if not replacement or not replacement.get("recheck"):
        return None
    revisions = replacement.get("hold_revisions") or [replacement["hold_revision"]]
    unchanged = ("final_sha256", "title", "description", "made_for_kids", "contains_synthetic_media")
    for number in revisions:
        prior = revision_key(day, number)
        matches = [item for item in items if "fgw-slot-" + prior in item["snippet"].get("tags", [])]
        require(len(matches) <= 1, "Multiple uploads match the prior quality review")
        if not matches:
            continue
        sha = git("rev-parse", "--verify", "refs/tags/fgw-upload-" + prior).decode().strip()
        original = json.loads(asset(box, sha, day, "release.sealed"))
        video = matches[0]
        snippet = video["snippet"]
        if (all(original[key] == brief[key] for key in unchanged)
                and snippet["title"] == brief["title"]
                and snippet.get("description") == brief["description"]):
            return video
    return None


def release(yt,box,items,tags,day,sha,now,recertified=None):
    if ("done",day) in tags:
        return
    slot = date.fromisoformat(release_day(day))
    target = datetime.combine(slot, RELEASE_TIME, EAST)
    b=json.loads(asset(box,sha,day,"release.sealed"))
    require(b["day"]==day,"Date mismatch")
    fmt=check_brief(b, require_quality=slot >= QUALITY_START)
    marker="fgw-slot-"+slot_key(day)
    replacement=REPLACEMENTS.get(day)
    earlier = superseded_uploads(items, day, replacement) if replacement else []
    require(all(
        prior is recertified or is_held(prior["status"])
        for prior in earlier
    ), "All earlier cuts must be private and off the release calendar before the replacement can go out")
    matches=[v for v in items if marker in v["snippet"].get("tags",[])]
    require(len(matches) + (recertified is not None) <= 1, "Multiple matching videos; reconcile in Studio")
    video = recertified or (matches[0] if matches else None)
    if not video or video["status"]["privacyStatus"] != "public":
        if fmt == "short":
            review = certified_short(b)
        occupied=any(release_date(v)==slot and (not video or v["id"]!=video["id"]) for v in items)
        require(not occupied,"Another video already occupies this release date")
        scheduled = video["status"].get("publishAt") if video else None
        already_scheduled = scheduled and datetime.fromisoformat(scheduled.replace("Z", "+00:00")) == target
        if slot >= QUALITY_START and now >= target and not already_scheduled:
            note(release_day(day) + " missed the 6 p.m. window; keep the cut for the next open slot.")
            return
        require(slot>=now.date() or already_scheduled,"Missed slot; preserve the cut for deliberate rescheduling")
    if not video:
        carry_from = b.get("carried_from")
        if carry_from:
            marker_base = "fgw-slot-" + carry_from
            carry_uploads = [v for v in items if any(
                re.fullmatch(re.escape(marker_base) + r"(?:-r[1-9]\d*)?", tag)
                for tag in v["snippet"].get("tags", [])
            )]
            require(all(is_held(v["status"]) for v in carry_uploads),
                    "An earlier upload of the carried episode is public or scheduled")
            earlier.extend(carry_uploads)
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
                if b.get("quality_version") == VERSION:
                    check_timeline(review, scan["duration"])
                    check_short_pace(b, scan["duration"], scan["first_change"])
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
        if slot >= QUALITY_START and now >= target:
            note(release_day(day) + " finished processing after the release window; keep it private.")
            return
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
                if b.get("quality_version") == VERSION:
                    require(b["thumb_sha256"] == b["thumbnail_review"]["winner_sha256"],
                            "Upload thumbnail must be the approved composition")
                result=yt.thumbnails().set(videoId=video["id"],media_body=MediaFileUpload(str(thumb),mimetype="image/jpeg")).execute()
                require(result.get("items"),"YouTube did not confirm thumbnail")
            claim(tags,"thumb",day,sha)
        if status.get("publishAt") and datetime.fromisoformat(status["publishAt"].replace("Z","+00:00"))==target:
            require(now <= target+timedelta(minutes=45),"Scheduled release is overdue but still private; inspect channel or API restrictions")
            note(release_day(day)+" scheduled for 6 p.m. Eastern (production slot "+day+").")
            return
        if slot >= QUALITY_START and datetime.now(EAST) >= target:
            note(release_day(day) + " missed the release window during packaging; keep it private.")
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
    # The next inventory-driven sweep posts and confirms the comment using
    # the exact upload receipt. Do not let obsolete QA block this step.
    note(day+" live. Creator comment will be checked by the public-comment sweep. "+link)


def main():
    now=datetime.now(EAST)
    records,tags=discover()
    pending = [
        day for day in sorted(records, key=release_day)
        if now.date()-timedelta(days=7) <= date.fromisoformat(release_day(day)) <= now.date()+timedelta(days=DAYS_AHEAD)
        and ("done",day) not in tags
    ]
    holds = {
        day: record.get("hold_revisions") or [record["hold_revision"]]
        for day, record in REPLACEMENTS.items()
        if ("hold_revision" in record or "hold_revisions" in record)
        and ("done", day) not in tags
        and now.date() - timedelta(days=7) <= date.fromisoformat(release_day(day))
    }
    yt=youtube()
    items=inventory(yt)
    if not pending and not holds:
        note("No pending releases in the delivery window.")
    failures=0
    recertified = {}
    box=SealedBox(PrivateKey(base64.b64decode(os.environ["FGW_DELIVERY_KEY"],validate=True)))
    # Complete post-publication work before evaluating new upload quality.
    failures += public_comment_sweep(yt, box, items, tags, now)
    pending = [day for day in pending if ("done",day) not in tags]
    for day, revisions in holds.items():
        if ("done",day) in tags:
            continue
        try:
            if day in pending and REPLACEMENTS[day].get("recheck") and len(records[day]) == 1:
                try:
                    sha = next(iter(records[day]))
                    brief = json.loads(asset(box, sha, day, "release.sealed"))
                    require(brief["day"] == day, "Date mismatch")
                    require(check_brief(brief, require_quality=True) == "short", "Only Shorts can be recertified")
                    certified_short(brief)
                    existing = recertified_upload(box, items, day, brief, REPLACEMENTS[day])
                    if existing:
                        recertified[day] = existing
                except (KeyError, ValueError, subprocess.CalledProcessError) as exc:
                    note(f"{release_day(day)} quality recheck unresolved: {type(exc).__name__}")
            held = [item for item in items if item is not recertified.get(day)]
            for revision in revisions:
                hold_superseded(yt, held, day, revision)
        except Exception as exc:
            msg = str(exc) if isinstance(exc, ValueError) else type(exc).__name__
            note(f"{release_day(day)} quality hold needs attention: {msg}")
            failures += 1
    for day in pending:
        try:
            candidates=records[day]
            require(len(candidates)==1,"Conflicting ready cuts for the same date")
            release(yt,box,items,tags,day,next(iter(candidates)),datetime.now(EAST),recertified.get(day))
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
