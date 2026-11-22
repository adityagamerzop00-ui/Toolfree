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
    e_cancelled: "Connection cancelled.", e_other: "Couldn't connect. Please try again.",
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
    e_cancelled: "कनेक्शन रद्द हुआ।", e_other: "जुड़ नहीं सका। फिर से कोशिश करें।",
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
    if (opts.method === "POST") opts.headers = { "X-Toolsaku": "1" };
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
  function post(p, prov) {
    var th = safeUrl(p.thumb), u = safeUrl(p.url), m = [];
    if (p.views != null) m.push(num(p.views) + " " + T("views"));
    if (p.likes != null) m.push(num(p.likes) + " " + T("likes"));
    if (p.comments != null) m.push(num(p.comments) + " " + T("comments"));
    return '<a class="sx-post" href="' + esc(u || "#") + '" target="_blank" rel="noopener">' +
      '<span class="sx-th sx-th-' + prov + '">' + (th ? '<img src="' + esc(th) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : ic(prov, 22)) + "</span>" +
      '<span class="sx-pt">' + esc(p.title || "") + "</span><small>" + esc(when(p.at)) + (m.length ? " · " + esc(m.join(" · ")) : "") + "</small></a>";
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
      var ps = (a.posts || []).length ? '<div class="sx-posts">' + a.posts.map(function (p) { return post(p, a.provider); }).join("") + "</div>" : '<p class="sx-muted">' + esc(T("noposts")) + "</p>";
      body = nums + '<h3 class="sx-h3">' + esc(T("posts")) + "</h3>" + ps;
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
      h += '<div class="sx-bar">' + adders() + "</div>";
      if (!list.length) h += '<div class="sx-empty"><p>' + esc(T("empty")) + "</p></div>";
      else {
        h += stats(list) + chips(list) + '<div class="sx-grid">' + shown.map(card).join("") + "</div>";
        if (DATA.at) h += '<p class="sx-muted sx-upd">' + esc(T("updated", { t: new Date(DATA.at * 1000).toLocaleTimeString(lang() === "hi" ? "hi-IN" : "en-IN", { hour: "numeric", minute: "2-digit" }) })) + "</p>";
      }
    }
    root.innerHTML = h;
  }

  root.addEventListener("click", function (e) {
    var f = e.target.closest("[data-f]"), r = e.target.closest("[data-act=refresh]"), rm = e.target.closest("[data-rm]");
    if (f) { FILTER = f.dataset.f; paint(); }
    else if (r && !BUSY) { NOTE = null; load(true); }
    else if (rm) {
      if (!confirm(T("removeq", { n: rm.dataset.n }))) return;
      rm.disabled = true;
      api("connections/" + rm.dataset.rm + "/disconnect", { method: "POST" }).then(function () { load(true); }, function () { rm.disabled = false; });
    }
  });
  window.addEventListener("i18n:change", paint);
  load(false);
})();
