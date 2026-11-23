"""Offline tests for app.py: Google, YouTube, Meta and Gemini are replaced by a fake HTTP transport (no network).
Run:  cd server/api && python3 -m pytest -q test_app.py   (needs: pip install pytest)"""
import base64, hashlib, hmac, json, os, tempfile, time, urllib.parse

D = tempfile.mkdtemp()
os.environ.update(PUBLIC_URL="http://testserver", GOOGLE_CLIENT_ID="gid", GOOGLE_CLIENT_SECRET="gsec", META_APP_ID="mid", META_APP_SECRET="msec",
                  TOKEN_KEY=base64.urlsafe_b64encode(b"k" * 32).decode(), DB_PATH=D + "/t.db", TMP_DIR=D + "/tmp",
                  GEMINI_API_KEY="test-gemini-key", GEMINI_MODEL="gemini-3.5-flash-lite")
import httpx  # noqa: E402
import app as A  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

CALLS = []
IG_POLLS = {"n": 0}


def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).rstrip(b"=").decode()


def fake(req: httpx.Request):
    u, CALLS_ = str(req.url), CALLS
    CALLS_.append((req.method, u.split("?")[0]))
    if u.startswith(A.GOOGLE_TOKEN):
        body = urllib.parse.parse_qs(req.content.decode())
        if body.get("grant_type") == ["refresh_token"]:
            return httpx.Response(200, json={"access_token": "yt-new", "expires_in": 3600})
        code = body["code"][0]
        sub = "sub-" + code
        idt = "x." + b64({"aud": "gid", "iss": "https://accounts.google.com", "exp": int(time.time()) + 600, "sub": sub, "email": code + "@gmail.com", "name": code}) + ".y"
        scope = "openid email profile" + (" " + A.YT_SCOPE if code.startswith("yt") else "") + (" " + A.YT_READ if code.startswith("ytr") else "")
        return httpx.Response(200, json={"id_token": idt, "access_token": "yt-acc", "refresh_token": "yt-ref", "expires_in": 3600, "scope": scope})
    if u.startswith(A.GOOGLE_REVOKE): return httpx.Response(200)
    if u.startswith(A.YT_UPLOAD) and req.method == "POST":
        assert req.headers["authorization"].startswith("Bearer ")
        assert json.loads(req.content)["status"]["privacyStatus"] == "private"
        return httpx.Response(200, headers={"Location": "https://upload.example/session1"})
    if u.startswith("https://upload.example/session1"):
        assert len(req.content) == 5000
        return httpx.Response(200, json={"id": "VID123"})
    if "/oauth/access_token" in u: return httpx.Response(200, json={"access_token": "meta-user"})
    if u.endswith("/me") or "/me?" in u: return httpx.Response(200, json={"id": "fbuser1"})
    if "/me/accounts" in u:
        return httpx.Response(200, json={"data": [{"id": "page1", "name": "My Page", "access_token": "page-tok",
                                                    "instagram_business_account": {"id": "ig1", "username": "creator"}},
                                                   {"id": "page2", "name": "Other", "access_token": "page2-tok"}]})
    if u.startswith(A.YT_API + "/channels"):
        return httpx.Response(200, json={"items": [{"id": "UC1", "snippet": {"title": "Aditya Gaming", "customUrl": "@adi", "thumbnails": {"default": {"url": "https://yt.example/a.jpg"}}},
                                                    "statistics": {"subscriberCount": "1200", "videoCount": "40", "viewCount": "99000"},
                                                    "contentDetails": {"relatedPlaylists": {"uploads": "UU1"}}}]})
    if u.startswith(A.YT_API + "/playlistItems"): return httpx.Response(200, json={"items": [{"contentDetails": {"videoId": "v1"}}]})
    if u.startswith(A.YT_API + "/videos"):
        return httpx.Response(200, json={"items": [{"id": "v1", "contentDetails": {"duration": "PT45S"}, "snippet": {"channelId": "UC1", "title": "Clip", "publishedAt": "2026-11-20T10:00:00Z", "thumbnails": {"medium": {"url": "https://yt.example/v1.jpg"}}},
                                                    "statistics": {"viewCount": "500", "likeCount": "20", "commentCount": "3"}}]})
    if req.method == "GET" and u.startswith(A.GRAPH_URL + "/ig1/media"):
        return httpx.Response(200, json={"data": [{"caption": "Hello", "media_type": "VIDEO", "thumbnail_url": "https://ig.example/t.jpg",
                                                   "permalink": "https://www.instagram.com/reel/x/", "timestamp": "2026-11-21T09:00:00+0000", "like_count": 7, "comments_count": 1}]})
    if req.method == "GET" and u.startswith(A.GRAPH_URL + "/ig1?"):
        return httpx.Response(200, json={"username": "creator", "name": "Creator", "followers_count": 5000, "media_count": 80})
    if req.method == "GET" and u.startswith(A.GRAPH_URL + "/page1/posts"):
        return httpx.Response(200, json={"data": [{"message": "New video", "created_time": "2026-11-21T09:00:00+0000", "permalink_url": "https://www.facebook.com/p/1"}]})
    if req.method == "GET" and u.startswith(A.GRAPH_URL + "/page1?"):
        return httpx.Response(200, json={"name": "My Page", "link": "https://www.facebook.com/mypage", "followers_count": 300})
    if req.method == "GET" and u.startswith(A.GRAPH_URL + "/page2"):
        return httpx.Response(400, json={"error": {"message": "Error validating access token: OAuth"}})
    if u.startswith(A.GRAPH_URL + "/ig1/media_publish"): return httpx.Response(200, json={"id": "M1"})
    if u.startswith(A.GRAPH_URL + "/ig1/media"): return httpx.Response(200, json={"id": "C1", "uri": "https://rupload.example/C1"})
    if u.startswith("https://rupload.example/C1"):
        assert req.headers["authorization"] == "OAuth page-tok" and req.headers["file_size"] == "5000"
        return httpx.Response(200, json={"success": True})
    if u.startswith(A.GRAPH_URL + "/C1"):
        IG_POLLS["n"] += 1
        return httpx.Response(200, json={"status_code": "FINISHED" if IG_POLLS["n"] > 1 else "IN_PROGRESS"})
    if u.startswith(A.GRAPH_URL + "/M1"): return httpx.Response(200, json={"permalink": "https://www.instagram.com/reel/abc/"})
    if u.startswith(A.GRAPH_VIDEO + "/page1/videos"):
        assert b"page-tok" in req.content
        return httpx.Response(200, json={"id": "FBV1"})
    if "/permissions" in u: return httpx.Response(200, json={"success": True})
    if u.startswith(A.YTA_URL):
        q = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(u).query))
        if YTA["mode"] == "denied": return httpx.Response(403, json={"error": {"message": "Insufficient Permission"}})
        assert q["ids"] == "channel==MINE"
        dim, mets = q.get("dimensions"), q["metrics"].split(",")
        hdr = ([{"name": dim}] if dim else []) + [{"name": m} for m in mets]
        if dim == "elapsedVideoTimeRatio": rows = [[i / 100, 1 - i / 150, 1.1] for i in range(1, 101)]
        elif dim == "insightTrafficSourceType": rows = [["SHORTS", 300], ["YT_SEARCH", 120]]
        elif dim == "day": rows = [["2026-11-01", 40, 2], ["2026-11-02", 55, 1]]
        elif dim == "video": rows = [["v1", 500, 61.5]]
        else: rows = [[float(i + 10) for i in range(len(mets))]]
        return httpx.Response(200, json={"columnHeaders": hdr, "rows": rows})
    if u.startswith("https://generativelanguage.googleapis.com"):
        YTA["gemini"].append(json.loads(req.content)["contents"][0]["parts"][0]["text"])
        j = {"verdict": "Strong hook, weak middle.", "worked": ["Shorts feed brought 300 views"], "hurt": ["Viewers leave at 40%"],
             "fixes": ["Cut the intro to 2 seconds", "Add a twist at 35%", "Pin a comment"], "title_ideas": ["Better title"]}
        return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(j)}]}, "finishReason": "STOP"}]})
    return httpx.Response(404, json={"error": {"message": "unexpected " + u}})


YTA = {"mode": "ok", "gemini": []}


A.http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake))
_sleep = A.asyncio.sleep
A.asyncio.sleep = lambda s: _sleep(0)
H = {"x-toolsaku": "1", "origin": "http://testserver"}


def client():
    return TestClient(A.app, base_url="http://testserver", follow_redirects=False)


def google_login(c, then, code, back="/long-video-to-shorts/"):
    r = c.get(f"/api/connect/{then}", params={"back": back})
    assert r.status_code == 303 and r.headers["location"].startswith(A.GOOGLE_AUTH)
    q = urllib.parse.parse_qs(urllib.parse.urlsplit(r.headers["location"]).query)
    assert q["redirect_uri"] == ["http://testserver/api/auth/google/callback"] and q["code_challenge_method"] == ["S256"]
    return c.get("/api/auth/google/callback", params={"state": q["state"][0], "code": code}), q


def wait(c, jid):
    for _ in range(50):
        r = c.get("/api/post/status/" + jid).json()
        if r["status"] != "working": return r
        time.sleep(0.05)
    return r


def test_logged_out_me_and_csrf():
    with client() as c:
        assert c.get("/api/me").json()["user"] is None
        assert c.post("/api/logout").status_code == 403
        assert c.post("/api/logout", headers={"x-toolsaku": "1", "origin": "https://evil.example"}).status_code == 403
        assert c.post("/api/account/delete", headers=H).status_code == 401


def test_open_redirect_blocked():
    assert A.safe_back("//evil.com") == "/" and A.safe_back("https://evil.com") == "/" and A.safe_back("/a/?b=1") == "/a/?b=1"


def test_state_reuse_rejected():
    with client() as c:
        r, q = google_login(c, "youtube", "yt1")
        again = c.get("/api/auth/google/callback", params={"state": q["state"][0], "code": "yt1"})
        assert "account_error=expired" in again.headers["location"]


def test_youtube_flow_post_disconnect_delete():
    with client() as c:
        r, q = google_login(c, "youtube", "yt2")
        assert "youtube.upload" in q["scope"][0] and q["access_type"] == ["offline"]
        assert r.headers["location"] == "/long-video-to-shorts/?connected=youtube"
        assert "httponly" in r.headers["set-cookie"].lower() and "samesite=lax" in r.headers["set-cookie"].lower()
        me = c.get("/api/me").json()
        assert me["user"]["email"] == "yt2@gmail.com" and me["connections"][0]["provider"] == "youtube"
        # token is stored encrypted, never in clear
        raw = open(os.environ["DB_PATH"], "rb").read()
        assert b"yt-ref" not in raw and b"yt-acc" not in raw
        cid = me["connections"][0]["id"]
        r = c.post("/api/post/youtube", headers=H, data={"connection_id": cid, "title": "Hi #Shorts"}, files={"file": ("a.mp4", b"0" * 5000, "video/mp4")})
        assert r.status_code == 200, r.text
        s = wait(c, r.json()["job"])
        assert s == {"status": "done", "step": "uploading", "url": "https://www.youtube.com/shorts/VID123", "error": None}
        assert not os.listdir(os.environ["TMP_DIR"])  # temp video deleted
        assert c.post(f"/api/connections/{cid}/disconnect", headers=H).json() == {"ok": True}
        assert ("POST", A.GOOGLE_REVOKE) in CALLS
        assert c.get("/api/me").json()["connections"] == []
        assert c.post("/api/account/delete", headers=H).json() == {"ok": True}
        assert c.get("/api/me").json()["user"] is None


def test_meta_instagram_and_facebook():
    with client() as c:
        r, q = google_login(c, "instagram", "plain1")
        assert "youtube.upload" not in q["scope"][0]
        assert r.headers["location"].startswith("/api/connect/instagram?")
        r = c.get(r.headers["location"])
        assert r.headers["location"].startswith(A.FB_DIALOG)
        mq = urllib.parse.parse_qs(urllib.parse.urlsplit(r.headers["location"]).query)
        assert "instagram_content_publish" in mq["scope"][0]
        r = c.get("/api/connect/meta/callback", params={"state": mq["state"][0], "code": "m1"})
        assert r.headers["location"] == "/long-video-to-shorts/?connected=instagram"
        ig = [x for x in c.get("/api/me").json()["connections"] if x["provider"] == "instagram"]
        assert ig == [{"id": ig[0]["id"], "provider": "instagram", "name": "@creator"}]
        r = c.post("/api/post/instagram", headers=H, data={"connection_id": ig[0]["id"], "caption": "Hello"}, files={"file": ("a.mp4", b"0" * 5000, "video/mp4")})
        s = wait(c, r.json()["job"])
        assert s["status"] == "done" and s["url"] == "https://www.instagram.com/reel/abc/", s
        # WebM is refused for Instagram
        r = c.post("/api/post/instagram", headers=H, data={"connection_id": ig[0]["id"]}, files={"file": ("a.webm", b"0" * 10, "video/webm")})
        assert r.status_code == 415
        # Facebook: already logged in, so straight to Meta
        r = c.get("/api/connect/facebook", params={"back": "/"})
        mq = urllib.parse.parse_qs(urllib.parse.urlsplit(r.headers["location"]).query)
        assert "pages_manage_posts" in mq["scope"][0]
        r = c.get("/api/connect/meta/callback", params={"state": mq["state"][0], "code": "m2"})
        fb = [x for x in c.get("/api/me").json()["connections"] if x["provider"] == "facebook"]
        assert sorted(x["name"] for x in fb) == ["My Page", "Other"]
        p1 = [x for x in fb if x["name"] == "My Page"][0]
        r = c.post("/api/post/facebook", headers=H, data={"connection_id": p1["id"], "title": "T"}, files={"file": ("a.mp4", b"0" * 5000, "video/mp4")})
        s = wait(c, r.json()["job"])
        assert s["status"] == "done" and s["url"] == "https://www.facebook.com/FBV1", s


def test_other_user_cannot_use_connection():
    with client() as a, client() as b:
        google_login(a, "youtube", "yt3")
        cid = a.get("/api/me").json()["connections"][0]["id"]
        google_login(b, "youtube", "yt4")
        r = b.post("/api/post/youtube", headers=H, data={"connection_id": cid}, files={"file": ("a.mp4", b"0" * 10, "video/mp4")})
        assert r.status_code == 404
        assert b.post(f"/api/connections/{cid}/disconnect", headers=H).status_code == 404


def test_meta_data_deletion_callback():
    with client() as c:
        r, _ = google_login(c, "facebook", "plain2")
        r = c.get(r.headers["location"])
        mq = urllib.parse.parse_qs(urllib.parse.urlsplit(r.headers["location"]).query)
        c.get("/api/connect/meta/callback", params={"state": mq["state"][0], "code": "m3"})
        assert any(x["provider"] == "facebook" for x in c.get("/api/me").json()["connections"])
        payload = b64({"user_id": "fbuser1", "algorithm": "HMAC-SHA256"})
        sig = base64.urlsafe_b64encode(hmac.new(b"msec", payload.encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
        r = c.post("/api/meta/data-deletion", data={"signed_request": sig + "." + payload})
        assert r.status_code == 200 and r.json()["confirmation_code"]
        assert not any(x["provider"] != "youtube" for x in c.get("/api/me").json()["connections"])
        assert c.post("/api/meta/data-deletion", data={"signed_request": "bad." + payload}).status_code == 400
        assert c.get("/api/meta/deletion-status", params={"code": r.json()["confirmation_code"]}).json()["status"] == "deleted"


# ---- AI Stream Moment Finder ----------------------------------------------------------
VID = "abcDEF12345"
SMX = {}


def sm_reset(**kw):
    A.SM_CACHE.clear(); A.SM_SIGNALS.clear(); A.SM_HITS.clear()
    SMX.clear(); SMX.update(dict(watch_status=200, private=False, chat=True, captions=True, heat=True, seek=True, gemini="ok", chat_calls=[], gemini_body=[]))
    SMX.update(kw)


def watch_html():
    player = {"playabilityStatus": {"status": "LOGIN_REQUIRED", "reason": "This video is private"} if SMX["private"] else {"status": "OK"},
              "videoDetails": {"videoId": VID, "title": "GTA RP Day 5 | Police chase 😂", "author": "StreamerX", "lengthSeconds": "3600", "isLiveContent": True}}
    if SMX["captions"]:
        player["captions"] = {"playerCaptionsTracklistRenderer": {"captionTracks": [
            {"baseUrl": "https://www.youtube.com/api/timedtext?v=" + VID + "&lang=hi&kind=asr", "languageCode": "hi", "kind": "asr"},
            {"baseUrl": "https://www.youtube.com/api/timedtext?v=" + VID + "&lang=en&kind=asr", "languageCode": "en", "kind": "asr"}]}}
    data = {"contents": {"twoColumnWatchNextResults": {}}}
    if SMX["chat"]:
        data["contents"]["twoColumnWatchNextResults"]["conversationBar"] = {"liveChatRenderer": {"continuations": [{"reloadContinuationData": {"continuation": "CONT0"}}]}}
    if SMX["heat"]:
        data["frameworkUpdates"] = {"entityBatchUpdate": {"mutations": [{"payload": {"macroMarkersListEntity": {"markersList": {"markerType": "MARKER_TYPE_HEATMAP", "markers": [
            {"startMillis": str(i * 36000), "durationMillis": "36000", "intensityScoreNormalized": 1.0 if i == 75 else 0.1} for i in range(100)]}}}}]}}
    return ('<html><script>window["ytInitialPlayerResponse"] = null;</script><script>var ytInitialPlayerResponse = ' + json.dumps(player) + ';var meta = {};</script>'
            '<script>ytcfg.set({"INNERTUBE_API_KEY":"KEY1","INNERTUBE_CONTEXT":{"client":{"clientName":"WEB","clientVersion":"2.20241101"}}});</script>'
            '<script>var ytInitialData = ' + json.dumps(data) + ';</script></html>')


def chat_page(start_ms):
    acts = []
    for k, off in enumerate(range(start_ms, start_ms + 60000, 2000)):
        n = 15 if 900000 <= off < 930000 else 1  # a chat spike at 15:00
        txt = "KEKW 😂 clip it" if n > 1 else "hello"
        acts.append({"replayChatItemAction": {"videoOffsetTimeMsec": str(off), "actions": [
            {"addChatItemAction": {"item": {"liveChatTextMessageRenderer": {"id": f"m{off}-{j}", "message": {"runs": [{"text": txt.split(" ")[0] + " "}, {"emoji": {"emojiId": "😂", "shortcuts": [":joy:"]}}, {"text": " clip it" if n > 1 else ""}]}}}}}
            for j in range(n)]}})
    nxt = start_ms + 60000
    conts = [{"liveChatReplayContinuationData": {"continuation": f"C:{nxt}"}}] if nxt < 3600000 else [{"playerSeekContinuationData": {"continuation": "END"}}]
    return {"continuationContents": {"liveChatContinuation": {"actions": acts, "continuations": conts}}}


ACX = {"mode": "ok", "bodies": [], "models": []}


def ac_answer():
    j = {"titles": ["Bhai police chase mein kya ho gaya 😱", "Bhai police chase mein kya ho gaya 😱", "GTA RP ka sabse funny din"],
         "captions": ["Chase dekh ke hasi nahi rukegi 😂"], "descriptions": ["Line one\nLine two"],
         "hashtags": ["#GTARP", "gta5", "#Police Chase", "#"]}
    return {"candidates": [{"content": {"parts": [{"text": json.dumps(j, ensure_ascii=False)}]}, "finishReason": "STOP"}]}


def ac_reset(mode="ok"):
    A.AC_CACHE.clear(); A.AC_HITS.clear(); ACX.update(mode=mode, bodies=[], models=[])


def ac_post(c, headers=None, **kw):
    body = {"topic": "GTA RP police chase", "lang": "hinglish", "tone": "fun", "platform": "shorts"}
    body.update(kw)
    return c.post("/api/ai-captions", headers=SMH if headers is None else headers, json=body)


def gemini_answer():
    ms = [{"start_sec": 2695, "end_sec": 2740, "title": "Bhai police ne pakad liya", "hook": "Jab plan fail ho jaye 😂", "why": "Most replayed peak 1.0", "score": 95},
          {"start_sec": 2700, "end_sec": 2745, "title": "Duplicate", "hook": "dup", "why": "dup", "score": 80},
          {"start_sec": 895, "end_sec": 940, "title": "KEKW moment", "hook": "Chat lost it", "why": "Chat x15 with KEKW", "score": 90},
          {"start_sec": 100, "end_sec": 90, "title": "Bad range", "hook": "h", "why": "w", "score": 40},
          {"start_sec": 5000, "end_sec": 5100, "title": "Past the end", "hook": "h", "why": "w", "score": 30},
          {"start_sec": "x", "end_sec": 5, "title": "Junk", "hook": "", "why": "", "score": 10}]
    return {"candidates": [{"content": {"parts": [{"text": json.dumps({"moments": ms})}]}, "finishReason": "STOP"}]}


def sm_fake(req: httpx.Request):
    u = str(req.url)
    if u.startswith(A.YT_WATCH):
        if SMX["watch_status"] != 200: return httpx.Response(SMX["watch_status"], text="Too many requests")
        assert "CONSENT=" in req.headers["cookie"] and req.headers["accept-language"].startswith("en")
        return httpx.Response(200, text=watch_html())
    if u.startswith("https://www.youtube.com/api/timedtext"):
        assert "lang=en" in u and "fmt=json3" in u  # English preferred over Hindi
        evs = [{"tStartMs": t * 1000, "dDurationMs": 4000, "segs": [{"utf8": f"line {t}"}]} for t in range(0, 3600, 10)]
        evs.append({"tStartMs": 2705000, "segs": [{"utf8": "bhai ye "}, {"utf8": "kya ho gaya"}]})
        evs.append({"tStartMs": 10, "aAppend": 1})  # event without text is skipped
        return httpx.Response(200, json={"events": evs})
    if u.startswith(A.YT_CHAT):
        assert "key=KEY1" in u
        b = json.loads(req.content)
        assert b["context"]["client"]["clientVersion"] == "2.20241101"
        c = b["continuation"]
        SMX["chat_calls"].append(c)
        if c == "CONT0":
            start = int(b["currentPlayerState"]["playerOffsetMs"]) if SMX["seek"] else 0
        else:
            start = int(c.split(":")[1])
        return httpx.Response(200, json=chat_page(start // 2000 * 2000))
    if u.startswith("https://generativelanguage.googleapis.com/"):
        assert req.headers["x-goog-api-key"] == "test-gemini-key" and ":generateContent" in u
        model = u.split("/models/")[1].split(":")[0]
        gb = json.loads(req.content)
        if "is_moment" in gb["generationConfig"]["responseSchema"]["required"]:
            return cm_gemini(req, model, gb)
        if "titles" in gb["generationConfig"]["responseSchema"]["required"]:
            ACX["bodies"].append(gb); ACX["models"].append(model)
            if ACX["mode"] == "busy-main" and model == "gemini-3.5-flash-lite":
                return httpx.Response(503, json={"error": {"message": "This model is currently experiencing high demand."}})
            if ACX["mode"] in ("ok", "busy-main"): return httpx.Response(200, json=ac_answer())
            if ACX["mode"] == "hang-main":
                if model == "gemini-3.5-flash-lite": raise httpx.ReadTimeout("hung", request=req)
                return httpx.Response(200, json=ac_answer())
            if ACX["mode"] == "busy-all": return httpx.Response(503, json={"error": {"message": "This model is currently experiencing high demand."}})
            if ACX["mode"] == "empty": return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": "{}"}]}}]})
            return httpx.Response(500, json={"error": {"message": "internal"}})
        assert model == "gemini-3.5-flash-lite" or SMX["gemini"] != "ok"
        SMX["gemini_body"].append(gb)
        if SMX["gemini"] == "ok": return httpx.Response(200, json=gemini_answer())
        if SMX["gemini"] == "badkey": return httpx.Response(400, json={"error": {"message": "API key not valid. Please pass a valid API key."}})
        return httpx.Response(500, json={"error": {"message": "internal"}})
    return None


_fake_accounts = fake
A.http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(lambda r: sm_fake(r) or _fake_accounts(r)))
SMH = {"x-toolsaku": "1", "origin": "http://testserver"}


def sm_post(c, url="https://youtu.be/" + VID, count=10, headers=SMH):
    return c.post("/api/stream-moments", headers=headers, json={"url": url, "count": count})


def test_sm_video_id_parsing():
    for u in [VID, "https://www.youtube.com/watch?v=" + VID + "&t=10s", "youtube.com/live/" + VID + "?si=x", "https://m.youtube.com/shorts/" + VID,
              "https://youtu.be/" + VID, "https://www.youtube.com/embed/" + VID]:
        assert A.yt_video_id(u) == VID, u
    for u in ["", "https://vimeo.com/123", "https://www.youtube.com/watch?v=short", "https://evil.com/watch?v=" + VID]:
        assert A.yt_video_id(u) == ""


def test_sm_parse_heatmap_both_layouts():
    new = {"x": [{"startMillis": "0", "durationMillis": "5000", "intensityScoreNormalized": 0.5}, {"startMillis": "5000", "durationMillis": "5000", "intensityScoreNormalized": 1}]}
    old = {"playerOverlays": {"markersMap": [{"key": "HEATSEEKER", "value": {"heatmap": {"heatmapRenderer": {"heatMarkers": [
        {"heatMarkerRenderer": {"timeRangeStartMillis": 10000, "markerDurationMillis": 5000, "heatMarkerIntensityScoreNormalized": 0.25}}]}}}}]}}
    assert A.parse_heatmap(new) == [(0.0, 5.0, 0.5), (5.0, 5.0, 1.0)]
    assert A.parse_heatmap(old) == [(10.0, 5.0, 0.25)]
    assert A.parse_heatmap({}) == []


def test_sm_parse_captions_and_chat():
    assert A.parse_json3({"events": [{"tStartMs": 1500, "segs": [{"utf8": "hi\n"}, {"utf8": " there"}]}, {"tStartMs": 9}]}) == [(1.5, "hi there")]
    msgs, nxt = A.parse_chat_page(chat_page(900000))
    assert nxt == "C:960000" and len(msgs) == 15 * 15 + 15
    assert msgs[0][0] == 900.0 and "KEKW" in msgs[0][2] and "😂" in msgs[0][2]
    assert A.parse_chat_page(chat_page(3540000))[1] is None  # end of replay
    sm_reset()
    player, data, key, ctx = A.parse_watch_page(watch_html())
    assert key == "KEY1" and ctx["client"]["clientName"] == "WEB" and A.chat_continuation(data) == "CONT0"
    assert A.parse_meta(player, VID)["duration_sec"] == 3600 and A.pick_caption_track(player)["languageCode"] == "en"


def test_sm_full_flow_ai_dedupe_fill_and_cache():
    sm_reset()
    with client() as c:
        r = sm_post(c, count=10)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["video"]["title"].startswith("GTA RP") and j["video"]["channel"] == "StreamerX" and j["video"]["duration_sec"] == 3600
        assert j["signals_used"] == {"heatmap": True, "captions": True, "chat": True}
        assert j["signal_detail"]["chat_coverage_pct"] > 90  # seeking spread the sample over the whole stream
        ms = j["moments"]
        assert len(ms) == 10 and [m["rank"] for m in ms] == list(range(1, 11))
        assert ms[0]["start_sec"] == 2695 and ms[0]["url"] == f"https://www.youtube.com/watch?v={VID}&t=2695s" and ms[0]["start"] == "44:55"
        assert ms[1]["start_sec"] == 895 and "Duplicate" not in [m["title"] for m in ms]
        for m in ms:
            assert 15 <= m["end_sec"] - m["start_sec"] <= 90 and 0 <= m["start_sec"] and m["end_sec"] <= 3600
        for a in ms:
            for b in ms:
                if a is not b: assert not A._overlaps(a, b), (a, b)
        assert any(m["title"].startswith("Hype spike") and m["source"] == "signal" for m in ms)
        # Gemini got JSON mode + schema and a compact prompt carrying all three signals
        g = SMX["gemini_body"][0]
        assert g["generationConfig"]["responseMimeType"] == "application/json" and g["generationConfig"]["responseSchema"]["required"] == ["moments"]
        prompt = g["contents"][0]["parts"][0]["text"]
        assert "KEKW" in prompt and "bhai ye kya ho gaya" in prompt and "|1.00|" in prompt and "Pick the 10 best" in prompt and len(prompt) < 200000
        assert len(SMX["chat_calls"]) <= A.SM_CHAT_MAX_REQ
        # second call is served from cache: no YouTube or Gemini traffic, no rate-limit hit
        n = len(SMX["chat_calls"])
        r2 = sm_post(c, count=10)
        assert r2.json()["cached"] is True and len(SMX["chat_calls"]) == n and len(SMX["gemini_body"]) == 1


def test_sm_chat_without_seek_reads_sequentially():
    sm_reset(seek=False)
    async def go():
        async with A.http() as h:
            return await A.fetch_chat(h, "CONT0", "KEY1", {"client": {"clientVersion": "2.20241101"}}, 3600)
    buckets, covered, n = A.asyncio.run(go())
    assert n > 0 and 0 in covered and buckets[30]["n"] == 225 and buckets[30]["kw"] > 225 and max(covered) >= 119
    assert len(SMX["chat_calls"]) <= A.SM_CHAT_MAX_REQ


def test_sm_missing_chat_and_captions_still_works_with_heatmap():
    sm_reset(chat=False, captions=False)
    with client() as c:
        j = sm_post(c, count=5).json()
        assert j["signals_used"] == {"heatmap": True, "captions": False, "chat": False} and len(j["moments"]) == 5


def test_sm_errors():
    with client() as c:
        sm_reset()
        assert sm_post(c, headers={}).status_code == 403
        assert sm_post(c, headers={"x-toolsaku": "1", "origin": "https://evil.example"}).status_code == 403
        r = sm_post(c, url="https://vimeo.com/1"); assert r.status_code == 400 and "YouTube link" in r.json()["detail"]
        sm_reset(watch_status=429)
        r = sm_post(c); assert r.status_code == 429 and r.json()["detail"] == "YouTube is rate-limiting the server, try again in a few minutes."
        sm_reset(private=True)
        r = sm_post(c); assert r.status_code == 403 and "private" in r.json()["detail"]
        sm_reset(chat=False, captions=False, heat=False)
        r = sm_post(c); assert r.status_code == 422 and "No signals" in r.json()["detail"]
        sm_reset(gemini="badkey")
        r = sm_post(c); assert r.status_code == 503 and "invalid" in r.json()["detail"]
        sm_reset(gemini="down")  # AI fails -> still useful: signal-ranked moments plus a warning
        r = sm_post(c, count=8); j = r.json()
        assert r.status_code == 200 and j["warning"] and len(j["moments"]) == 8 and all(m["title"].startswith("Hype spike") for m in j["moments"])
        sm_reset()
        key, A.GEMINI_API_KEY = A.GEMINI_API_KEY, ""
        try:
            r = sm_post(c); assert r.status_code == 503 and r.json()["detail"] == "AI key not set on server"
        finally:
            A.GEMINI_API_KEY = key


def test_sm_rate_limit():
    sm_reset()
    with client() as c:
        codes = [sm_post(c, count=5 + i).status_code for i in range(6)]  # different counts so the cache doesn't answer
        assert codes == [200] * 5 + [429]
        assert "Too many" in sm_post(c, count=99).json()["detail"]
        assert sm_post(c, count=5).json()["cached"] is True  # a cached answer is still served


def test_ac_ai_flow_clean_and_cache():
    ac_reset()
    with client() as c:
        r = ac_post(c)
        assert r.status_code == 200, r.text
        j = r.json()
        assert j["source"] == "ai" and j["warning"] is None and j["cached"] is False and j["lang"] == "hinglish"
        assert j["titles"] == ["Bhai police chase mein kya ho gaya 😱", "GTA RP ka sabse funny din"]  # duplicates removed
        assert j["hashtags"] == ["#GTARP", "#gta5", "#PoliceChase"]  # '#' added, spaces removed, empty tag dropped
        g = ACX["bodies"][0]
        prompt = g["contents"][0]["parts"][0]["text"]
        assert "GTA RP police chase" in prompt and "Hinglish" in prompt and "Tone: Fun" in prompt and "Reels" in prompt
        assert g["generationConfig"]["responseMimeType"] == "application/json"
        assert ac_post(c).json()["cached"] is True and len(ACX["bodies"]) == 1  # cache: no second AI call


def test_ac_kinds_and_english():
    ac_reset()
    with client() as c:
        j = ac_post(c, kinds=["hashtags"], lang="english").json()
        assert j["kinds"] == ["hashtags"] and j["titles"] == [] and j["captions"] == [] and j["hashtags"]
        prompt = ACX["bodies"][0]["contents"][0]["parts"][0]["text"]
        assert "simple, natural English" in prompt and "Return an empty list for: titles, captions, descriptions." in prompt


def test_ac_errors_and_fallback():
    with client() as c:
        ac_reset()
        assert ac_post(c, headers={}).status_code == 403
        assert ac_post(c, headers={"x-toolsaku": "1", "origin": "https://evil.example"}).status_code == 403
        r = ac_post(c, topic="a"); assert r.status_code == 400 and "at least 3" in r.json()["detail"]
        for mode in ("down", "empty"):  # AI fails -> template ideas plus a warning, not cached
            ac_reset(mode)
            j = ac_post(c, lang="english").json()
            assert j["source"] == "template" and j["warning"] and len(j["titles"]) == 8 and j["hashtags"][0] == "#GTARPPoliceChase"
            assert ac_post(c, lang="english").json()["cached"] is False
        ac_reset()
        key, A.GEMINI_API_KEY = A.GEMINI_API_KEY, ""
        try:
            j = ac_post(c).json(); assert j["source"] == "template" and "isn't set up" in j["warning"] and "Bhai" not in j["titles"][0]
        finally:
            A.GEMINI_API_KEY = key


def test_ac_rate_limit():
    ac_reset()
    with client() as c:
        codes = [ac_post(c, topic=f"topic number {i}").status_code for i in range(6)]
        assert codes == [200] * 5 + [429]
        assert "Too many AI" in ac_post(c, topic="another one").json()["detail"]
        assert ac_post(c, topic="topic number 0").json()["cached"] is True  # cached answer still served


def test_ac_busy_model_retries_then_backup():
    with client() as c:
        ac_reset("busy-main")
        j = ac_post(c).json()
        assert j["source"] == "ai" and j["model"] == "gemini-3.1-flash-lite" and j["warning"] is None
        assert ACX["models"] == ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
        ac_reset("busy-all")
        j = ac_post(c).json()
        assert j["source"] == "template" and "busy" in j["warning"] and ACX["models"] == ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"]


def test_ac_hung_model_moves_to_backup():
    with client() as c:
        ac_reset("hang-main")
        j = ac_post(c).json()
        assert j["source"] == "ai" and j["model"] == "gemini-3.1-flash-lite"
        assert ACX["models"] == ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]


def test_sm_reply_has_no_debug():
    with client() as c:
        sm_reset()
        j = sm_post(c).json()
        assert j["moments"] and "debug" not in j["signal_detail"] and "debug" not in json.dumps(j)



# ---- Long Video to Shorts AI mode: /api/clip-moments ----------------------------------------------
CMX = {"mode": "ok", "bodies": [], "models": []}
JPG = b"\xff\xd8\xff\xe0" + b"\x00\x10JFIF" + bytes(range(200))
JPG64 = base64.b64encode(JPG).decode()
BUSY = {"error": {"message": "This model is currently experiencing high demand."}}


def cm_gemini(req, model, gb):
    CMX["bodies"].append(gb); CMX["models"].append(model)
    prompt = gb["contents"][0]["parts"][0]["text"]
    mode = CMX["mode"]
    if mode == "busy-main" and model == "gemini-3.5-flash-lite": return httpx.Response(503, json=BUSY)
    if mode == "busy-all": return httpx.Response(503, json=BUSY)
    if mode == "busy-once" and len(CMX["models"]) <= 4: return httpx.Response(503, json=BUSY)  # main x2 + 2 backups busy, then free
    if mode == "down" or (mode == "fail-second" and "from 10:00 to" in prompt): return httpx.Response(500, json={"error": {"message": "internal"}})
    if mode == "hang-main" and model == "gemini-3.5-flash-lite": raise httpx.ReadTimeout("hung", request=req)
    v = ({"is_moment": False, "score": 12, "type": "other", "reason": "Lobby screen with music", "hook_title": "nothing"} if "from 10:00 to" in prompt else
         {"is_moment": True, "score": 188, "type": "clutch", "reason": "1v3 clutch with the last bullet", "hook_title": "#Last bullet 1v3 clutch 😱"})
    return httpx.Response(200, json={"candidates": [{"content": {"parts": [{"text": json.dumps(v, ensure_ascii=False)}]}, "finishReason": "STOP"}]})


def cm_reset(mode="ok"):
    A.CM_HITS.clear(); A.CM_PREFER.update(model=None, until=0.0); CMX.update(mode=mode, bodies=[], models=[])


def cm_clip(start=60, n=3, **kw):
    c = {"id": f"c{start}", "start": start, "end": start + 30, "spike": 12, "loud": [10, 20, 95, 40], "frames": [JPG64] * n, "times": [k * 10 for k in range(n)]}
    c.update(kw)
    return c


def cm_post(c, clips=None, headers=None, raw=None, **kw):
    if raw is not None:
        return c.post("/api/clip-moments", headers={**(SMH if headers is None else headers), "content-type": "application/json"}, content=raw)
    body = {"clips": [cm_clip()] if clips is None else clips, "title": "BGMI ranked push", "lang": "hinglish"}
    body.update(kw)
    return c.post("/api/clip-moments", headers=SMH if headers is None else headers, json=body)


def test_cm_verdicts_ok():
    cm_reset()
    with client() as c:
        r = cm_post(c, clips=[cm_clip(60), cm_clip(600, n=2, frames=["data:image/jpeg;base64," + JPG64] * 2, words="bhai kya clutch tha")])
        assert r.status_code == 200, r.text
        assert r.headers["cache-control"] == "no-store"
        j = r.json()
        v1, v2 = j["verdicts"]
        assert v1["id"] == "c60" and v1["ok"] and v1["is_moment"] is True and v1["score"] == 100 and v1["type"] == "clutch"
        assert v1["hook_title"] == "Last bullet 1v3 clutch 😱" and v1["reason"].startswith("1v3") and v1["model"] == "gemini-3.5-flash-lite"
        assert v2["id"] == "c600" and v2["ok"] and v2["is_moment"] is False and v2["score"] == 12  # server returns the verdict; the page drops it
        assert j["model"] == "gemini-3.5-flash-lite" and isinstance(j["ms"], int)
        assert len(CMX["bodies"]) == 2
        g = next(b for b in CMX["bodies"] if "from 1:00 to" in b["contents"][0]["parts"][0]["text"])
        parts = g["contents"][0]["parts"]
        imgs = [p["inline_data"] for p in parts if "inline_data" in p]
        assert len(imgs) == 3 and all(i["mime_type"] == "image/jpeg" and i["data"] == JPG64 for i in imgs)
        assert parts[1]["text"] == "Snapshot at 0.0 s:" and "BGMI ranked push" in parts[0]["text"] and "Hinglish" in parts[0]["text"]
        assert "10, 20, 95, 40" in parts[0]["text"] and "at about 12 s" in parts[0]["text"]
        gc = g["generationConfig"]
        assert gc["responseMimeType"] == "application/json" and gc["responseSchema"]["required"][0] == "is_moment"
        assert gc["thinkingConfig"] == {"thinkingLevel": "minimal"}
        g2 = next(b for b in CMX["bodies"] if "from 10:00 to" in b["contents"][0]["parts"][0]["text"])
        assert "bhai kya clutch tha" in g2["contents"][0]["parts"][0]["text"]


def test_cm_bad_payloads():
    cm_reset()
    with client() as c:
        assert cm_post(c, headers={}).status_code == 403
        assert cm_post(c, headers={"x-toolsaku": "1", "origin": "https://evil.example"}).status_code == 403
        assert cm_post(c, raw=b"not json").status_code == 400
        assert cm_post(c, clips=[]).status_code == 400
        r = cm_post(c, clips=[cm_clip(i * 40) for i in range(9)]); assert r.status_code == 413 and "max 8" in r.json()["detail"]
        r = cm_post(c, clips=[cm_clip(n=13)]); assert r.status_code == 413 and "max 12" in r.json()["detail"]
        big = base64.b64encode(b"\xff\xd8\xff" + b"0" * (151 * 1024)).decode()
        r = cm_post(c, clips=[cm_clip(frames=[big], times=None)]); assert r.status_code == 413 and "150 KB" in r.json()["detail"]
        r = cm_post(c, clips=[cm_clip(frames=["%%%notbase64"])]); assert r.status_code == 400 and "base64" in r.json()["detail"]
        png = base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"0" * 50).decode()
        r = cm_post(c, clips=[cm_clip(frames=[png])]); assert r.status_code == 400 and "JPEG" in r.json()["detail"]
        r = cm_post(c, clips=[cm_clip(frames=["data:image/png;base64," + png])]); assert r.status_code == 400
        assert cm_post(c, clips=[cm_clip(frames=[])]).status_code == 400
        assert cm_post(c, clips=[cm_clip(end=10)]).status_code == 400  # end before start
        assert cm_post(c, clips=[cm_clip(end=60 + 500)]).status_code == 400  # too long
        old = A.CM_MAX_BODY; A.CM_MAX_BODY = 2000
        try:
            r = cm_post(c, clips=[cm_clip(n=12)]); assert r.status_code == 413 and "12 MB" in r.json()["detail"]
        finally:
            A.CM_MAX_BODY = old
        assert CMX["bodies"] == []  # nothing bad ever reached the AI
        key, A.GEMINI_API_KEY = A.GEMINI_API_KEY, ""
        try:
            r = cm_post(c); assert r.status_code == 503 and r.json()["detail"] == "AI key not set on server"
        finally:
            A.GEMINI_API_KEY = key


def test_cm_rate_limit_counts_clips():
    cm_reset()
    with client() as c:
        codes = [cm_post(c, clips=[cm_clip(i * 40 + k * 400) for i in range(8)]).status_code for k in range(7)]  # 56 clips
        assert codes == [200] * 7
        r = cm_post(c, clips=[cm_clip(i * 40) for i in range(5)])  # 61 > 60
        assert r.status_code == 429 and "Try again in" in r.json()["detail"]
        assert cm_post(c, clips=[cm_clip(i * 40) for i in range(4)]).status_code == 200  # exactly 60 is fine


def test_cm_busy_main_moves_to_backup_and_sticks():
    with client() as c:
        cm_reset("busy-main")
        j = cm_post(c).json()
        assert j["verdicts"][0]["ok"] and j["model"] == "gemini-3.1-flash-lite"
        assert CMX["models"] == ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
        CMX["models"].clear()
        j = cm_post(c).json()  # next request starts on the backup that worked
        assert j["model"] == "gemini-3.1-flash-lite" and CMX["models"] == ["gemini-3.1-flash-lite"]
        cm_reset("hang-main")
        j = cm_post(c).json()
        assert j["model"] == "gemini-3.1-flash-lite" and CMX["models"] == ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]


def test_cm_busy_retries_once_after_wait():
    with client() as c:
        cm_reset("busy-once")
        old = A.CM_BUSY_WAIT; A.CM_BUSY_WAIT = 0
        try:
            j = cm_post(c).json()
        finally:
            A.CM_BUSY_WAIT = old
        assert j["verdicts"][0]["ok"] and j["verdicts"][0]["is_moment"]
        assert CMX["models"].count("gemini-3.5-flash-lite") == 3  # 2 busy tries, then the retry after the wait worked
        cm_reset("down")  # a 5xx that isn't "busy" is not retried
        A.CM_BUSY_WAIT = 0
        try:
            n0 = len(CMX["models"]); cm_post(c); n1 = len(CMX["models"])
        finally:
            A.CM_BUSY_WAIT = old
        assert n1 - n0 == 4  # one pass of the model chain (main x2 + 2 backups), no second pass


def test_cm_gemini_down_and_partial():
    with client() as c:
        cm_reset("down")
        r = cm_post(c); assert r.status_code == 502 and "AI error" in r.json()["detail"]
        cm_reset("busy-all")
        old = A.CM_BUSY_WAIT; A.CM_BUSY_WAIT = 0
        try:
            r = cm_post(c); assert r.status_code == 503 and "busy" in r.json()["detail"]
        finally:
            A.CM_BUSY_WAIT = old
        assert len(CMX["models"]) == 8  # the whole model chain ran twice: once, then once more after the wait
        cm_reset("fail-second")  # one clip fails, the other still comes back
        r = cm_post(c, clips=[cm_clip(60), cm_clip(600)])
        assert r.status_code == 200
        v1, v2 = r.json()["verdicts"]
        assert v1["ok"] and v1["is_moment"] and v2["ok"] is False and v2["status"] == 502 and v2["error"]


def test_studio_overview_all_accounts():
    with client() as c:
        assert c.get("/api/studio/overview").status_code == 401
        r, q = google_login(c, "youtube", "ytr1")
        assert "youtube.readonly" in q["scope"][0]
        me = c.get("/api/me").json()
        assert me["connections"][0]["name"] == "Aditya Gaming"  # named by channel, not email
        r = c.get("/api/connect/facebook", params={"back": "/studio/"})
        st = urllib.parse.parse_qs(urllib.parse.urlsplit(r.headers["location"]).query)["state"][0]
        c.get("/api/connect/meta/callback", params={"state": st, "code": "c"})
        r = c.get("/api/connect/instagram", params={"back": "/studio/"})
        st = urllib.parse.parse_qs(urllib.parse.urlsplit(r.headers["location"]).query)["state"][0]
        c.get("/api/connect/meta/callback", params={"state": st, "code": "c"})
        o = c.get("/api/studio/overview").json()
        by = {(a["provider"], a["name"]): a for a in o["accounts"]}
        yt = by[("youtube", "Aditya Gaming")]
        assert yt["status"] == "ok" and yt["followers"] == 1200 and yt["posts"][0]["views"] == 500 and yt["posts"][0]["url"].endswith("v=v1")
        ig = by[("instagram", "@creator")]
        assert ig["followers"] == 5000 and ig["posts"][0]["thumb"] == "https://ig.example/t.jpg"
        assert by[("facebook", "My Page")]["followers"] == 300
        assert by[("facebook", "Other")]["status"] == "reconnect"
        n = len(CALLS)
        c.get("/api/studio/overview")
        assert len(CALLS) == n  # cached
        c.get("/api/studio/overview", params={"fresh": 1})
        assert len(CALLS) > n
        raw = json.dumps(o)
        assert "tok" not in raw and "yt-acc" not in raw  # no tokens in the reply
        c.post("/api/account/delete", headers=H)


def test_studio_video_channel_and_ai_review():
    A.http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake))
    A.YTA_CACHE.clear(); A.AI_REVIEW_CACHE.clear(); A.AI_REVIEW_HITS.clear(); A.AUTH_HITS.clear(); YTA.update(mode="ok", gemini=[])
    with client() as c:
        r, q = google_login(c, "youtube", "ytr-an", back="/studio/")
        assert "yt-analytics.readonly" in q["scope"][0]
        cid = c.get("/api/me").json()["connections"][0]["id"]
        v = c.get("/api/studio/yt/video", params={"cid": cid, "v": "v1aaaaaaaaa"})
        assert v.status_code == 200, v.text
        j = v.json()
        assert j["video"]["short"] is True and j["analytics"]["views"] == 10.0 and len(j["retention"]) == 100
        assert j["traffic"][0] == ["Shorts feed", 300] and j["analytics_status"] == "ok"
        assert c.get("/api/studio/yt/video", params={"cid": cid, "v": "bad id"}).status_code == 400
        ch = c.get("/api/studio/yt/channel", params={"cid": cid, "days": 90}).json()
        assert ch["days"] == 90 and ch["top"][0]["title"] == "Clip" and ch["daily"][1] == ["2026-11-02", 55, 1]
        # AI review: POST only with the CSRF header, then cached
        assert c.post("/api/studio/ai-review", json={"cid": cid, "v": "v1aaaaaaaaa"}).status_code == 403
        r = c.post("/api/studio/ai-review", headers=H, json={"cid": cid, "v": "v1aaaaaaaaa", "lang": "hi"})
        assert r.status_code == 200, r.text
        rv = r.json()["review"]
        assert rv["verdict"] and len(rv["fixes"]) == 3 and rv["title_ideas"] == ["Better title"]
        assert "Devanagari" in YTA["gemini"][-1] and "yt-acc" not in YTA["gemini"][-1]  # no token in the prompt
        n = len(YTA["gemini"])
        assert c.post("/api/studio/ai-review", headers=H, json={"cid": cid, "v": "v1aaaaaaaaa", "lang": "hi"}).json()["cached"] is True
        assert len(YTA["gemini"]) == n
        r = c.post("/api/studio/ai-review", headers=H, json={"cid": cid})
        assert r.status_code == 200 and r.json()["kind"] == "channel" and r.json()["review"]["title_ideas"] == []
        # Analytics scope missing: plain stats still work, analytics asks to reconnect
        A.YTA_CACHE.clear(); YTA["mode"] = "denied"
        j = c.get("/api/studio/yt/video", params={"cid": cid, "v": "v1aaaaaaaaa"}).json()
        assert j["analytics_status"] == "reconnect" and j["video"]["views"] == 500
        YTA["mode"] = "ok"
        c.post("/api/account/delete", headers=H)


def test_studio_other_user_cannot_read_analytics():
    A.http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake))
    A.YTA_CACHE.clear(); A.AUTH_HITS.clear()
    with client() as a, client() as b:
        google_login(a, "youtube", "ytr-owner", back="/studio/")
        cid = a.get("/api/me").json()["connections"][0]["id"]
        google_login(b, "youtube", "ytr-intruder", back="/studio/")
        assert b.get("/api/studio/yt/video", params={"cid": cid, "v": "v1aaaaaaaaa"}).status_code == 404
        assert b.get("/api/studio/yt/channel", params={"cid": cid}).status_code == 404
        assert b.post("/api/studio/ai-review", headers=H, json={"cid": cid}).status_code == 404
        assert b.post(f"/api/connections/{cid}/disconnect", headers=H).status_code == 404
        assert a.get("/api/studio/yt/channel", params={"cid": cid}).status_code == 200
        a.post("/api/account/delete", headers=H); b.post("/api/account/delete", headers=H)


def test_security_page_sessions_and_headers():
    A.http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake))
    A.AUTH_HITS.clear()
    with client() as a, client() as b:
        assert a.get("/api/security").status_code == 401
        r, _ = google_login(a, "youtube", "ytr-sec", back="/studio/")
        assert "max-age=2592000" in r.headers["set-cookie"].lower()
        google_login(b, "youtube", "ytr-sec", back="/studio/")  # same Google account on a second phone
        s = a.get("/api/security")
        assert s.headers["x-frame-options"] == "DENY" and s.headers["x-content-type-options"] == "nosniff" and s.headers["referrer-policy"] == "no-referrer"
        j = s.json()
        assert len(j["sessions"]) == 2 and sum(x["current"] for x in j["sessions"]) == 1
        assert all(x["ip"] is None or x["ip"].endswith(".x") or x["ip"].endswith("::") or x["ip"] == "?" for x in j["sessions"])
        assert any(e["kind"] == "login" for e in j["events"]) and any(e["kind"] == "connect" for e in j["events"])
        assert a.post("/api/sessions/signout-others").status_code == 403
        assert a.post("/api/sessions/signout-others", headers=H).json()["removed"] == 1
        assert b.get("/api/security").status_code == 401  # the other phone is signed out
        assert a.get("/api/security").status_code == 200
        a.post("/api/account/delete", headers=H)


def test_session_expires_after_7_days_and_30_max():
    A.http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake))
    A.AUTH_HITS.clear()
    with client() as c:
        google_login(c, "youtube", "ytr-exp", back="/studio/")
        assert c.get("/api/me").json()["user"]
        with closing_db() as d, d: d.execute("UPDATE sessions SET expires_at=?", (int(time.time()) - 1,))
        assert c.get("/api/me").json()["user"] is None
    with client() as c:
        google_login(c, "youtube", "ytr-exp2", back="/studio/")
        with closing_db() as d, d: d.execute("UPDATE sessions SET created_at=?", (int(time.time()) - 31 * 86400,))
        assert c.get("/api/me").json()["user"] is None


def test_login_rate_limit():
    A.http = lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake))
    A.AUTH_HITS.clear()
    with client() as c:
        codes = [c.get("/api/connect/youtube", params={"back": "/studio/"}).status_code for _ in range(A.AUTH_RATE[0] + 1)]
        assert codes[:-1] == [303] * A.AUTH_RATE[0] and codes[-1] == 429
    A.AUTH_HITS.clear()


def closing_db():
    import contextlib
    return contextlib.closing(A.db())
