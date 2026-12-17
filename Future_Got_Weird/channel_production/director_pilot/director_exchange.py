"""Non-publishing encrypted exchange for a single FGW director pilot."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
from nacl.public import PrivateKey, PublicKey, SealedBox
from nacl.exceptions import CryptoError
from nacl.secret import SecretBox

SCHEMA = 1
BLOCK = 8 * 1024 * 1024
MAX = 128 * 1024 * 1024
KINDS = {"render", "feedback"}


def require(check, message):
    if not check:
        raise ValueError(message)


def hex_id(v):
    return isinstance(v, str) and re.fullmatch(r"[a-f0-9]{64}", v) is not None


def sha(b):
    return hashlib.sha256(b).hexdigest()


def file_digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def check_link(kind, version, parent):
    require(kind in KINDS and type(version) is int and 1 <= version <= 21, "Invalid kind/version")
    if kind == "render" and version == 1:
        require(parent == "", "Initial render has no parent correction")
    else:
        require(hex_id(parent), "Expected the exact input SHA-256")


def verify_video(p):
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height:format=duration",
         "-of", "json", str(p)], check=True, capture_output=True, text=True)
    data = json.loads(probe.stdout)
    duration = float(data["format"]["duration"])
    streams = data["streams"]
    require(1 <= duration <= 180, "Not a Short duration")
    require(any(s["codec_type"] == "video" and s.get("height", 0) > s.get("width", 0) for s in streams),
            "Expected a vertical MP4")
    require(any(s["codec_type"] == "audio" for s in streams), "No audio stream")
    subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(p),
                    "-map", "0:v:0", "-map", "0:a:0", "-f", "null", "-"], check=True)


def generate(p):
    key = PrivateKey.generate()
    fd = os.open(p, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(bytes(key).hex() + "\n")
    return bytes(key.public_key).hex()


def wrap_key(src, dest, restore=False):
    # Only the already-authorized producer may use its checkpoint environment.
    key = os.environ.get("FGW_CHECKPOINT_KEY")
    require(key is not None, "Producer checkpoint key is unavailable")
    protector = SecretBox(base64.b64decode(key, validate=True))
    raw = src.read_bytes()
    if restore:
        raw = protector.decrypt(raw)
    require(hex_id(raw.decode().strip()), "Expected a pilot private key")
    with os.fdopen(
        os.open(dest, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "wb"
    ) as stream:
        stream.write(raw if restore else protector.encrypt(raw))


def box(public):
    require(hex_id(public), "Invalid public key")
    return SealedBox(PublicKey(bytes.fromhex(public)))


def seal(src, dest, key, kind, version, parent):
    check_link(kind, version, parent)
    size = src.stat().st_size
    require(0 < size <= (MAX if kind == "render" else 65536), "File outside size limit")
    if kind == "render":
        verify_video(src)
    else:
        require(bool(src.read_text(encoding="utf-8").strip()), "Empty correction")
    pk = box(key)
    dest.mkdir(parents=True, exist_ok=False)
    try:
        parts = []
        h = hashlib.sha256()
        with src.open("rb") as f:
            while data := f.read(BLOCK):
                h.update(data)
                ciphertext = pk.encrypt(data)
                (dest / f"{len(parts):02d}.sealed").write_bytes(ciphertext)
                parts.append(sha(ciphertext))
        manifest = dict(schema=SCHEMA, kind=kind, version=version, input_sha256=parent,
                        file_sha256=h.hexdigest(), bytes=size, parts=parts)
        (dest / "manifest.json").write_text(json.dumps(manifest, sort_keys=True) + "\n")
        return manifest
    except BaseException:
        for p in dest.iterdir():
            p.unlink()
        dest.rmdir()
        raise


def unseal(src, dest, private, kind, version, parent):
    check_link(kind, version, parent)
    require(not dest.exists(), "Refusing to overwrite version")
    p = src / "manifest.json"
    require(p.stat().st_size <= 4096, "Manifest too large")
    m = json.loads(p.read_text())
    require((m["schema"], m["kind"], m["version"], m["input_sha256"]) ==
            (SCHEMA, kind, version, parent), "Manifest is stale or for a different pass")
    size, parts = m["bytes"], m["parts"]
    require(type(size) is int and 0 < size <= (MAX if kind == "render" else 65536), "Invalid length")
    require(type(parts) is list and len(parts) == (size + BLOCK - 1) // BLOCK and all(map(hex_id, parts)),
            "Invalid chunk index")
    sk = SealedBox(PrivateKey(bytes.fromhex(private.read_text().strip())))
    fd, tmpname = tempfile.mkstemp(dir=dest.parent, suffix=".mp4" if kind == "render" else ".txt")
    tmp = Path(tmpname)
    try:
        with os.fdopen(fd, "wb") as out:
            for i, digest in enumerate(parts):
                p = src / f"{i:02d}.sealed"
                length = min(BLOCK, size - BLOCK*i)
                if p.is_file():
                    require(p.stat().st_size == length + 48, "Incorrect ciphertext length")
                    data = p.read_bytes()
                else:
                    # Small feedback chunks may use the connector's UTF-8 file route.
                    require(kind == "feedback", "Missing render chunk")
                    encoded = p.with_suffix(".sealed.b64")
                    require(encoded.stat().st_size <= 4*((length + 50)//3) + 1, "Oversized encoded chunk")
                    data = base64.b64decode(encoded.read_bytes().strip(), validate=True)
                    require(len(data) == length + 48, "Incorrect decoded ciphertext length")
                require(sha(data) == digest, "Chunk integrity mismatch")
                out.write(sk.decrypt(data))
        require(tmp.stat().st_size == size and file_digest(tmp) == m["file_sha256"], "File hash mismatch")
        if kind == "render":
            verify_video(tmp)
        else:
            require(bool(tmp.read_text(encoding="utf-8").strip()), "Invalid correction text")
        os.link(tmp, dest)  # Atomic no-replace even if two workers race.
        return m
    finally:
        tmp.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    cmds = parser.add_subparsers(dest="action", required=True)
    g = cmds.add_parser("keygen")
    g.add_argument("private", type=Path)
    for name in ("wrap-key", "restore-key"):
        c = cmds.add_parser(name)
        c.add_argument("src", type=Path)
        c.add_argument("dest", type=Path)
    for name in ("seal", "unseal"):
        c = cmds.add_parser(name)
        c.add_argument("src", type=Path)
        c.add_argument("dest", type=Path)
        c.add_argument("--public" if name == "seal" else "--private", required=True,
                       type=str if name == "seal" else Path)
        c.add_argument("--kind", choices=sorted(KINDS), required=True)
        c.add_argument("--version", type=int, required=True)
        c.add_argument("--input-sha", default="")
    a = parser.parse_args()
    try:
        if a.action == "keygen":
            print(generate(a.private))
        elif a.action in ("wrap-key", "restore-key"):
            wrap_key(a.src, a.dest, restore=a.action == "restore-key")
        else:
            func, key = (seal, a.public) if a.action == "seal" else (unseal, a.private)
            print(json.dumps(func(a.src, a.dest, key, a.kind, a.version, a.input_sha)))
    except (ValueError, CryptoError, OSError, KeyError, TypeError, subprocess.CalledProcessError) as e:
        parser.exit(1, f"Exchange rejected: {type(e).__name__}: {e}\n")


if __name__ == "__main__":
    main()
