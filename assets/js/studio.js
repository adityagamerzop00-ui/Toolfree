/* Toolsaku Studio: every connected YouTube channel, Instagram account and Facebook Page in one dashboard.
   Reads GET /api/studio/overview (profile, followers, latest posts). Private page: noindex, not in the sitemap. */
(function () {
  "use strict";
  var I = window.I18N;
  var EN = {
    title: "Studio", sub: "All your YouTube, Instagram and Facebook accounts in one place.",
    signin: "Sign in with Google to open your Studio.", signbtn: "Sign in with Google",
    add: "Add account", addyt: "Add YouTube channel", addig: "Add Instagram accounts", addfb: "Add Facebook Pages",
    addhelp: "Connect YouTube once per channel. Instagram and Facebook bring every Page you manage in one go.",
    accounts: "Accounts", followers: "Total followers", posts: "Latest posts",
    all: "All", refresh: "Refresh", updated: "Updated {t}",
    empty: "Nothing connected yet. Add your first account.",
    subs: "subscribers", fol: "followers", vids: "videos", items: "posts", views: "views",
    likes: "likes", comments: "comments", open: "Open", remove: "Remove",
    removeq: "Remove {n} from Studio? Your posts stay on the platform.",
    reconnect: "Access expired. Connect again to see this account.", reconn: "Connect again",
    error: "Couldn't load this account right now.", noposts: "No posts yet.", hidden: "hidden",
    loading: "Loading your accounts...", offline: "Studio needs the Toolsaku server. Try again in a minute.",
    ok_youtube: "YouTube channel added.", ok_instagram: "Instagram accounts added.", ok_facebook: "Facebook Pages added.",
    e_no_instagram: "No Instagram professional account found. Switch it to Creator or Business and link it to a Facebook Page.",
    e_no_pages: "No Facebook Page found on that login.", e_not_configured: "This platform isn't set up on the server yet.",
    e_cancelled: "Connection cancelled.", e_other: "Couldn't connect. Please try again.", e_too_many_attempts: "Too many tries. Wait 10 minutes and try again.",
    chstats: "Channel stats", close: "Close", openyt: "Open on YouTube", vstats: "Video stats",
    watch: "Watch time", hours: "hours", avgview: "Avg view", avgpct: "Avg % viewed", subsg: "Subscribers gained", shares: "Shares",
    retention: "How long people watched", retnote: "Share of viewers still watching at each point of the video.",
    traffic: "Where views came from", days28: "28 days", days90: "90 days", dailyviews: "Daily views", top: "Top videos",
    bestday: "Best upload day", besthour: "Best upload time (IST)", bestvids: "Doing best (views per day)", worstvids: "Doing worst",
    recent: "Recent uploads", nodata: "Not enough data yet.", loadingx: "Loading...", lderr: "Couldn't load this right now.",
    needan: "Watch time, retention and traffic need one more permission. Connect this channel again to turn them on.",
    ai: "AI review", aivid: "Review this video with AI", aich: "Review my channel with AI", aiwait: "AI is reviewing...",
    aiworked: "What worked", aihurt: "What hurt", aifix: "Fix next time", aititles: "Better titles", aileft: "{n} AI reviews left today",
    aisend: "Only numbers, title, description and tags go to Google Gemini. Your video and login never leave.",
    e_ai_daily_limit: "Daily AI review limit reached. Try again tomorrow.", e_ai_not_configured: "AI isn't set up on the server yet.", e_ai: "AI review failed. Try again in a minute.",
    security: "Security", devices: "Signed-in devices", thisdev: "This device", lastseen: "Last used {t}",
    signout: "Sign out other devices", signedout: "Signed out {n} other device(s).", activity: "Recent activity",
    sesnote: "You're signed out after {d} days without use, and after {m} days at most.",
    ev_login: "Signed in", ev_connect: "Connected", ev_disconnect: "Removed", ev_post: "Posted", ev_signout_others: "Signed out other devices",
  };
  var HI = {
    title: "स्टूडियो", sub: "आपके सारे YouTube, Instagram और Facebook अकाउंट एक जगह।",
    signin: "अपना स्टूडियो खोलने के लिए Google से साइन इन करें।", signbtn: "Google से साइन इन करें",
    add: "अकाउंट जोड़ें", addyt: "YouTube चैनल जोड़ें", addig: "Instagram अकाउंट जोड़ें", addfb: "Facebook पेज जोड़ें",
    addhelp: "YouTube हर चैनल के लिए एक बार जोड़ें। Instagram और Facebook एक बार में आपके सारे पेज ले आते हैं।",
    accounts: "अकाउंट", followers: "कुल फ़ॉलोअर", posts: "नई पोस्ट",
    all: "सभी", refresh: "रीफ़्रेश", updated: "{t} पर अपडेट",
    empty: "अभी कुछ नहीं जुड़ा। अपना पहला अकाउंट जोड़ें।",
    subs: "सब्सक्राइबर", fol: "फ़ॉलोअर", vids: "वीडियो", items: "पोस्ट", views: "व्यूज़",
    likes: "लाइक", comments: "कमेंट", open: "खोलें", remove: "हटाएँ",
    removeq: "{n} को स्टूडियो से हटाएँ? आपकी पोस्ट प्लेटफ़ॉर्म पर बनी रहेंगी।",
    reconnect: "एक्सेस खत्म हो गया। यह अकाउंट देखने के लिए फिर से जोड़ें।", reconn: "फिर से जोड़ें",
    error: "यह अकाउंट अभी लोड नहीं हो सका।", noposts: "अभी कोई पोस्ट नहीं।", hidden: "छिपा",
    loading: "आपके अकाउंट लोड हो रहे हैं...", offline: "स्टूडियो को Toolsaku सर्वर चाहिए। एक मिनट बाद फिर कोशिश करें।",
    ok_youtube: "YouTube चैनल जुड़ गया।", ok_instagram: "Instagram अकाउंट जुड़ गए।", ok_facebook: "Facebook पेज जुड़ गए।",
    e_no_instagram: "कोई Instagram प्रोफ़ेशनल अकाउंट नहीं मिला। इसे Creator या Business में बदलें और Facebook पेज से जोड़ें।",
    e_no_pages: "उस लॉगिन पर कोई Facebook पेज नहीं मिला।", e_not_configured: "यह प्लेटफ़ॉर्म अभी सर्वर पर सेट नहीं है।",
    e_cancelled: "कनेक्शन रद्द हुआ।", e_other: "जुड़ नहीं सका। फिर से कोशिश करें।", e_too_many_attempts: "बहुत ज़्यादा कोशिशें। 10 मिनट बाद फिर करें।",
    chstats: "चैनल आँकड़े", close: "बंद करें", openyt: "YouTube पर खोलें", vstats: "वीडियो आँकड़े",
    watch: "देखने का समय", hours: "घंटे", avgview: "औसत देखा", avgpct: "औसत % देखा", subsg: "नए सब्सक्राइबर", shares: "शेयर",
    retention: "लोगों ने कितनी देर देखा", retnote: "वीडियो के हर हिस्से पर कितने दर्शक अभी भी देख रहे थे।",
    traffic: "व्यूज़ कहाँ से आए", days28: "28 दिन", days90: "90 दिन", dailyviews: "रोज़ के व्यूज़", top: "टॉप वीडियो",
    bestday: "अपलोड का सबसे अच्छा दिन", besthour: "अपलोड का सबसे अच्छा समय (IST)", bestvids: "सबसे अच्छे (रोज़ के व्यूज़)", worstvids: "सबसे कमज़ोर",
    recent: "हाल के अपलोड", nodata: "अभी पूरा डेटा नहीं है।", loadingx: "लोड हो रहा है...", lderr: "अभी लोड नहीं हो सका।",
    needan: "देखने का समय, रिटेंशन और ट्रैफ़िक के लिए एक और अनुमति चाहिए। इन्हें चालू करने के लिए यह चैनल फिर से जोड़ें।",
    ai: "AI रिव्यू", aivid: "इस वीडियो का AI रिव्यू", aich: "मेरे चैनल का AI रिव्यू", aiwait: "AI रिव्यू कर रहा है...",
    aiworked: "क्या अच्छा रहा", aihurt: "क्या कमज़ोर रहा", aifix: "अगली बार ये करें", aititles: "बेहतर टाइटल", aileft: "आज {n} AI रिव्यू बाकी",
    aisend: "Google Gemini को सिर्फ़ नंबर, टाइटल, डिस्क्रिप्शन और टैग जाते हैं। आपका वीडियो और लॉगिन कहीं नहीं जाते।",
    e_ai_daily_limit: "आज की AI रिव्यू सीमा पूरी। कल फिर करें।", e_ai_not_configured: "AI अभी सर्वर पर सेट नहीं है।", e_ai: "AI रिव्यू नहीं हो सका। एक मिनट बाद फिर करें।",
    security: "सुरक्षा", devices: "साइन-इन डिवाइस", thisdev: "यह डिवाइस", lastseen: "आखिरी बार {t}",
    signout: "दूसरे डिवाइस से साइन आउट", signedout: "{n} दूसरे डिवाइस साइन आउट हुए।", activity: "हाल की गतिविधि",
    sesnote: "{d} दिन इस्तेमाल न करने पर आप साइन आउट हो जाते हैं, और ज़्यादा से ज़्यादा {m} दिन बाद।",
    ev_login: "साइन इन", ev_connect: "जोड़ा", ev_disconnect: "हटाया", ev_post: "पोस्ट किया", ev_signout_others: "दूसरे डिवाइस साइन आउट",
  };
  var pre = function (o) { var r = {}; for (var k in o) r["studio." + k] = o[k]; return r; };
  if (I) { I.addStrings("en", pre(EN)); I.addStrings("hi", pre(HI)); }
  var T = function (k, v) { return I ? I.t("studio." + k, EN[k], v) : EN[k].replace(/\{(\w+)\}/g, function (_, x) { return v && v[x] != null ? v[x] : ""; }); };
  var lang = function () { return (I && I.lang) || "en"; };

  var root = document.getElementById("studio");
  if (!root) return;
  var API = (document.body.dataset.root || "../").replace(/\/?$/, "/") + "api/";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var safeUrl = function (u) { return /^https:\/\//.test(u || "") ? u : ""; };
  var PN = { youtube: "YouTube", instagram: "Instagram", facebook: "Facebook" };
  var ICON = {
    youtube: "M2 7a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3zM10 9l5 3-5 3z",
    instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.5 6.5h.01",
    facebook: "M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5v4h3v7h4v-7h3l1-4h-4V7.5a.5.5 0 0 1 .5-.5H15z",
    refresh: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
    plus: "M12 5v14M5 12h14",
    chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
    x: "M6 6l12 12M18 6L6 18",
    spark: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6",
  };
  var ic = function (n, s) { s = s || 18; return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICON[n] + '"/></svg>'; };
  var num = function (n) {
    if (n == null) return "–";
    var L = lang() === "hi" ? "hi-IN" : "en-IN";
    try { return new Intl.NumberFormat(L, { notation: n >= 10000 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n); } catch (e) { return String(n); }
  };
  var when = function (iso) {
    var d = new Date(iso); if (isNaN(d)) return "";
    return d.toLocaleDateString(lang() === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" });
  };
  function api(path, opts) {
    opts = opts || {}; opts.credentials = "same-origin"; opts.cache = "no-store";
    if (opts.method === "POST") opts.headers = opts.body ? { "X-Toolsaku": "1", "Content-Type": "application/json" } : { "X-Toolsaku": "1" };
    return fetch(API + path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.detail || r.status); e.status = r.status; throw e; } return j; });
    });
  }
  var connectUrl = function (p) { return API + "connect/" + p + "?back=" + encodeURIComponent(location.pathname); };

  var DATA = null, FILTER = "all", NOTE = null, BUSY = false;

  // Message after coming back from Google / Meta
  (function () {
    var q = new URLSearchParams(location.search), ok = q.get("connected"), er = q.get("account_error");
    if (ok && EN["ok_" + ok]) NOTE = ["ok", "ok_" + ok];
    else if (er) NOTE = ["err", EN["e_" + er] ? "e_" + er : "e_other"];
    if (ok || er) history.replaceState(null, "", location.pathname);
  })();

  function load(fresh) {
    BUSY = true; paint();
    api("studio/overview" + (fresh ? "?fresh=1" : "")).then(function (j) { DATA = j; }, function (e) { DATA = { error: e.status === 401 ? "signin" : "offline" }; })
      .then(function () { BUSY = false; paint(); });
  }

  function head() {
    return '<div class="sx-head"><div><h1>' + esc(T("title")) + '</h1><p class="x-lead">' + esc(T("sub")) + "</p></div></div>";
  }
  function note() {
    if (!NOTE) return "";
    return '<p class="sx-note ' + NOTE[0] + '" role="status">' + esc(T(NOTE[1])) + "</p>";
  }
  function adders() {
    return '<details class="sx-add"' + (DATA && DATA.accounts && !DATA.accounts.length ? " open" : "") + '><summary class="x-btn x-primary">' + ic("plus") + "<span>" + esc(T("add")) + "</span></summary>" +
      '<div class="sx-addbox"><p>' + esc(T("addhelp")) + "</p>" +
      ["youtube", "instagram", "facebook"].map(function (p) {
        return '<a class="x-btn sx-p-' + p + '" href="' + connectUrl(p) + '">' + ic(p) + "<span>" + esc(T("add" + { youtube: "yt", instagram: "ig", facebook: "fb" }[p])) + "</span></a>";
      }).join("") + "</div></details>";
  }
  function stats(list) {
    var f = 0, p = 0;
    list.forEach(function (a) { if (a.status === "ok") { f += a.followers || 0; p += (a.posts || []).length; } });
    return '<div class="sx-stats"><div><b>' + num(list.length) + "</b><span>" + esc(T("accounts")) + "</span></div>" +
      "<div><b>" + num(f) + "</b><span>" + esc(T("followers")) + "</span></div></div>";
  }
  function chips(list) {
    var c = { all: list.length }; list.forEach(function (a) { c[a.provider] = (c[a.provider] || 0) + 1; });
    return '<div class="sx-chips" role="group">' + ["all", "youtube", "instagram", "facebook"].filter(function (k) { return k === "all" || c[k]; }).map(function (k) {
      return '<button type="button" class="sx-chip" data-f="' + k + '" aria-pressed="' + (FILTER === k) + '">' + (k === "all" ? "" : ic(k, 15)) +
        "<span>" + esc(k === "all" ? T("all") : PN[k]) + "</span><i>" + c[k] + "</i></button>";
    }).join("") + '<button type="button" class="sx-chip sx-ref" data-act="refresh"' + (BUSY ? " disabled" : "") + ">" + ic("refresh", 15) + "<span>" + esc(T("refresh")) + "</span></button></div>";
  }
  function post(p, prov, cid) {
    var th = safeUrl(p.thumb), u = safeUrl(p.url), m = [];
    if (p.views != null) m.push(num(p.views) + " " + T("views"));
    if (p.likes != null) m.push(num(p.likes) + " " + T("likes"));
    if (p.comments != null) m.push(num(p.comments) + " " + T("comments"));
    var vid = prov === "youtube" && /[?&]v=([\w-]{11})/.exec(u || "");
    var open = vid ? '<button type="button" class="sx-post" data-vid="' + vid[1] + '" data-cid="' + cid + '">' : '<a class="sx-post" href="' + esc(u || "#") + '" target="_blank" rel="noopener">';
    return open +
      '<span class="sx-th sx-th-' + prov + '">' + (th ? '<img src="' + esc(th) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : ic(prov, 22)) + "</span>" +
      '<span class="sx-pt">' + esc(p.title || "") + "</span><small>" + esc(when(p.at)) + (m.length ? " · " + esc(m.join(" · ")) : "") + "</small>" + (vid ? "</button>" : "</a>");
  }
  function card(a) {
    var av = safeUrl(a.avatar), top = '<div class="sx-ch"><span class="sx-av sx-av-' + a.provider + '">' + (av ? '<img src="' + esc(av) + '" alt="" referrerpolicy="no-referrer">' : ic(a.provider, 22)) +
      '<i class="sx-badge sx-p-' + a.provider + '">' + ic(a.provider, 12) + "</i></span>" +
      '<div class="sx-who"><b>' + esc(a.name || PN[a.provider]) + "</b><small>" + esc(PN[a.provider]) + (a.handle ? " · " + esc(a.handle) : "") + "</small></div>" +
      (safeUrl(a.url) ? '<a class="sx-open" href="' + esc(a.url) + '" target="_blank" rel="noopener">' + esc(T("open")) + "</a>" : "") + "</div>";
    var body;
    if (a.status === "reconnect") body = '<p class="sx-warn">' + esc(T("reconnect")) + '</p><a class="x-btn x-primary sx-sm" href="' + connectUrl(a.provider) + '">' + esc(T("reconn")) + "</a>";
    else if (a.status !== "ok") body = '<p class="sx-warn">' + esc(T("error")) + "</p>";
    else {
      var nums = '<div class="sx-nums"><div><b>' + (a.followers == null ? esc(T("hidden")) : num(a.followers)) + "</b><span>" + esc(a.provider === "youtube" ? T("subs") : T("fol")) + "</span></div>" +
        (a.posts_count != null ? "<div><b>" + num(a.posts_count) + "</b><span>" + esc(a.provider === "youtube" ? T("vids") : T("items")) + "</span></div>" : "") +
        (a.views != null ? "<div><b>" + num(a.views) + "</b><span>" + esc(T("views")) + "</span></div>" : "") + "</div>";
      var ps = (a.posts || []).length ? '<div class="sx-posts">' + a.posts.map(function (p) { return post(p, a.provider, a.id); }).join("") + "</div>" : '<p class="sx-muted">' + esc(T("noposts")) + "</p>";
      body = nums + (a.provider === "youtube" ? '<button type="button" class="x-btn sx-sm sx-stbtn" data-ch="' + a.id + '">' + ic("chart", 16) + "<span>" + esc(T("chstats")) + "</span></button>" : "") +
        '<h3 class="sx-h3">' + esc(T("posts")) + "</h3>" + ps;
    }
    return '<article class="sx-card">' + top + body + '<div class="sx-cf"><button type="button" class="sx-rm" data-rm="' + a.id + '" data-n="' + esc(a.name || PN[a.provider]) + '">' + esc(T("remove")) + "</button></div></article>";
  }

  function paint() {
    var h = head() + note();
    if (!DATA) h += '<p class="sx-muted" role="status">' + esc(T("loading")) + "</p>";
    else if (DATA.error === "signin") h += '<div class="sx-empty"><p>' + esc(T("signin")) + '</p><a class="x-btn x-primary" href="' + connectUrl("youtube") + '">' + esc(T("signbtn")) + "</a></div>";
    else if (DATA.error) h += '<p class="sx-warn">' + esc(T("offline")) + "</p>";
    else {
      var list = DATA.accounts || [], shown = list.filter(function (a) { return FILTER === "all" || a.provider === FILTER; });
      h += '<div class="sx-bar">' + adders() + '<button type="button" class="x-btn sx-secbtn" data-act="security">' + ic("shield", 16) + "<span>" + esc(T("security")) + "</span></button></div>";
      if (!list.length) h += '<div class="sx-empty"><p>' + esc(T("empty")) + "</p></div>";
      else {
        h += stats(list) + chips(list) + '<div class="sx-grid">' + shown.map(card).join("") + "</div>";
        if (DATA.at) h += '<p class="sx-muted sx-upd">' + esc(T("updated", { t: new Date(DATA.at * 1000).toLocaleTimeString(lang() === "hi" ? "hi-IN" : "en-IN", { hour: "numeric", minute: "2-digit" }) })) + "</p>";
      }
    }
    root.innerHTML = h;
    if (SHEET) drawSheet();
  }

  // ---- Bottom sheet: video stats, channel stats, security --------------------------------
  var SHEET = null, LAST_FOCUS = null;
  var sheetEl = document.createElement("div");  // lives on <body> so no page animation can trap it
  sheetEl.className = "x-app sx-sheet sx"; sheetEl.id = "sx-sheet"; sheetEl.hidden = true;
  document.body.appendChild(sheetEl);
  function acct(cid) { return ((DATA && DATA.accounts) || []).filter(function (a) { return String(a.id) === String(cid); })[0] || {}; }
  function openSheet(s) {
    LAST_FOCUS = document.activeElement; SHEET = s; SHEET.state = "loading"; drawSheet(); fetchSheet();
  }
  function closeSheet() {
    SHEET = null; var el = document.getElementById("sx-sheet"); if (el) { el.hidden = true; el.innerHTML = ""; }
    document.documentElement.classList.remove("sx-lock");
    if (LAST_FOCUS && LAST_FOCUS.focus) try { LAST_FOCUS.focus(); } catch (e) {}
  }
  function fetchSheet() {
    var s = SHEET, path;
    if (s.kind === "video") path = "studio/yt/video?cid=" + encodeURIComponent(s.cid) + "&v=" + encodeURIComponent(s.vid);
    else if (s.kind === "channel") path = "studio/yt/channel?cid=" + encodeURIComponent(s.cid) + "&days=" + s.days;
    else path = "security";
    api(path).then(function (j) { if (SHEET === s) { s.data = j; s.state = "ok"; drawSheet(); } },
      function () { if (SHEET === s) { s.state = "err"; drawSheet(); } });
  }
  var dayName = function (d) {
    var i = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(d); if (i < 0) return "–";
    try { return new Date(Date.UTC(2024, 0, 1 + i)).toLocaleDateString(lang() === "hi" ? "hi-IN" : "en-IN", { weekday: "long", timeZone: "UTC" }); } catch (e) { return d; }
  };
  var hrs = function (m) { return m == null ? "–" : num(Math.round(m / 6) / 10); };
  var dur = function (sec) { if (sec == null) return "–"; sec = Math.round(sec); var m = Math.floor(sec / 60), r = sec % 60; return m + ":" + (r < 10 ? "0" : "") + r; };
  function tiles(list) {
    return '<div class="sx-tiles">' + list.map(function (t) { return "<div><b>" + t[1] + "</b><span>" + esc(T(t[0])) + "</span></div>"; }).join("") + "</div>";
  }
  function lineChart(pts, max, label) {
    if (!pts.length) return '<p class="sx-muted">' + esc(T("nodata")) + "</p>";
    var W = 320, H = 120, mx = max || Math.max.apply(null, pts.map(function (p) { return p[1]; })) || 1;
    var d = pts.map(function (p, i) { var x = pts.length > 1 ? (p[0] != null ? p[0] : i / (pts.length - 1)) * W : W / 2; return (i ? "L" : "M") + x.toFixed(1) + " " + (H - Math.min(1, p[1] / mx) * (H - 6) - 3).toFixed(1); }).join(" ");
    return '<svg class="sx-chart" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(label) + '"><path d="' + d + " L" + W + " " + H + " L0 " + H + ' Z" class="sx-area"/><path d="' + d + '" class="sx-line"/></svg>';
  }
  function bars(rows) {
    var mx = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    return '<ul class="sx-bars">' + rows.map(function (r) { return '<li><span class="sx-bl">' + esc(r[0]) + "</span><span class=\"sx-bt\"><i style=\"width:" + Math.max(3, Math.round(r[1] / mx * 100)) + '%"></i></span><b>' + num(r[1]) + "</b></li>"; }).join("") + "</ul>";
  }
  function needAn(cid) {
    return '<div class="sx-warn sx-anwarn"><p>' + esc(T("needan")) + '</p><a class="x-btn x-primary sx-sm" href="' + connectUrl("youtube") + '">' + esc(T("reconn")) + "</a></div>";
  }
  function aiBlock() {
    var s = SHEET, a = s.ai || {}, h = '<section class="sx-sec sx-ai"><h3 class="sx-h3">' + ic("spark", 16) + " " + esc(T("ai")) + "</h3>";
    if (a.state === "ok") {
      var r = a.data.review, L = function (k, arr) { return arr && arr.length ? "<h4>" + esc(T(k)) + "</h4><ul>" + arr.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : ""; };
      h += (r.verdict ? '<p class="sx-verdict">' + esc(r.verdict) + "</p>" : "") + L("aiworked", r.worked) + L("aihurt", r.hurt) + L("aifix", r.fixes) + L("aititles", r.title_ideas);
      if (a.data.left != null) h += '<p class="sx-muted">' + esc(T("aileft", { n: a.data.left })) + "</p>";
    } else {
      if (a.state === "err") h += '<p class="sx-warn">' + esc(T(a.err)) + "</p>";
      h += '<button type="button" class="x-btn x-primary" data-act="ai"' + (a.state === "loading" ? " disabled" : "") + ">" + esc(a.state === "loading" ? T("aiwait") : T(s.kind === "video" ? "aivid" : "aich")) + "</button>" +
        '<p class="sx-muted sx-small">' + esc(T("aisend")) + "</p>";
    }
    return h + "</section>";
  }
  function videoBody(j) {
    var v = j.video, a = j.analytics || {}, h = '<div class="sx-vhead">' + (safeUrl(v.thumb) ? '<img src="' + esc(v.thumb) + '" alt="" referrerpolicy="no-referrer">' : "") +
      "<div><b>" + esc(v.title) + "</b><small>" + esc(when(v.published)) + (v.duration ? " · " + dur(v.duration) : "") + "</small>" +
      (safeUrl(v.url) ? '<a class="sx-open" href="' + esc(v.url) + '" target="_blank" rel="noopener">' + esc(T("openyt")) + "</a>" : "") + "</div></div>";
    h += tiles([["views", num(v.views)], ["likes", num(v.likes)], ["comments", num(v.comments)]].concat(j.analytics ? [
      ["watch", hrs(a.estimatedMinutesWatched) + " " + esc(T("hours"))], ["avgview", dur(a.averageViewDuration)], ["avgpct", a.averageViewPercentage == null ? "–" : num(a.averageViewPercentage) + "%"],
      ["subsg", num(a.subscribersGained)], ["shares", num(a.shares)]] : []));
    if (j.analytics_status === "reconnect") h += needAn();
    else if (j.analytics_status === "ok") {
      h += '<section class="sx-sec"><h3 class="sx-h3">' + esc(T("retention")) + '</h3><p class="sx-muted sx-small">' + esc(T("retnote")) + "</p>" +
        lineChart((j.retention || []).map(function (r) { return [r[0], r[1]]; }), Math.max.apply(null, (j.retention || []).map(function (r) { return r[1]; }).concat([1])), T("retention")) + "</section>";
      if ((j.traffic || []).length) h += '<section class="sx-sec"><h3 class="sx-h3">' + esc(T("traffic")) + "</h3>" + bars(j.traffic) + "</section>";
    }
    return h + aiBlock();
  }
  function vrow(x, extra) {
    return '<li><button type="button" class="sx-vrow" data-vid="' + esc(x.id) + '" data-cid="' + esc(SHEET.cid) + '"><span>' + esc(x.title) + "</span><b>" + extra + "</b></button></li>";
  }
  function channelBody(j) {
    var t = j.totals || {}, u = j.uploads || {}, h = '<div class="sx-seg" role="group">' + [28, 90].map(function (d) {
      return '<button type="button" class="sx-chip" data-days="' + d + '" aria-pressed="' + (SHEET.days === d) + '">' + esc(T("days" + d)) + "</button>"; }).join("") + "</div>";
    if (j.analytics_status === "reconnect") h += needAn();
    if (j.totals) {
      h += tiles([["views", num(t.views)], ["watch", hrs(t.estimatedMinutesWatched) + " " + esc(T("hours"))], ["avgview", dur(t.averageViewDuration)],
        ["subsg", num((t.subscribersGained || 0) - (t.subscribersLost || 0))], ["likes", num(t.likes)], ["shares", num(t.shares)]]);
      h += '<section class="sx-sec"><h3 class="sx-h3">' + esc(T("dailyviews")) + "</h3>" + lineChart((j.daily || []).map(function (r, i, all) { return [all.length > 1 ? i / (all.length - 1) : 0.5, r[1]]; }), 0, T("dailyviews")) + "</section>";
      if ((j.top || []).length) h += '<section class="sx-sec"><h3 class="sx-h3">' + esc(T("top")) + '</h3><ul class="sx-vlist">' + j.top.map(function (x) { return vrow(x, num(x.views) + " " + esc(T("views"))); }).join("") + "</ul></section>";
    }
    if (u.count) {
      h += '<section class="sx-sec">' + tiles([["bestday", esc(dayName(u.best_day))], ["besthour", u.best_hour == null ? "–" : (u.best_hour % 12 || 12) + (u.best_hour < 12 ? " am" : " pm")]]);
      if ((u.best || []).length) h += '<h3 class="sx-h3">' + esc(T("bestvids")) + '</h3><ul class="sx-vlist">' + u.best.map(function (x) { return vrow(x, num(x.per_day) + "/d"); }).join("") + "</ul>";
      if ((u.worst || []).length) h += '<h3 class="sx-h3">' + esc(T("worstvids")) + '</h3><ul class="sx-vlist">' + u.worst.map(function (x) { return vrow(x, num(x.per_day) + "/d"); }).join("") + "</ul>";
      h += "</section>";
    } else if (!j.totals) h += '<p class="sx-muted">' + esc(T("nodata")) + "</p>";
    return h + aiBlock();
  }
  function securityBody(j) {
    var t = function (ts) { return ts ? new Date(ts * 1000).toLocaleString(lang() === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : ""; };
    var others = (j.sessions || []).filter(function (s) { return !s.current; }).length;
    var h = '<section class="sx-sec"><h3 class="sx-h3">' + esc(T("devices")) + '</h3><ul class="sx-dev">' + (j.sessions || []).map(function (s) {
      return "<li><b>" + esc(s.device) + (s.current ? ' <em class="sx-tag">' + esc(T("thisdev")) + "</em>" : "") + "</b><small>" + esc(T("lastseen", { t: t(s.last_seen || s.created) })) + (s.ip ? " · " + esc(s.ip) : "") + "</small></li>";
    }).join("") + "</ul>";
    if (SHEET.msg) h += '<p class="sx-note ok" role="status">' + esc(SHEET.msg) + "</p>";
    if (others) h += '<button type="button" class="x-btn" data-act="signout">' + esc(T("signout")) + "</button>";
    h += '<p class="sx-muted sx-small">' + esc(T("sesnote", { d: j.session_days, m: j.max_days })) + "</p></section>";
    h += '<section class="sx-sec"><h3 class="sx-h3">' + esc(T("activity")) + '</h3><ul class="sx-dev">' + (j.events || []).map(function (e) {
      return "<li><b>" + esc(EN["ev_" + e.kind] ? T("ev_" + e.kind) : e.kind) + (e.detail ? " · " + esc(e.detail) : "") + "</b><small>" + esc(t(e.at)) + (e.ip ? " · " + esc(e.ip) : "") + "</small></li>";
    }).join("") + "</ul></section>";
    return h;
  }
  function drawSheet() {
    var el = document.getElementById("sx-sheet"); if (!el || !SHEET) return;
    var s = SHEET, title = s.kind === "security" ? T("security") : s.kind === "video" ? T("vstats") : (acct(s.cid).name || T("chstats"));
    var body = s.state === "loading" ? '<p class="sx-muted" role="status">' + esc(T("loadingx")) + "</p>" : s.state === "err" ? '<p class="sx-warn">' + esc(T("lderr")) + "</p>" :
      s.kind === "video" ? videoBody(s.data) : s.kind === "channel" ? channelBody(s.data) : securityBody(s.data);
    var keep = el.querySelector(".sx-sbody"), top = keep ? keep.scrollTop : 0;
    el.innerHTML = '<div class="sx-scrim" data-act="close"></div><div class="sx-panel" role="dialog" aria-modal="true" aria-labelledby="sx-st"><div class="sx-shead">' +
      (s.back ? '<button type="button" class="sx-x" data-act="back" aria-label="' + esc(T("chstats")) + '"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button>' : "") +
      '<h2 id="sx-st">' + esc(title) + '</h2><button type="button" class="sx-x" data-act="close" aria-label="' + esc(T("close")) + '">' + ic("x", 20) + '</button></div><div class="sx-sbody">' + body + "</div></div>";
    el.hidden = false; document.documentElement.classList.add("sx-lock");
    var nb = el.querySelector(".sx-sbody"); if (nb && s.keepScroll) nb.scrollTop = top; s.keepScroll = false;
    if (!el.contains(document.activeElement)) { var x = el.querySelector("[data-act=close].sx-x"); if (x) x.focus(); }
  }
  function runAI() {
    var s = SHEET; s.ai = { state: "loading" }; s.keepScroll = true; drawSheet();
    api("studio/ai-review", { method: "POST", body: JSON.stringify({ cid: s.cid, v: s.kind === "video" ? s.vid : "", lang: lang() === "hi" ? "hi" : "en" }) }).then(function (j) {
      if (SHEET === s) { s.ai = { state: "ok", data: j }; s.keepScroll = true; drawSheet(); }
    }, function (e) {
      if (SHEET === s) { var k = "e_" + e.message; s.ai = { state: "err", err: EN[k] ? k : "e_ai" }; s.keepScroll = true; drawSheet(); }
    });
  }

  function onClick(e) {
    var act = e.target.closest("[data-act]"), a = act && act.dataset.act;
    if (SHEET && e.target.closest("#sx-sheet")) {
      var vv = e.target.closest("[data-vid]"), dd = e.target.closest("[data-days]");
      if (a === "close") closeSheet();
      else if (a === "back" && SHEET.back) openSheet(SHEET.back);
      else if (a === "ai") runAI();
      else if (a === "signout") {
        act.disabled = true;
        api("sessions/signout-others", { method: "POST" }).then(function (j) { if (SHEET) { SHEET.msg = T("signedout", { n: j.removed }); fetchSheet(); } }, function () { act.disabled = false; });
      } else if (vv) openSheet({ kind: "video", cid: vv.dataset.cid, vid: vv.dataset.vid, back: { kind: "channel", cid: SHEET.cid, days: SHEET.days || 28 } });
      else if (dd && +dd.dataset.days !== SHEET.days) { SHEET.days = +dd.dataset.days; SHEET.ai = null; SHEET.state = "loading"; drawSheet(); fetchSheet(); }
      return;
    }
    var pv = e.target.closest("[data-vid]"), chb = e.target.closest("[data-ch]");
    if (pv) { openSheet({ kind: "video", cid: pv.dataset.cid, vid: pv.dataset.vid }); return; }
    if (chb) { openSheet({ kind: "channel", cid: chb.dataset.ch, days: 28 }); return; }
    if (a === "security") { openSheet({ kind: "security" }); return; }
    var f = e.target.closest("[data-f]"), r = e.target.closest("[data-act=refresh]"), rm = e.target.closest("[data-rm]");
    if (f) { FILTER = f.dataset.f; paint(); }
    else if (r && !BUSY) { NOTE = null; load(true); }
    else if (rm) {
      if (!confirm(T("removeq", { n: rm.dataset.n }))) return;
      rm.disabled = true;
      api("connections/" + rm.dataset.rm + "/disconnect", { method: "POST" }).then(function () { load(true); }, function () { rm.disabled = false; });
    }
  }
  root.addEventListener("click", onClick);
  sheetEl.addEventListener("click", onClick);
  window.addEventListener("i18n:change", paint);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && SHEET) closeSheet(); });
  load(false);
})();
