"""Exercise official upload pagination without network or credentials."""
import importlib.util
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("wave_youtube", "scripts/youtube.py")
yt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(yt)
channel = "UCca7FqUEssNMZueJT8Jn4KA"

def video(id_, title, date):
    return {"id": id_, "snippet": {"title": title, "publishedAt": date,
            "channelTitle": "JC Reyes", "channelId": channel, "categoryId": "10"},
            "status": {"privacyStatus": "public", "embeddable": True}}

class HistoryTest(unittest.TestCase):
    def test_reads_older_pages_and_does_not_stop_at_first_fifty(self):
        def get(endpoint, **params):
            if endpoint == "channels":
                return {"items": [{"contentDetails": {"relatedPlaylists": {"uploads": "UUca7FqUEssNMZueJT8Jn4KA"}}}]}
            if endpoint == "playlistItems":
                if params.get("pageToken") == "old":
                    return {"items": [{"contentDetails": {"videoId": "bbbbbbbbbbb"}}]}
                return {"items": [{"contentDetails": {"videoId": "aaaaaaaaaaa"}}], "nextPageToken": "old"}
            return {"items": [video(params["id"], "Tema antiguo" if params["id"] == "bbbbbbbbbbb" else "Tema nuevo", "2017-01-01" if params["id"] == "bbbbbbbbbbb" else "2026-01-01")]}
        with patch.object(yt, "get", side_effect=get), patch.object(yt, "max_pages", 20):
            rows, complete = yt.extended(channel)
        self.assertTrue(complete)
        self.assertEqual([row[1] for row in rows], ["Tema nuevo", "Tema antiguo"])

    def test_cap_is_not_reported_as_complete(self):
        def get(endpoint, **params):
            if endpoint == "channels":
                return {"items": [{"contentDetails": {"relatedPlaylists": {"uploads": "uploads"}}}]}
            return {"items": [], "nextPageToken": "more"}
        with patch.object(yt, "get", side_effect=get), patch.object(yt, "max_pages", 1):
            rows, complete = yt.extended(channel)
        self.assertFalse(complete)
        self.assertEqual(rows, [])

if __name__ == "__main__":
    unittest.main()
