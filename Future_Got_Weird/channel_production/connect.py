"""One-time setup on the owner's computer. Send credentials directly to GitHub secrets."""
import argparse
import base64
import json
import os
import subprocess
from pathlib import Path
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from nacl.public import PrivateKey
from nacl.secret import SecretBox
from nacl.utils import random

from package import CHANNEL,require
from publish import SCOPES

REPO="BKimble1/Youtube-videos"


def gh(*args, data=None):
    return subprocess.check_output(["gh",*args,"--repo",REPO],input=data)


def setup():
    p=argparse.ArgumentParser()
    p.add_argument("desktop_client_json",type=Path)
    p.add_argument("--key-directory",type=Path,default=Path.home()/".fgw-channel-keys")
    a=p.parse_args()
    os.umask(0o077)
    root=a.key_directory.expanduser().resolve()
    root.mkdir(mode=0o700,parents=True,exist_ok=True)
    subprocess.run(["gh","auth","status"],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    existing={line.split()[0] for line in gh("secret","list").decode().splitlines() if line.strip()}
    path=root/"keys.json"
    require(path.exists() or "FGW_DELIVERY_KEY" not in existing,"Restore the original key directory first; changing keys would strand pending episodes")
    if not path.exists():
        key=PrivateKey.generate()
        values={"FGW_DELIVERY_KEY":bytes(key),"FGW_PUBLIC_KEY":bytes(key.public_key),"FGW_CHECKPOINT_KEY":random(SecretBox.KEY_SIZE)}
        with path.open("x",encoding="ascii") as out:
            json.dump({k:base64.b64encode(v).decode() for k,v in values.items()},out)
    keys=json.loads(path.read_text())
    creds=InstalledAppFlow.from_client_secrets_file(str(a.desktop_client_json),SCOPES).run_local_server(port=0,prompt="consent",access_type="offline")
    ids=build("youtube","v3",credentials=creds,cache_discovery=False).channels().list(part="id",mine=True).execute()["items"]
    require([x["id"] for x in ids]==[CHANNEL] and creds.refresh_token,"Choose Future Got Weird in the Google account chooser")
    secret={k:getattr(creds,k) for k in ("client_id","client_secret","refresh_token")}
    gh("secret","set","FGW_YOUTUBE_OAUTH",data=json.dumps(secret).encode())
    gh("secret","set","FGW_DELIVERY_KEY",data=keys["FGW_DELIVERY_KEY"].encode())
    with (root/"claude-environment.txt").open("w",encoding="ascii") as out:
        for k in ["FGW_PUBLIC_KEY","FGW_CHECKPOINT_KEY"]:
            out.write(k+"="+keys[k]+"\n")
    gh("variable","set","FGW_DELIVERY_ENABLED","--body","yes")
    print("Future Got Weird OAuth verified. Copy the two settings from",root/"claude-environment.txt","into your dedicated Claude cloud environment. Keep that file private.")


if __name__=="__main__":
    setup()
