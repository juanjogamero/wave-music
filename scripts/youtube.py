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
# A bounded run avoids exhausting the project quota. Explicitly report truncation.
max_pages = max(1, min(100, int(os.getenv("YOUTUBE_HISTORY_PAGES", "60"))))


def get(endpoint, **params):
    url = "https://www.googleapis.com/youtube/v3/" + endpoint + "?" + urlencode(params)
    with urlopen(Request(url, headers={"X-Goog-Api-Key": key}), timeout=18) as res:
        return json.load(res)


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
    info = get("channels", part="contentDetails", id=channel)["items"]
    uploads = info[0]["contentDetails"]["relatedPlaylists"]["uploads"]
    token = ""
    seen = set()
    rows = []
    for _ in range(max_pages):
        params = dict(part="contentDetails", playlistId=uploads, maxResults=50)
        if token:
            params["pageToken"] = token
        page = get("playlistItems", **params)
        ids = list(dict.fromkeys(i["contentDetails"]["videoId"] for i in page["items"]
                                 if i.get("contentDetails", {}).get("videoId")))
        if ids:
            videos = get("videos", part="snippet,status", id=",".join(ids))["items"]
            rows.extend((v["id"],v["snippet"]["title"],v["snippet"]["publishedAt"],v["snippet"]["channelTitle"],v["status"].get("embeddable") is True)
                        for v in videos if v["snippet"]["channelId"] == channel
                        and v["status"]["privacyStatus"] == "public" and v["snippet"]["categoryId"] == "10")
        token = page.get("nextPageToken", "")
        if not token:
            return rows, True
        if token in seen:
            raise ValueError("Token de paginación repetido")
        seen.add(token)
    return rows, False


def read(pair):
    artist, channel = pair
    if not re.fullmatch(r"UC[\w-]{22}", channel):
        raise ValueError(artist)
    rows = []
    mode = "recent"
    complete = False
    if key and not fixture:
        try:
            rows, complete = extended(channel)
            mode = "api"
        except Exception as exc:
            print("Data API", artist, type(exc).__name__, file=sys.stderr)
            # Do not silently downgrade an existing historical index to the latest feed.
            return [], {"artist": artist, "mode": "failed", "complete": False}
    else:
        try:
            rows = recent(channel)
        except Exception as exc:
            print("Atom", artist, type(exc).__name__, file=sys.stderr)
    result = [dict(id=i, title=t, artist=artist, channel=name, channelId=channel, date=date[:10],
                   **({"music": True, "embeddable": flags[0]} if mode == "api" and flags else {}))
              for i,t,date,name,*flags in rows if re.fullmatch(r"[a-zA-Z0-9_-]{11}",i or "") and t and name and date]
    return result, {"artist": artist, "mode": mode, "complete": complete, "count": len(result)}


def main():
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        results = list(pool.map(read, channels.items()))
    batches = [rows for rows, _ in results]
    coverage = [status for _, status in results]
    items = {v["id"]: v for batch in batches for v in batch}
    if not batches[0] or sum(bool(b) for b in batches) < len(channels)*0.8:
        sys.exit("Cobertura insuficiente. Se conserva el índice anterior.")
    path = Path("public/youtube.json")
    if path.exists():
        previous = json.loads(path.read_text())
        previous_api = any(v.get("music") for v in previous.get("items", []))
        if previous_api and (not key or any(x["mode"] == "failed" for x in coverage)):
            sys.exit("No se sustituye un histórico API por un índice incompleto. Se conserva el anterior.")
    profiles = {}
    if key and not fixture:
        try:
            channel_data = get("channels", part="snippet", id=",".join(channels.values()))["items"]
            for entry in channel_data:
                snippet = entry.get("snippet", {})
                thumbs = snippet.get("thumbnails", {})
                image = (thumbs.get("high") or thumbs.get("medium") or thumbs.get("default") or {}).get("url")
                profiles[entry["id"]] = {"image": image, "description": snippet.get("description", "")[:1000]}
        except Exception as exc:
            print("Perfiles de artistas", type(exc).__name__, file=sys.stderr)
    output = {"updated": int(time.time()), "items": list(items.values()), "coverage": coverage, "profiles": profiles}
    print("Perfiles de canal recuperados:", len(profiles))
    path.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':'))+"\n")
    print(len(items), "publicaciones de",sum(bool(b) for b in batches),"canales")
    print("Canales recorridos hasta el final:", sum(x["complete"] for x in coverage))
    print("Modo:", "Data API" if key and not fixture else "publicaciones recientes (sin histórico)")


if __name__ == "__main__":
    main()
