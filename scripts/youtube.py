"""Actualiza el índice público sin descargar audio ni transmitir credenciales al navegador."""
import concurrent.futures
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

channels = json.loads(Path("scripts/channels.json").read_text())
key = os.getenv("YOUTUBE_KEY")
fixture = os.getenv("FEED_DIR")


def get(endpoint, **params):
    url = "https://www.googleapis.com/youtube/v3/" + endpoint + "?" + urlencode(params)
    with urlopen(Request(url, headers={"X-Goog-Api-Key": key}), timeout=18) as res:
        return json.load(res)["items"]


def recent(channel):
    if fixture:
        raw = (Path(fixture) / (channel + ".xml")).read_bytes()
    else:
        with urlopen("https://www.youtube.com/feeds/videos.xml?channel_id=" + channel, timeout=16) as res:
            raw = res.read(2_000_000)
    entries = ET.fromstring(raw).findall("{*}entry")
    return [(e.findtext("{*}videoId"), e.findtext("{*}title"), e.findtext("{*}published"), e.findtext("{*}author/{*}name"))
            for e in entries if e.findtext("{*}channelId") == channel]


def extended(channel):
    info = get("channels", part="contentDetails", id=channel)
    uploads = info[0]["contentDetails"]["relatedPlaylists"]["uploads"]
    items = get("playlistItems", part="contentDetails", playlistId=uploads, maxResults=50)
    ids = ",".join(i["contentDetails"]["videoId"] for i in items)
    videos = get("videos", part="snippet,status", id=ids)
    return [(v["id"],v["snippet"]["title"],v["snippet"]["publishedAt"],v["snippet"]["channelTitle"])
            for v in videos if v["status"].get("embeddable") and v["snippet"]["channelId"] == channel
            and v["status"]["privacyStatus"] == "public" and v["snippet"]["categoryId"] == "10"]


def read(pair):
    artist, channel = pair
    if not re.fullmatch(r"UC[\w-]{22}", channel):
        raise ValueError(artist)
    rows = []
    if key:
        try:
            rows = extended(channel)
        except Exception as exc:
            print("Data API", artist, type(exc).__name__, file=sys.stderr)
    if not rows:
        try:
            rows = recent(channel)
        except Exception as exc:
            print("Atom", artist, type(exc).__name__, file=sys.stderr)
    return [dict(id=i, title=t, artist=artist, channel=name, channelId=channel, date=date[:10])
            for i,t,date,name in rows if re.fullmatch(r"[a-zA-Z0-9_-]{11}",i or "") and t and name and date]


with concurrent.futures.ThreadPoolExecutor(4) as pool:
    batches = list(pool.map(read, channels.items()))
items = {v["id"]: v for batch in batches for v in batch}
if not batches[0] or sum(bool(b) for b in batches) < len(channels)*0.8:
    sys.exit("Cobertura insuficiente. Se conserva el índice anterior.")
output = {"updated": int(time.time()), "items": list(items.values())}
Path("public/youtube.json").write_text(json.dumps(output,ensure_ascii=False,separators=(',',':'))+"\n")
print(len(items), "publicaciones de",sum(bool(b) for b in batches),"canales")
