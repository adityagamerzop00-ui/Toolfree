/* Toolsaku converters: PDF to Word, Word to PDF, Background Remover, HEIC to JPG and Image to Pixel Art.
   Everything runs in the browser. Libraries (PDF.js, JSZip, mammoth, html2pdf, heic2any, @imgly/background-removal)
   load lazily from jsDelivr with an unpkg / esm.sh fallback and a timeout, only when the tool needs them. Uses window.Toolora from core.js. */
(function () {
  "use strict";
  const T = window.Toolora;
  if (!T) return;
  const { byId, ic, esc, fmtSize } = T;
  const J = "https://cdn.jsdelivr.net/npm/", U = "https://unpkg.com/";
  const LIBS = {
    pdfjs: ["pdfjs-dist@3.11.174/build/pdf.min.js"], pdfworker: "pdfjs-dist@3.11.174/build/pdf.worker.min.js",
    jszip: ["jszip@3.10.1/dist/jszip.min.js"], mammoth: ["mammoth@1.8.0/mammoth.browser.min.js"],
    html2pdf: ["html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js"], heic2any: ["heic2any@0.0.4/dist/heic2any.min.js"],
  };
  const BGR = [J + "@imgly/background-removal@1.7.0/+esm", "https://esm.sh/@imgly/background-removal@1.7.0"];
  const LOAD_MS = 30000, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ENGINE_ERR = "The converter engine couldn't load. Check your internet connection or turn off any content blocker, then try again.";

  const css = document.createElement("style");
  css.textContent = `.x-ws [hidden]{display:none!important}
.x-cnote{font-size:14px;padding:10px 12px;border-radius:12px;background:var(--soft);margin:0}
.x-vbar{display:flex;align-items:center;gap:12px;margin-top:12px}.x-vbar progress{flex:1;height:10px;accent-color:var(--blue)}.x-vbar b{min-width:44px;text-align:right;color:var(--navy)}
.x-pic{width:56px;height:56px;border-radius:8px;display:grid;place-items:center;flex:none;background:var(--soft);color:var(--blue)}
.x-docprev{width:100%;max-height:60vh;overflow:auto;background:#fff;color:#111;border-radius:8px;padding:24px;font:15px/1.55 Georgia,"Times New Roman",serif;text-align:left;box-shadow:0 2px 12px rgba(11,27,63,.12)}
.x-docprev *{color:#111!important}.x-docprev img{max-width:100%;height:auto;box-shadow:none}.x-docprev table{border-collapse:collapse}.x-docprev td,.x-docprev th{border:1px solid #bbb!important;padding:4px 6px}
.x-docprev h1,.x-docprev h2,.x-docprev h3{font-family:Arial,Helvetica,sans-serif;line-height:1.25;margin:.8em 0 .4em}
.x-prev canvas{max-width:100%;max-height:62vh;border-radius:6px;box-shadow:0 2px 12px rgba(11,27,63,.12)}
.x-prev canvas.x-px{image-rendering:pixelated;image-rendering:crisp-edges}
.x-swatches{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}.x-swatches i{width:14px;height:14px;border-radius:3px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.15)}
.x-pal{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.x-pal .x-chip{padding:8px 10px}
.x-cmp{position:absolute;top:18px;left:18px;z-index:2;font-size:13px;min-height:36px;padding:4px 12px}
.x-bgsw{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.x-bgsw .x-chip{min-width:44px}
.x-bgsw input[type=color]{width:56px!important;padding:4px}
.x-chk{background:#fff conic-gradient(#e6e9ef 25%,#fff 0 50%,#e6e9ef 0 75%,#fff 0) 0 0/16px 16px}
@media (max-width:859px){.x-pvfirst>.x-grid>:last-child{order:-1}}
@media (max-width:420px){.x-pal{grid-template-columns:1fr 1fr}.x-docprev{padding:14px;font-size:14px}}`;
  document.head.appendChild(css);

  /* ===== Lazy library loading: jsDelivr first, then unpkg, each with a timeout ===== */
  const pending = {};
  function tag(src, ok, ms) {
    return new Promise((res, rej) => {
      const s = document.createElement("script"); let done = false;
      const t = setTimeout(() => { if (done) return; done = true; s.remove(); rej(new Error("timeout " + src)); }, ms || LOAD_MS);
      s.src = src; s.async = true;
      s.onload = () => { if (done) return; done = true; clearTimeout(t); ok() ? res() : rej(new Error("bad " + src)); };
      s.onerror = () => { if (done) return; done = true; clearTimeout(t); s.remove(); rej(new Error("net " + src)); };
      document.head.appendChild(s);
    });
  }
  function lib(name, ok) {
    if (ok()) return Promise.resolve();
    const paths = LIBS[name];
    return (pending[name] = pending[name] || (async () => {
      let last;
      for (const base of [J, U]) for (const p of paths) { try { await tag(base + p, ok); return; } catch (e) { last = e; } }
      throw last || new Error("load");
    })().catch((e) => { delete pending[name]; throw e; }));
  }
  let dynImport; try { dynImport = new Function("u", "return import(u)"); } catch (e) { dynImport = null; }
  async function importAny(urls, ms) {
    let last;
    for (const u of urls) {
      try {
        if (!dynImport) throw new Error("This browser can't load modules.");
        return await Promise.race([dynImport(u), wait(ms || 45000).then(() => { throw new Error("timeout " + u); })]);
      } catch (e) { last = e; }
    }
    throw last;
  }
  const loadPdfJs = () => lib("pdfjs", () => !!window.pdfjsLib).then(() => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = J + LIBS.pdfworker; });
  const loadZip = () => lib("jszip", () => !!window.JSZip);

  /* ===== Shared file workspace (same look as the PDF and image tools) ===== */
  function shell(m, o) {
    m.innerHTML = `<div class="x-ws">
      <label class="x-drop" tabindex="0"><input type="file"${o.multi ? " multiple" : ""} accept="${o.accept}" class="x-sr" tabindex="-1" aria-label="${esc(o.choose)}">
        <span class="x-ic">${ic("upload", 28)}</span><strong>${esc(o.drop)} <u>tap to choose</u></strong>
        <span class="x-note">${o.note}</span><span class="x-note">Processed on your device — nothing is uploaded.</span></label>
      <p class="x-state x-eng" aria-live="polite"></p><p class="x-err" role="alert" hidden></p>
      <div class="x-edit${o.pvfirst ? " x-pvfirst" : ""}" hidden>
        <p class="x-src"><b class="x-fname"></b><span class="x-orig"></span></p>
        <div class="x-grid"><div class="x-ctrls">${o.controls || ""}${o.multi ? `<button type="button" class="x-btn x-add">+ Add more</button>` : ""}
          <button type="button" class="x-btn x-primary x-go">${ic(o.icon, 20)} ${esc(o.go)}</button></div>
          <div><div class="x-prev">${o.prev || ""}<div class="x-spin" hidden role="status" aria-label="Processing"></div></div>
            <div class="x-vbar" hidden><progress max="100" value="0"></progress><b>0%</b></div>
            <p class="x-state x-prog" aria-live="polite"></p><p class="x-info" aria-live="polite"></p><p class="x-extra"></p>
            <div class="x-actions"><a class="x-btn x-primary x-dl is-busy">${ic("download", 20)} <span>${esc(o.dl || "Download")}</span></a>${o.more || ""}<button type="button" class="x-btn x-reset">Reset</button></div>
            <p class="x-hint">If the download doesn't start, long-press the button and choose to save the file.</p></div></div></div></div>`;
    const q = (s) => m.querySelector(s), input = q("input[type=file]"), drop = q(".x-drop"), err = q(".x-err"), eng = q(".x-eng"), edit = q(".x-edit"),
      spin = q(".x-spin"), prog = q(".x-prog"), info = q(".x-info"), extra = q(".x-extra"), dl = q(".x-dl"), go = q(".x-go"), addB = q(".x-add"),
      vbar = q(".x-vbar"), pbar = vbar.querySelector("progress"), pnum = vbar.querySelector("b");
    let urls = [], onFiles = null, onGo = null, onReset = null, working = false, engP = null;
    const W = { q, dl, extra };
    W.fail = (msg) => { err.textContent = msg; err.hidden = false; };
    W.prog = (t) => (prog.textContent = t || "");
    W.pct = (p) => { if (p == null) { vbar.hidden = true; return; } vbar.hidden = false; pbar.value = Math.max(0, Math.min(100, p)); pnum.textContent = Math.round(p) + "%"; };
    W.show = (on) => { edit.hidden = !on; drop.hidden = !!on; };
    W.url = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
    W.clear = () => {
      urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
      dl.removeAttribute("href"); dl.removeAttribute("download"); dl.classList.add("is-busy"); info.textContent = ""; extra.innerHTML = ""; extra.className = "x-extra";
      if (o.onClear) o.onClear(W);
    };
    W.file = (blob, name, text) => { dl.href = W.url(blob); dl.download = name; dl.classList.remove("is-busy"); info.textContent = text || ""; };
    W.note = (html, warn) => { extra.innerHTML = html || ""; extra.className = "x-extra" + (warn ? " is-warn" : ""); };
    W.busy = (on) => { working = on; spin.hidden = !on; [go, addB].forEach((b) => b && (b.classList.toggle("is-busy", on), (b.disabled = on))); };
    W.ready = () => {
      if (!o.engine) return Promise.resolve();
      if (!engP) { eng.textContent = o.engineText || "Loading the converter…"; engP = o.engine().finally(() => (eng.textContent = "")).catch((e) => { engP = null; throw e; }); }
      return engP;
    };
    async function add(files) {
      if (working || !files || !files.length) return;
      err.hidden = true;
      try { await W.ready(); } catch (e) { input.value = ""; return W.fail(ENGINE_ERR); }
      W.busy(true);
      let bad = [];
      try { bad = (await onFiles([...files])) || []; } catch (e) { bad = [(e && e.message) || "Something went wrong reading that file."]; }
      finally { W.busy(false); W.prog(); input.value = ""; if (bad.length) W.fail(bad.join(" ")); }
    }
    async function run() {
      if (working) return;
      err.hidden = true; W.clear(); W.busy(true);
      try { await W.ready(); await onGo(); } catch (e) { W.clear(); W.fail((e && e.user && e.message) || (e && /load|net |timeout|import|module/i.test(e.message || "") ? ENGINE_ERR : (e && e.message) || "Something went wrong. Try a smaller file.")); console.warn(e); }
      finally { W.busy(false); W.prog(); W.pct(null); }
    }
    W.on = (f, g, r) => { onFiles = f; onGo = g; onReset = r; };
    W.run = run;
    input.addEventListener("change", () => add(input.files));
    drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
    [["dragenter", 1], ["dragover", 1], ["dragleave", 0], ["drop", 0]].forEach(([ev, on]) => m.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.toggle("is-over", !!on); }));
    m.addEventListener("drop", (e) => add(e.dataTransfer.files));
    if (addB) addB.addEventListener("click", () => input.click());
    go.addEventListener("click", run);
    dl.addEventListener("click", (e) => { if (o.onDl && o.onDl(e) === false) return; if (!dl.getAttribute("href")) e.preventDefault(); });
    m.querySelectorAll(".x-ctrls select, .x-ctrls input").forEach((s) => s.addEventListener(s.tagName === "SELECT" ? "change" : "input", () => o.live ? o.live(W) : W.clear()));
    q(".x-reset").addEventListener("click", () => { if (working) return; W.clear(); onReset && onReset(); input.value = ""; err.hidden = true; W.show(false); drop.focus(); });
    if (o.preload) W.ready().catch(() => {});
    return W;
  }
  const uerr = (msg) => Object.assign(new Error(msg), { user: true });
  const baseName = (n) => n.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-").slice(0, 60) || "file";
  const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const fileRow = (name, text) => `<ol class="x-thumbs" style="width:100%"><li><span class="x-pic">${ic("file", 26)}</span><span class="x-tn"><b>${esc(name)}</b>${text}</span></li></ol>`;

  /* ======================================================================================
     PDF to Word: PDF.js reads each text item with its position, size and font; lines are
     rebuilt, joined into paragraphs, headings come from font size, images from the page's
     drawing commands. The .docx is written by hand (WordprocessingML) and zipped with JSZip.
     ====================================================================================== */
  const xmlEsc = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const BULLET = /^\s*([•●▪■◦‣∙·\-–*]|\(?\d{1,3}[.)]|\(?[a-zA-Z][.)])\s+/;

  async function jsOpen(bytes) {
    const open = (opt) => window.pdfjsLib.getDocument({ data: bytes.slice(0), isEvalSupported: false, ...opt }).promise;
    try { return await open({}); } catch (e) {
      if (e && (e.name === "PasswordException" || /InvalidPDF|MissingPDF/.test(e.name || ""))) throw e;
      return open({ disableWorker: true });
    }
  }
  function objGet(store, id, ms) {
    return new Promise((res) => {
      let done = false; const t = setTimeout(() => { if (!done) { done = true; res(null); } }, ms || 4000);
      try { store.get(id, (v) => { if (!done) { done = true; clearTimeout(t); res(v); } }); } catch (e) { clearTimeout(t); res(null); }
    });
  }
  function imgToCanvas(o) {
    if (!o || !o.width || !o.height) return null;
    const sc = Math.min(1, 2000 / Math.max(o.width, o.height));
    const c = document.createElement("canvas"), x = c.getContext("2d");
    let src = null;
    if (o.bitmap) src = o.bitmap;
    else if (o.data) {
      const s = document.createElement("canvas"); s.width = o.width; s.height = o.height;
      const sx = s.getContext("2d"), id = sx.createImageData(o.width, o.height), d = id.data, n = o.width * o.height, a = o.data;
      if (o.kind === 3 || a.length === n * 4) d.set(a.subarray ? a.subarray(0, n * 4) : a.slice(0, n * 4));
      else if (o.kind === 2 || a.length === n * 3) { for (let i = 0, j = 0; i < n; i++, j += 3) { d[i * 4] = a[j]; d[i * 4 + 1] = a[j + 1]; d[i * 4 + 2] = a[j + 2]; d[i * 4 + 3] = 255; } }
      else if (o.kind === 1) { const row = (o.width + 7) >> 3; for (let y = 0; y < o.height; y++) for (let xx = 0; xx < o.width; xx++) { const v = (a[y * row + (xx >> 3)] >> (7 - (xx & 7))) & 1 ? 255 : 0, k = (y * o.width + xx) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; } }
      else return null;
      sx.putImageData(id, 0, 0); src = s;
    } else return null;
    c.width = Math.max(1, Math.round(o.width * sc)); c.height = Math.max(1, Math.round(o.height * sc));
    x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  function hasAlpha(c) {
    try { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, step = Math.max(4, Math.floor(d.length / 4 / 20000) * 4); for (let i = 3; i < d.length; i += step) if (d[i] < 250) return true; } catch (e) { return true; }
    return false;
  }
  const toBlob = (c, type, q) => new Promise((r) => c.toBlob((b) => r(b), type, q));

  async function readPage(page, opt, OPS) {
    const vp = page.getViewport({ scale: 1 }), W = vp.width, H = vp.height;
    const imgs = [];
    let ops = null;
    try { ops = await page.getOperatorList(); } catch (e) { ops = null; }
    if (ops && opt.images) {
      let ctm = [1, 0, 0, 1, 0, 0]; const st = [];
      for (let k = 0; k < ops.fnArray.length; k++) {
        const fn = ops.fnArray[k], a = ops.argsArray[k];
        if (fn === OPS.save) st.push(ctm);
        else if (fn === OPS.restore) ctm = st.pop() || ctm;
        else if (fn === OPS.transform) ctm = mul(ctm, a);
        else if (fn === OPS.paintFormXObjectBegin) { st.push(ctm); if (a && a[0] && a[0].length === 6) ctm = mul(ctm, a[0]); }
        else if (fn === OPS.paintFormXObjectEnd) ctm = st.pop() || ctm;
        else if (fn === OPS.paintImageXObject || fn === OPS.paintJpegXObject || fn === OPS.paintInlineImageXObject) {
          const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([u, v]) => [ctm[0] * u + ctm[2] * v + ctm[4], ctm[1] * u + ctm[3] * v + ctm[5]]);
          const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
          if (w < 12 || h < 12 || imgs.length >= 40) continue;
          imgs.push({ id: fn === OPS.paintInlineImageXObject ? null : a[0], inline: fn === OPS.paintInlineImageXObject ? a[0] : null, top: Math.max(...ys), w, h, x: Math.min(...xs) });
        }
      }
      for (const im of imgs) {
        let o = im.inline;
        if (!o && im.id) o = await objGet(String(im.id).startsWith("g_") ? page.commonObjs : page.objs, im.id);
        const c = imgToCanvas(o);
        if (c) { const png = (o.bitmap || o.kind === 3) && hasAlpha(c); im.blob = await toBlob(c, png ? "image/png" : "image/jpeg", 0.9); im.ext = png ? "png" : "jpeg"; c.width = c.height = 0; }
      }
    }
    const tc = await page.getTextContent();
    const fontInfo = (id) => {
      try { if (page.commonObjs.has(id)) { const f = page.commonObjs.get(id); const n = (f && (f.name || f.loadedName)) || ""; return { bold: !!(f && f.bold) || /bold|black|heavy|semibold|demi/i.test(n), italic: !!(f && f.italic) || /italic|oblique/i.test(n) }; } } catch (e) {}
      const fam = (tc.styles[id] && tc.styles[id].fontFamily) || "";
      return { bold: /bold|black|heavy/i.test(fam), italic: /italic|oblique/i.test(fam) };
    };
    const items = tc.items.filter((it) => it.str != null && it.str.length && it.transform).map((it) => {
      const t = it.transform, size = Math.hypot(t[2], t[3]) || it.height || 10, f = fontInfo(it.fontName);
      return { s: it.str, x: t[4], y: t[5], w: it.width || it.str.length * size * 0.5, size, bold: f.bold, italic: f.italic };
    }).filter((it) => it.s.trim() || it.s === " ");
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) {
      let L = null;
      for (let i = lines.length - 1; i >= Math.max(0, lines.length - 3); i--) if (Math.abs(lines[i].y - it.y) < Math.min(lines[i].size, it.size) * 0.5) { L = lines[i]; break; }
      if (!L) { L = { y: it.y, size: it.size, items: [] }; lines.push(L); }
      L.items.push(it); if (it.s.trim()) L.size = Math.max(L.size, it.size);
    }
    const out = [];
    for (const L of lines) {
      L.items.sort((a, b) => a.x - b.x);
      const runs = []; let prev = null, text = "";
      for (const it of L.items) {
        let s = it.s;
        if (prev) { const gap = it.x - (prev.x + prev.w); if (gap > it.size * 0.18 && !/\s$/.test(text) && !/^\s/.test(s)) s = (gap > it.size * 2.5 ? "\t" : " ") + s; }
        const r = runs[runs.length - 1], sz = Math.round(it.size * 2) / 2;
        if (r && r.bold === it.bold && r.italic === it.italic && Math.abs(r.size - sz) < 0.6) r.t += s; else runs.push({ t: s, bold: it.bold, italic: it.italic, size: sz });
        text += s; prev = it;
      }
      const t = text.replace(/\s+$/, "");
      if (!t.trim()) continue;
      const x0 = L.items[0].x, last = L.items[L.items.length - 1];
      out.push({ type: "line", y: L.y, top: L.y + L.size * 0.8, size: L.size, x0, x1: last.x + last.w, text: t, runs, bold: runs.every((r) => r.bold || !r.t.trim()) });
    }
    imgs.filter((i) => i.blob).forEach((i) => out.push({ type: "img", top: i.top, w: i.w, h: i.h, blob: i.blob, ext: i.ext }));
    out.sort((a, b) => b.top - a.top);
    return { W, H, els: out, chars: items.reduce((n, i) => n + i.s.length, 0) };
  }

  function buildBlocks(pages, opt) {
    const hist = {};
    pages.forEach((p) => p.els.forEach((e) => { if (e.type === "line") { const k = Math.round(e.size * 2) / 2; hist[k] = (hist[k] || 0) + e.text.length; } }));
    const body = +(Object.entries(hist).sort((a, b) => b[1] - a[1])[0] || [11])[0] || 11;
    const blocks = [];
    pages.forEach((p, pi) => {
      const ls = p.els.filter((e) => e.type === "line"), rights = ls.map((l) => l.x1).sort((a, b) => a - b), lefts = ls.map((l) => l.x0).sort((a, b) => a - b);
      const right = rights.length ? rights[Math.floor(rights.length * 0.9)] : p.W, left = lefts.length ? lefts[Math.floor(lefts.length * 0.1)] : 0;
      if (pi && opt.breaks) blocks.push({ type: "break" });
      let cur = null, prev = null;
      const flush = () => { if (cur) blocks.push(cur); cur = null; };
      for (const e of p.els) {
        if (e.type === "img") { flush(); blocks.push(e); prev = null; continue; }
        const ratio = e.size / body, lvl = e.text.length > 200 ? 0 : ratio >= 1.7 ? 1 : ratio >= 1.35 ? 2 : (ratio >= 1.15 || (e.bold && ratio >= 1.05 && e.text.length < 90)) ? 3 : 0;
        const gap = prev ? prev.y - e.y : 0;
        const center = Math.abs((e.x0 + e.x1) / 2 - p.W / 2) < p.W * 0.04 && e.x0 > left + e.size * 2 && e.x1 < right - e.size * 2;
        const join = cur && prev && !cur.lvl && !lvl && gap > 0 && gap < Math.max(prev.size, e.size) * 1.75 && Math.abs(prev.size - e.size) < body * 0.12 &&
          !BULLET.test(e.text) && !cur.center && !center && (opt.keep || prev.x1 > right - Math.max(prev.size, e.size) * 4);
        const joinHead = cur && prev && cur.lvl && lvl === cur.lvl && gap > 0 && gap < e.size * 1.5;
        if (join || joinHead) {
          if (opt.keep && !joinHead) cur.runs.push({ br: true });
          else { const lr = cur.runs[cur.runs.length - 1]; if (lr && !lr.br && /[A-Za-z]-$/.test(lr.t) && /^[a-z]/.test(e.text)) lr.t = lr.t.slice(0, -1); else cur.runs.push({ t: " ", size: e.runs[0].size }); }
          e.runs.forEach((r) => cur.runs.push({ ...r }));
          cur.space = 0;
        } else {
          flush();
          cur = { type: "p", lvl, center, runs: e.runs.map((r) => ({ ...r })), indent: Math.max(0, e.x0 - left), size: e.size, before: prev ? Math.max(0, gap - e.size * 1.25) : 0 };
        }
        prev = e;
      }
      flush();
    });
    return { blocks, body };
  }

  async function writeDocx(pages, opt) {
    const { blocks, body } = buildBlocks(pages, opt);
    const p0 = pages[0] || { W: 612, H: 792 }, tw = (pt) => Math.round(pt * 20), emu = (pt) => Math.round(pt * 12700);
    const allL = pages.flatMap((p) => p.els.filter((e) => e.type === "line")), mL = allL.length ? Math.min(...allL.map((l) => l.x0)) : 72;
    const margin = Math.max(36, Math.min(90, mL || 72)), textW = p0.W - margin * 2;
    const zip = new window.JSZip(), media = [];
    const bodySz = Math.round(body * 2);
    const rXml = (r, isHead) => {
      if (r.br) return "<w:r><w:br/></w:r>";
      const sz = Math.round(r.size * 2), pr = (r.bold && !isHead ? "<w:b/><w:bCs/>" : "") + (r.italic ? "<w:i/><w:iCs/>" : "") + (sz && (isHead || Math.abs(sz - bodySz) > 1) ? `<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>` : "");
      return r.t.split("\t").map((t, i) => (i ? "<w:r><w:tab/></w:r>" : "") + (t ? `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ""}<w:t xml:space="preserve">${xmlEsc(t)}</w:t></w:r>` : "")).join("");
    };
    let xml = "", picId = 1;
    for (const b of blocks) {
      if (b.type === "break") { xml += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; continue; }
      if (b.type === "img") {
        const n = media.length + 1, name = `image${n}.${b.ext === "png" ? "png" : "jpeg"}`; media.push({ name, blob: b.blob });
        let w = b.w, h = b.h; if (w > textW) { h = (h * textW) / w; w = textW; }
        const cx = emu(w), cy = emu(h), id = picId++;
        xml += `<w:p><w:pPr><w:spacing w:after="120"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Picture ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
        continue;
      }
      const ppr = (b.lvl ? `<w:pStyle w:val="Heading${b.lvl}"/>` : "") + `<w:spacing w:before="${Math.min(480, tw(b.before || 0))}" w:after="${b.lvl ? 120 : 160}"/>` +
        (b.center ? '<w:jc w:val="center"/>' : b.indent > 8 && b.indent < textW / 2 ? `<w:ind w:left="${tw(b.indent)}"/>` : "");
      xml += `<w:p><w:pPr>${ppr}</w:pPr>${b.runs.map((r) => rXml(r, !!b.lvl)).join("")}</w:p>`;
    }
    const sect = `<w:sectPr><w:pgSz w:w="${tw(p0.W)}" w:h="${tw(p0.H)}"${p0.W > p0.H ? ' w:orient="landscape"' : ""}/><w:pgMar w:top="${tw(margin)}" w:right="${tw(margin)}" w:bottom="${tw(margin)}" w:left="${tw(margin)}" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>`;
    const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
    zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${NS}><w:body>${xml || "<w:p/>"}${sect}</w:body></w:document>`);
    const hs = (n, sz) => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:rFonts w:asciiTheme="majorHAnsi" w:hAnsiTheme="majorHAnsi"/><w:b/><w:bCs/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr></w:style>`;
    zip.file("word/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Mangal"/><w:sz w:val="${bodySz}"/><w:szCs w:val="${bodySz}"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${hs(1, 36)}${hs(2, 30)}${hs(3, 26)}</w:styles>`);
    zip.file("word/settings.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>');
    zip.file("word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>${media.map((m, i) => `<Relationship Id="rIdImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.name}"/>`).join("")}</Relationships>`);
    media.forEach((m) => zip.file("word/media/" + m.name, m.blob));
    const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    zip.file("docProps/core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEsc(opt.title || "")}</dc:title><dc:creator>Toolsaku PDF to Word</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
    zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
    zip.file("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
    const blob = await zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", compression: "DEFLATE", compressionOptions: { level: 6 } });
    return { blob, paras: blocks.filter((b) => b.type === "p").length, heads: blocks.filter((b) => b.lvl).length, images: media.length };
  }

  function toolPdfToWord(m) {
    let file = null, doc = null;
    const W = shell(m, { accept: "application/pdf,.pdf", choose: "Choose a PDF", drop: "Drop a PDF here or", note: "PDF only · <b>max 50 MB</b>", icon: "convert", go: "Convert to Word", dl: "Download .docx",
      engine: () => Promise.all([loadPdfJs(), loadZip()]), engineText: "Loading the PDF engine…", preload: 1,
      prev: '<div class="x-filebox" style="width:100%"></div>',
      controls: `<label class="x-check"><input type="checkbox" name="img" checked> Include images</label>
        <label class="x-check"><input type="checkbox" name="brk" checked> Start each PDF page on a new page</label>
        <label class="x-check"><input type="checkbox" name="keep"> Keep the PDF's line breaks</label>
        <p class="x-cnote">Text, headings, bold and italic, paragraphs and images are rebuilt as an editable Word file. Scanned PDFs have no text to extract, so their pages come through as images.</p>` });
    W.on(async (files) => {
      const f = files[0];
      if (!(f.type === "application/pdf" || /\.pdf$/i.test(f.name))) return [`“${f.name}” isn't a PDF. Please choose a PDF file.`];
      if (f.size > 50 * 1048576) return [`“${f.name}” is ${fmtSize(f.size)}. The limit is 50 MB.`];
      W.prog(`Reading ${f.name}…`);
      const bytes = new Uint8Array(await f.arrayBuffer());
      try { if (doc) doc.destroy(); doc = await jsOpen(bytes); } catch (e) { return [e && e.name === "PasswordException" ? "This PDF is password-protected. Remove the password first, then add it again." : `“${f.name}” couldn't be opened. It may be damaged or not a real PDF.`]; }
      file = f; W.clear(); W.show(true);
      W.q(".x-fname").textContent = f.name; W.q(".x-orig").textContent = ` · ${pl(doc.numPages, "page")} · ${fmtSize(f.size)}`;
      W.q(".x-filebox").innerHTML = fileRow(f.name, `${pl(doc.numPages, "page")} · ${fmtSize(f.size)}`);
      return files.length > 1 ? ["PDF to Word converts one PDF at a time, so only the first file was used."] : [];
    }, async () => {
      if (!doc) throw uerr("Add a PDF first.");
      const opt = { images: W.q("[name=img]").checked, breaks: W.q("[name=brk]").checked, keep: W.q("[name=keep]").checked, title: file.name.replace(/\.pdf$/i, "") };
      const pages = [], n = doc.numPages, OPS = window.pdfjsLib.OPS;
      for (let i = 1; i <= n; i++) {
        W.prog(`Reading page ${i} of ${n}…`); W.pct(((i - 1) / n) * 90); await wait(5);
        const pg = await doc.getPage(i);
        let p = await readPage(pg, opt, OPS);
        if (p.chars < 4 && !p.els.some((e) => e.type === "img")) {
          /* no text and no image objects (vector or unusual scan): put the rendered page in as a picture */
          const vp = pg.getViewport({ scale: 2 }), c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
          await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
          p.els.push({ type: "img", top: p.H, w: p.W, h: p.H, blob: await toBlob(c, "image/jpeg", 0.88), ext: "jpeg" }); c.width = c.height = 0; p.scan = 1;
        }
        pages.push(p); pg.cleanup();
      }
      W.prog("Writing the Word file…"); W.pct(95); await wait(10);
      const r = await writeDocx(pages, opt), name = baseName(file.name) + ".docx";
      W.pct(100);
      W.file(r.blob, name, `${name} ready: ${pl(n, "page")} · ${pl(r.paras, "paragraph")} · ${pl(r.heads, "heading")} · ${pl(r.images, "image")} · ${fmtSize(r.blob.size)}`);
      const scans = pages.filter((p) => p.scan || p.chars < 4).length;
      if (scans) W.note(`${pl(scans, "page")} had no selectable text (scanned), so ${scans === 1 ? "it was" : "they were"} added as an image.`, true);
    }, () => { if (doc) doc.destroy(); doc = file = null; });
  }

  /* ======================================================================================
     Word to PDF: mammoth turns the .docx into clean HTML (headings, lists, tables, images),
     then html2pdf (html2canvas + jsPDF) lays it out on A4 or Letter pages.
     ====================================================================================== */
  function toolWordToPdf(m) {
    let file = null, html = "", sizes = [];
    const W = shell(m, { accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document", choose: "Choose a Word file", drop: "Drop a Word .docx file here or", note: "DOCX only · <b>max 30 MB</b>",
      icon: "file", go: "Convert to PDF", dl: "Download PDF", engine: () => lib("mammoth", () => !!window.mammoth), engineText: "Loading the Word reader…", preload: 1,
      prev: '<div class="x-docprev" aria-label="Document preview"></div>',
      controls: `<label>Page size<select name="ps"><option value="a4">A4</option><option value="letter">US Letter</option></select></label>
        <label>Orientation<select name="or"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>
        <label>Margins<select name="mg"><option value="12">Narrow · 12 mm</option><option value="20" selected>Normal · 20 mm</option><option value="28">Wide · 28 mm</option></select></label>
        <p class="x-cnote">Text, headings, lists, tables and pictures are kept. Pages are drawn as sharp images, so text in the PDF isn't selectable. Very complex layouts (text boxes, columns) are simplified.</p>` });
    const box = W.q(".x-docprev");
    W.on(async (files) => {
      const f = files[0];
      if (/\.doc$/i.test(f.name)) return [`“${f.name}” is an old .doc file. Open it in Word or Google Docs and save it as .docx, then add it again.`];
      if (!/\.docx$/i.test(f.name) && f.type !== "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return [`“${f.name}” isn't a Word .docx file.`];
      if (f.size > 30 * 1048576) return [`“${f.name}” is ${fmtSize(f.size)}. The limit is 30 MB.`];
      W.prog(`Reading ${f.name}…`);
      let r;
      const buf = await f.arrayBuffer();
      sizes = [];
      try { await loadZip(); const z = await window.JSZip.loadAsync(buf), x = await z.file("word/document.xml").async("string");
        sizes = [...x.matchAll(/<w:drawing>[\s\S]*?<wp:extent cx="(\d+)" cy="(\d+)"/g)].map((mm) => [+mm[1] / 9525, +mm[2] / 9525]); } catch (e) { sizes = []; }
      try { r = await window.mammoth.convertToHtml({ arrayBuffer: buf }, { styleMap: ["p[style-name='Title'] => h1.title:fresh", "p[style-name='Subtitle'] => h2.subtitle:fresh"] }); }
      catch (e) { return [`“${f.name}” couldn't be opened. It may be damaged, password-protected or not a real .docx file.`]; }
      html = r.value || "<p></p>"; file = f; W.clear(); W.show(true);
      box.innerHTML = html;
      box.querySelectorAll("script,iframe,object,embed").forEach((x) => x.remove());
      /* mammoth drops picture sizes; put back the width and height Word stored (EMU -> CSS px) */
      box.querySelectorAll("img").forEach((im, i) => { const sz = sizes[i]; if (sz && sz[0] > 0) { im.setAttribute("width", Math.round(sz[0])); im.setAttribute("height", Math.round(sz[1])); im.style.width = Math.round(sz[0]) + "px"; im.style.height = "auto"; } });
      box.querySelectorAll("*").forEach((x) => [...x.attributes].forEach((a) => { if (/^on/i.test(a.name)) x.removeAttribute(a.name); }));
      html = box.innerHTML;
      const words = (box.textContent.match(/\S+/g) || []).length;
      W.q(".x-fname").textContent = f.name; W.q(".x-orig").textContent = ` · ${words.toLocaleString()} words · ${fmtSize(f.size)}`;
      return files.length > 1 ? ["Word to PDF converts one file at a time, so only the first file was used."] : [];
    }, async () => {
      if (!html) throw uerr("Add a Word file first.");
      W.prog("Loading the PDF maker…"); W.pct(5);
      await lib("html2pdf", () => !!window.html2pdf);
      const ps = W.q("[name=ps]").value, or = W.q("[name=or]").value, mg = +W.q("[name=mg]").value;
      const pageW = (ps === "a4" ? (or === "portrait" ? 210 : 297) : or === "portrait" ? 215.9 : 279.4) - mg * 2;
      const el = document.createElement("div");
      el.innerHTML = `<style>.tk-doc{font:11.5pt/1.5 Calibri,Carlito,Arial,"Noto Sans","Noto Sans Devanagari",sans-serif;color:#111;width:${pageW}mm}.tk-doc *{color:#111}
.tk-doc h1{font-size:20pt;margin:0 0 8pt}.tk-doc h2{font-size:16pt;margin:12pt 0 6pt}.tk-doc h3{font-size:13pt;margin:10pt 0 4pt}.tk-doc h4,.tk-doc h5,.tk-doc h6{font-size:12pt;margin:8pt 0 4pt}
.tk-doc p{margin:0 0 8pt}.tk-doc ul,.tk-doc ol{margin:0 0 8pt;padding-left:22pt}.tk-doc li{margin:0 0 3pt}.tk-doc img{max-width:100%;height:auto}
.tk-doc table{border-collapse:separate;border-spacing:0;width:100%;margin:0 0 10pt;border-top:1px solid #999;border-left:1px solid #999;padding-bottom:1px}.tk-doc td,.tk-doc th{border:0;border-right:1px solid #999!important;border-bottom:1px solid #999!important;padding:3pt 5pt!important;vertical-align:top;background:none}.tk-doc td p,.tk-doc th p{margin:0}.tk-doc a{color:#1a56db}</style><div class="tk-doc">${html}</div>`;
      W.prog("Laying out pages…"); W.pct(20);
      const name = baseName(file.name) + ".pdf";
      const worker = window.html2pdf().set({ margin: mg, filename: name, image: { type: "jpeg", quality: 0.95 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false },
        jsPDF: { unit: "mm", format: ps, orientation: or, compress: true }, pagebreak: { mode: ["css", "legacy"], avoid: ["img", "h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "table", "blockquote"] } }).from(el.querySelector(".tk-doc").parentNode);
      const tick = setInterval(() => { const v = +W.q("progress").value; if (v < 90) W.pct(v + 3); }, 400);
      let blob;
      try { blob = await worker.outputPdf("blob"); } finally { clearInterval(tick); }
      let pages = 0; try { pages = (await blob.slice(0, Math.min(blob.size, 4e6)).text()).match(/\/Type\s*\/Page[^s]/g).length; } catch (e) {}
      W.pct(100);
      W.file(new Blob([blob], { type: "application/pdf" }), name, `${name} ready${pages ? ": " + pl(pages, "page") : ""} · ${fmtSize(blob.size)}`);
    }, () => { html = ""; file = null; box.innerHTML = ""; });
  }

  /* ======================================================================================
     Background Remover: @imgly/background-removal (ONNX model run in the browser). The model
     downloads once (about 44 MB fast / 88 MB best) and is cached by the browser.
     ====================================================================================== */
  const IMG_OK = /^image\/(jpeg|png|webp)$/i, IMG_EXT = /\.(jpe?g|png|webp)$/i;
  function loadImage(src) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(uerr("This image couldn't be opened. It may be damaged or in a format your browser can't read.")); im.src = src; }); }
  function toolBgRemove(m) {
    let file = null, srcUrl = "", cut = null, cutUrl = "", bg = "transparent", showOrig = false, BR = null;
    const W = shell(m, { accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp", choose: "Choose an image", drop: "Drop a photo here or", note: "JPG, PNG or WEBP · <b>max 25 MB</b>",
      icon: "layers", go: "Remove background", dl: "Download PNG", pvfirst: 1,
      prev: '<button type="button" class="x-btn x-cmp" hidden>Show original</button><canvas class="x-bgc" aria-label="Result preview"></canvas>',
      more: '<a class="x-btn x-dljpg" hidden>Download JPG</a>',
      controls: `<label>Quality<select name="model"><option value="isnet_quint8" selected>Fast · 44 MB model, good for most photos</option><option value="isnet_fp16">Best · 88 MB model, finer edges (hair, fur)</option></select></label>
        <p class="x-lbl">Background</p><div class="x-bgsw"><button type="button" class="x-chip is-on" data-bg="transparent">None</button><button type="button" class="x-chip" data-bg="#ffffff">White</button><button type="button" class="x-chip" data-bg="#000000">Black</button><button type="button" class="x-chip" data-bg="#2563ff">Blue</button><input type="color" name="bgc" value="#ffd23f" aria-label="Custom background colour"></div>
        <p class="x-cnote">The AI model downloads once when you first remove a background and is then reused. Your photo stays on your device.</p>`,
      live: (W2) => { if (cut) paint(); },
      onClear: () => { const j = m.querySelector(".x-dljpg"); if (j) { j.hidden = true; j.removeAttribute("href"); } } });
    const cv = W.q(".x-bgc"), cmp = W.q(".x-cmp"), dlj = m.querySelector(".x-dljpg");
    async function paint() {
      const im = showOrig || !cut ? await loadImage(srcUrl) : cut;
      cv.width = im.naturalWidth || im.width; cv.height = im.naturalHeight || im.height;
      const x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height);
      if (bg !== "transparent" && cut && !showOrig) { x.fillStyle = bg; x.fillRect(0, 0, cv.width, cv.height); }
      x.drawImage(im, 0, 0);
      if (!cut || showOrig) return;
      const n = baseName(file.name);
      if (bg === "transparent") { W.file(await toBlob(cv, "image/png"), `${n}-no-bg.png`, `Transparent PNG · ${cv.width} × ${cv.height} px`); dlj.hidden = true; }
      else {
        const png = await toBlob(cv, "image/png"), jpg = await toBlob(cv, "image/jpeg", 0.92);
        W.file(png, `${n}-bg.png`, `PNG with ${bg} background · ${cv.width} × ${cv.height} px`);
        dlj.href = W.url(jpg); dlj.download = `${n}-bg.jpg`; dlj.hidden = false;
      }
    }
    W.on(async (files) => {
      const f = files[0];
      if (!IMG_OK.test(f.type) && !IMG_EXT.test(f.name)) return [/\.hei[cf]$/i.test(f.name) ? "That's an iPhone HEIC photo. Convert it with HEIC to JPG first, then add the JPG here." : `“${f.name}” isn't a JPG, PNG or WEBP image.`];
      if (f.size > 25 * 1048576) return [`“${f.name}” is ${fmtSize(f.size)}. The limit is 25 MB.`];
      if (srcUrl) URL.revokeObjectURL(srcUrl);
      srcUrl = URL.createObjectURL(f); file = f; cut = null; showOrig = false; cmp.hidden = true;
      const im = await loadImage(srcUrl);
      W.clear(); W.show(true);
      W.q(".x-fname").textContent = f.name; W.q(".x-orig").textContent = ` · ${im.naturalWidth} × ${im.naturalHeight} px · ${fmtSize(f.size)}`;
      await paint();
      setTimeout(() => W.run(), 50);
      return files.length > 1 ? ["Background Remover works on one photo at a time, so only the first one was used."] : [];
    }, async () => {
      if (!file) throw uerr("Add a photo first.");
      W.prog("Loading the AI engine…"); W.pct(2);
      if (!BR) BR = await importAny(BGR, 60000);
      const model = W.q("[name=model]").value, seen = {};
      const blob = await BR.removeBackground(file, {
        model, output: { format: "image/png", type: "foreground" },
        progress: (key, cur, total) => {
          if (/^fetch/.test(key)) { seen[key] = [cur, total]; const v = Object.values(seen), c = v.reduce((a, b) => a + b[0], 0), t = v.reduce((a, b) => a + b[1], 0) || 1; W.prog(`Downloading the AI model (first time only)… ${fmtSize(c)}`); W.pct(2 + (c / t) * 78); }
          else if (/compute/.test(key)) { W.prog("Removing the background…"); W.pct(85 + (total ? (cur / total) * 14 : 0)); }
        },
      });
      W.prog("Finishing…"); W.pct(99);
      if (cutUrl) URL.revokeObjectURL(cutUrl);
      cutUrl = URL.createObjectURL(blob); cut = await loadImage(cutUrl);
      /* the model's mask tops out just under fully opaque; snap near-solid and near-empty alpha so edges stay soft but the subject is solid */
      try {
        const c = document.createElement("canvas"); c.width = cut.naturalWidth; c.height = cut.naturalHeight; const x = c.getContext("2d"); x.drawImage(cut, 0, 0);
        const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
        for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 246 ? 255 : d[i] <= 6 ? 0 : Math.round(d[i] * 255 / 246);
        x.putImageData(id, 0, 0); cut = c;
      } catch (e) {}
      showOrig = false; cmp.hidden = false; cmp.textContent = "Show original";
      await paint();
    }, () => { file = cut = null; if (srcUrl) URL.revokeObjectURL(srcUrl); srcUrl = ""; cmp.hidden = true; const x = cv.getContext("2d"); x.clearRect(0, 0, cv.width, cv.height); });
    m.querySelector(".x-bgsw").addEventListener("click", (e) => {
      const b = e.target.closest("[data-bg]"); if (!b) return;
      m.querySelectorAll(".x-bgsw .x-chip").forEach((c) => c.classList.toggle("is-on", c === b)); bg = b.dataset.bg; if (cut) paint();
    });
    W.q("[name=bgc]").addEventListener("input", (e) => { m.querySelectorAll(".x-bgsw .x-chip").forEach((c) => c.classList.remove("is-on")); bg = e.target.value; if (cut) paint(); });
    W.q("[name=model]").addEventListener("change", () => { if (file && cut) { cut = null; W.run(); } });
    cmp.addEventListener("click", () => { showOrig = !showOrig; cmp.textContent = showOrig ? "Show result" : "Show original"; paint(); });
  }

  /* ======================================================================================
     HEIC to JPG: Safari decodes HEIC itself; elsewhere heic2any (libheif in WebAssembly) does.
     ====================================================================================== */
  function toolHeic(m) {
    let items = [];
    const W = shell(m, { multi: 1, accept: ".heic,.heif,image/heic,image/heif,image/heic-sequence,image/heif-sequence", choose: "Choose HEIC photos", drop: "Drop iPhone HEIC photos here or", note: "HEIC or HEIF · <b>max 50 MB each</b> · many at once",
      icon: "convert", go: "Convert", dl: "Download all (ZIP)", prev: '<ol class="x-thumbs x-hlist" style="width:100%" aria-label="Photos"></ol>',
      controls: `<label>Convert to<select name="fmt"><option value="image/jpeg">JPG · small, opens everywhere</option><option value="image/png">PNG · lossless, larger</option></select></label>
        <label class="x-qrow"><span>JPG quality: <b data-out="q">90</b></span><input type="range" name="q" min="40" max="100" value="90"></label>
        <p class="x-cnote">Photos are converted on your device. Large batches can take a while on older phones.</p>`,
      engine: () => loadZip(), preload: 1,
      live: () => { const q = W.q("[name=q]"); W.q('[data-out="q"]').textContent = q.value; W.q(".x-qrow").hidden = W.q("[name=fmt]").value !== "image/jpeg"; W.clear(); draw(); },
      onDl: (e) => { if (!items.some((i) => i.out)) { e.preventDefault(); return false; } } });
    const list = W.q(".x-hlist");
    function draw() {
      W.q(".x-fname").textContent = pl(items.length, "photo");
      W.q(".x-orig").textContent = ` · ${fmtSize(items.reduce((a, b) => a + b.f.size, 0))} in total`;
      list.innerHTML = items.map((it, i) => `<li>${it.thumb ? `<img src="${it.thumb}" alt="">` : `<span class="x-pic">${ic("image", 26)}</span>`}<span class="x-tn"><b>${esc(it.f.name)}</b>${esc(it.msg || fmtSize(it.f.size))}</span>${it.out ? `<a class="x-btn" href="${it.out}" download="${esc(it.name)}">${ic("download", 18)} Save</a>` : `<span class="x-tb"><button type="button" class="x-ib" data-rm="${i}" aria-label="Remove ${esc(it.f.name)}">×</button></span>`}</li>`).join("");
    }
    list.addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (!b) return; items.splice(+b.dataset.rm, 1); if (!items.length) { W.show(false); return; } W.clear(); draw(); });
    async function nativeDecode(f) {
      try { const u = URL.createObjectURL(f); try { const im = await loadImage(u); if (im.naturalWidth) return im; } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); } } catch (e) {}
      return null;
    }
    async function convertOne(f, type, q) {
      const im = await nativeDecode(f);
      if (im) {
        const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        const x = c.getContext("2d"); if (type === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); } x.drawImage(im, 0, 0);
        const b = await toBlob(c, type, q); c.width = c.height = 0; if (b) return { blob: b, w: im.naturalWidth, h: im.naturalHeight };
      }
      await lib("heic2any", () => !!window.heic2any);
      let r = await window.heic2any({ blob: f, toType: type, quality: q });
      if (Array.isArray(r)) r = r[0];
      return { blob: r };
    }
    W.on(async (files) => {
      const bad = [];
      for (const f of files) {
        if (!/\.(heic|heif)$/i.test(f.name) && !/heic|heif/i.test(f.type)) { bad.push(`“${f.name}” isn't a HEIC or HEIF photo.`); continue; }
        if (f.size > 50 * 1048576) { bad.push(`“${f.name}” is over 50 MB.`); continue; }
        items.push({ f });
      }
      if (items.length) { W.clear(); W.show(true); draw(); }
      return bad;
    }, async () => {
      if (!items.length) throw uerr("Add at least one HEIC photo.");
      const type = W.q("[name=fmt]").value, q = +W.q("[name=q]").value / 100, ext = type === "image/png" ? "png" : "jpg", zip = new window.JSZip(), used = {};
      let ok = 0, total = 0;
      items.forEach((it) => { it.out = it.thumb = null; it.msg = "Waiting…"; }); draw();
      for (let i = 0; i < items.length; i++) {
        const it = items[i]; W.prog(`Converting ${i + 1} of ${items.length}: ${it.f.name}`); W.pct((i / items.length) * 100); it.msg = "Converting…"; draw(); await wait(10);
        try {
          const r = await convertOne(it.f, type, q);
          let nm = baseName(it.f.name) + "." + ext; while (used[nm]) nm = nm.replace(/(\.\w+)$/, "-1$1"); used[nm] = 1;
          it.name = nm; it.out = W.url(r.blob); it.thumb = it.out; it.msg = `${ext.toUpperCase()} · ${fmtSize(r.blob.size)}`;
          zip.file(nm, r.blob); ok++; total += r.blob.size;
        } catch (e) { console.warn(e); it.msg = /load|net |timeout/.test((e && e.message) || "") ? "Converter couldn't load." : "Couldn't convert this photo. It may be damaged or use a newer HEIC variant."; }
        draw();
      }
      if (!ok) throw uerr(items.some((i) => /load/.test(i.msg)) ? ENGINE_ERR : "None of the photos could be converted.");
      W.prog("Making the ZIP…"); W.pct(98);
      const zb = await zip.generateAsync({ type: "blob", compression: "STORE" });
      W.file(zb, `heic-to-${ext}.zip`, `${pl(ok, "photo")} converted to ${ext.toUpperCase()} · ${fmtSize(total)}${ok < items.length ? ` · ${items.length - ok} failed` : ""}`);
      if (ok === 1) { const it = items.find((x) => x.out); W.dl.href = it.out; W.dl.download = it.name; W.dl.querySelector("span").textContent = "Download " + ext.toUpperCase(); }
      else W.dl.querySelector("span").textContent = "Download all (ZIP)";
    }, () => { items = []; list.innerHTML = ""; });
  }

  /* ======================================================================================
     Image to Pixel Art: downsample to a grid, map to a retro palette (optional Floyd–Steinberg
     or ordered dithering), add an outline, grid or CRT glow, then scale up with hard edges.
     ====================================================================================== */
  const hex = (h) => { h = h.replace("#", ""); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
  const PALS = {
    original: { name: "Original", pal: null },
    gameboy: { name: "Game Boy", pal: ["0f380f", "306230", "8bac0f", "9bbc0f"] },
    nes: { name: "NES / Famicom", pal: ["000000", "7c7c7c", "0000fc", "0000bc", "4428bc", "940084", "a80020", "a81000", "881400", "503000", "007800", "006800", "005800", "004058", "bcbcbc", "0078f8", "0058f8", "6844fc", "d800cc", "e40058", "f83800", "e45c10", "ac7c00", "00b800", "00a800", "00a844", "008888", "f8f8f8", "3cbcfc", "6888fc", "9878f8", "f878f8", "f85898", "f87858", "fca044", "f8b800", "b8f818", "58d854", "58f898", "00e8d8", "787878", "fcfcfc", "a4e4fc", "b8b8f8", "d8b8f8", "f8b8f8", "f8a4c0", "f0d0b0", "fce0a8", "f8d878", "d8f878", "b8f8b8", "b8f8d8", "00fcfc", "f8d8f8"] },
    c64: { name: "Commodore 64", pal: ["000000", "ffffff", "68372b", "70a4b2", "6f3d86", "588d43", "352879", "b8c76f", "6f4f25", "433900", "9a6759", "444444", "6c6c6c", "9ad284", "6c5eb5", "959595"] },
    pico8: { name: "PICO-8", pal: ["000000", "1d2b53", "7e2553", "008751", "ab5236", "5f574f", "c2c3c7", "fff1e8", "ff004d", "ffa300", "ffec27", "00e436", "29adff", "83769c", "ff77a8", "ffccaa"] },
    pastel: { name: "Pastel", pal: ["fff7f0", "ffd1dc", "ffb3ba", "ffdfba", "ffffba", "baffc9", "bae1ff", "c9c9ff", "e0bbe4", "d291bc", "957dad", "6b5b95", "4a4a68", "2e2e3a"] },
    cyberpunk: { name: "Cyberpunk", pal: ["01012b", "0d0221", "261447", "541388", "ff2a6d", "f706cf", "ff9f1c", "fdff6a", "05d9e8", "005678", "d1f7ff", "ffffff"] },
    grayscale: { name: "Grayscale", pal: ["000000", "242424", "494949", "6d6d6d", "929292", "b6b6b6", "dbdbdb", "ffffff"] },
  };
  Object.values(PALS).forEach((p) => { if (p.pal) p.rgb = p.pal.map(hex); });
  const dist = (r, g, b, c) => { const rm = (r + c[0]) / 2, dr = r - c[0], dg = g - c[1], db = b - c[2]; return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db; };
  function nearest(pal, cache, r, g, b) {
    const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    let v = cache.get(k);
    if (v === undefined) { let bd = Infinity; v = 0; for (let i = 0; i < pal.length; i++) { const d = dist(r, g, b, pal[i]); if (d < bd) { bd = d; v = i; } } cache.set(k, v); }
    return pal[v];
  }
  function medianCut(px, n, k) {
    const cols = []; for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 127) cols.push([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]);
    if (!cols.length) return [[0, 0, 0]];
    let boxes = [cols];
    while (boxes.length < k) {
      let bi = -1, br = -1, bc = 0;
      boxes.forEach((bx, i) => { if (bx.length < 2) return; for (let c = 0; c < 3; c++) { let lo = 255, hi = 0; for (const p of bx) { if (p[c] < lo) lo = p[c]; if (p[c] > hi) hi = p[c]; } if (hi - lo > br) { br = hi - lo; bi = i; bc = c; } } });
      if (bi < 0 || br <= 0) break;
      const bx = boxes[bi].sort((a, b) => a[bc] - b[bc]), mid = bx.length >> 1;
      boxes.splice(bi, 1, bx.slice(0, mid), bx.slice(mid));
    }
    return boxes.map((bx) => { const s = [0, 0, 0]; bx.forEach((p) => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return s.map((v) => Math.round(v / bx.length)); });
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const PRESETS = [
    { n: "8-bit hero", ps: 10, pal: "nes", dith: "none", outline: 1, crt: 0, grid: 0, con: 15, sat: 20 },
    { n: "Game Boy", ps: 8, pal: "gameboy", dith: "fs", outline: 0, crt: 0, grid: 0, con: 10, sat: 0 },
    { n: "Arcade CRT", ps: 6, pal: "pico8", dith: "bayer", outline: 0, crt: 1, grid: 0, con: 20, sat: 30 },
    { n: "Neon city", ps: 7, pal: "cyberpunk", dith: "fs", outline: 0, crt: 1, grid: 0, con: 25, sat: 40 },
    { n: "Soft sticker", ps: 12, pal: "pastel", dith: "none", outline: 1, crt: 0, grid: 0, con: 0, sat: 10 },
    { n: "Retro PC", ps: 6, pal: "c64", dith: "bayer", outline: 0, crt: 0, grid: 0, con: 10, sat: 10 },
  ];
  function toolPixel(m) {
    m.innerHTML = `<div class="x-ws">
      <label class="x-drop" tabindex="0"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp,.gif" class="x-sr" tabindex="-1" aria-label="Choose an image">
        <span class="x-ic">${ic("grid", 28)}</span><strong>Drop a photo here or <u>tap to choose</u></strong>
        <span class="x-note">JPG, PNG, WEBP or GIF · <b>max 25 MB</b> · you can also paste an image</span><span class="x-note">Processed on your device — nothing is uploaded.</span></label>
      <p class="x-err" role="alert" hidden></p>
      <div class="x-edit x-pvfirst" hidden>
        <p class="x-src">Original: <b class="x-fname"></b><span class="x-orig"></span></p>
        <div class="x-grid"><div class="x-ctrls">
          <p class="x-lbl">Quick looks</p><div class="x-chips">${PRESETS.map((p, i) => `<button type="button" class="x-chip" data-pre="${i}">${esc(p.n)}</button>`).join("")}<button type="button" class="x-chip" data-pre="rand">🎲 Surprise me</button></div>
          <label><span>Pixel size: <b data-out="ps">8</b> <small class="x-gsz"></small></span><input type="range" name="ps" min="2" max="48" value="8"></label>
          <p class="x-lbl">Palette</p><div class="x-pal">${Object.entries(PALS).map(([k, p]) => `<button type="button" class="x-chip${k === "original" ? " is-on" : ""}" data-pal="${k}">${esc(p.name)}<span class="x-swatches">${(p.pal || ["e74c3c", "f39c12", "f1c40f", "2ecc71", "3498db", "9b59b6"]).slice(0, 12).map((c) => `<i style="background:#${c}"></i>`).join("")}</span></button>`).join("")}</div>
          <label class="x-colrow">Colours (Original palette)<select name="cols"><option value="0">All colours</option><option value="32">32 colours</option><option value="16" selected>16 colours</option><option value="8">8 colours</option><option value="4">4 colours</option></select></label>
          <label>Dithering<select name="dith"><option value="none">None · flat colours</option><option value="fs">Floyd–Steinberg · smooth</option><option value="bayer">Ordered · retro pattern</option></select></label>
          <div class="x-row"><label><span>Contrast: <b data-out="con">0</b></span><input type="range" name="con" min="-50" max="60" value="0"></label><label><span>Colour pop: <b data-out="sat">0</b></span><input type="range" name="sat" min="-100" max="80" value="0"></label></div>
          <label class="x-check"><input type="checkbox" name="outline"> Dark outline</label>
          <label class="x-check"><input type="checkbox" name="grid"> Grid lines</label>
          <label class="x-check"><input type="checkbox" name="crt"> CRT scanlines &amp; glow</label>
          <label>Download size<select name="scale"><option value="orig" selected>About the original size</option><option value="1">1× · one pixel per block</option><option value="4">4×</option><option value="8">8×</option><option value="16">16×</option></select></label>
        </div>
        <div><div class="x-prev"><button type="button" class="x-btn x-cmp">Show original</button><canvas class="x-px" aria-label="Pixel art preview"></canvas></div>
          <p class="x-info" aria-live="polite"></p>
          <div class="x-actions"><a class="x-btn x-primary x-dl is-busy" download>${ic("download", 20)} Download PNG</a><button type="button" class="x-btn x-reset">Reset</button></div>
          <p class="x-hint">Tip: smaller pixel sizes keep more detail; Game Boy and PICO-8 with dithering give the most retro look.</p></div></div></div></div>`;
    const q = (s) => m.querySelector(s), input = q("input[type=file]"), drop = q(".x-drop"), err = q(".x-err"), edit = q(".x-edit"), cv = q("canvas.x-px"), info = q(".x-info"), dl = q(".x-dl"), cmp = q(".x-cmp");
    const ctrls = q(".x-ctrls"), val = (n) => ctrls.querySelector(`[name="${n}"]`);
    let S = null, pal = "original", timer = null, url = "", orig = false;
    const fail = (t) => { err.textContent = t; err.hidden = false; };
    async function load(f) {
      err.hidden = true;
      if (!f) return;
      if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp|gif)$/i.test(f.name)) return fail(/\.hei[cf]$/i.test(f.name) ? "That's an iPhone HEIC photo. Convert it with HEIC to JPG first." : `“${f.name}” isn't a supported image.`);
      if (f.size > 25 * 1048576) return fail(`“${f.name}” is ${fmtSize(f.size)}. The limit is 25 MB.`);
      const u = URL.createObjectURL(f);
      try {
        const im = await loadImage(u);
        const sc = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * sc)), h = Math.max(1, Math.round(im.naturalHeight * sc));
        const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, w, h);
        S = { im, w, h, c, ow: im.naturalWidth, oh: im.naturalHeight, name: baseName(f.name || "image") };
        q(".x-fname").textContent = f.name || "Pasted image"; q(".x-orig").textContent = ` · ${S.ow} × ${S.oh} px · ${fmtSize(f.size)}`;
        drop.hidden = true; edit.hidden = false; orig = false; cmp.textContent = "Show original";
        render();
      } catch (e) { fail((e && e.message) || "This image couldn't be opened."); }
      finally { setTimeout(() => URL.revokeObjectURL(u), 2000); }
    }
    function adjust(d, con, sat) {
      const cf = (259 * (con * 2.55 + 255)) / (255 * (259 - con * 2.55)), sf = 1 + sat / 100;
      for (let i = 0; i < d.length; i += 4) {
        let r = d[i], g = d[i + 1], b = d[i + 2];
        if (con) { r = cf * (r - 128) + 128; g = cf * (g - 128) + 128; b = cf * (b - 128) + 128; }
        if (sat) { const l = 0.299 * r + 0.587 * g + 0.114 * b; r = l + (r - l) * sf; g = l + (g - l) * sf; b = l + (b - l) * sf; }
        d[i] = r < 0 ? 0 : r > 255 ? 255 : r; d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      }
    }
    function pixelate() {
      const ps = +val("ps").value, gw = Math.max(1, Math.round(S.w / ps)), gh = Math.max(1, Math.round(S.h / ps));
      const g = document.createElement("canvas"); g.width = gw; g.height = gh; const gx = g.getContext("2d", { willReadFrequently: true });
      gx.imageSmoothingEnabled = true; gx.imageSmoothingQuality = "high"; gx.drawImage(S.c, 0, 0, gw, gh);
      const id = gx.getImageData(0, 0, gw, gh), d = id.data, n = gw * gh;
      adjust(d, +val("con").value, +val("sat").value);
      for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 127 ? 255 : 0;
      let P = PALS[pal].rgb;
      if (!P && +val("cols").value) P = medianCut(d, n, +val("cols").value);
      const dith = val("dith").value;
      if (P) {
        const cache = new Map();
        if (dith === "fs") {
          const e = new Float32Array(n * 3);
          for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
            const i = y * gw + x, k = i * 4; if (!d[k + 3]) continue;
            const r = Math.max(0, Math.min(255, d[k] + e[i * 3])), gg = Math.max(0, Math.min(255, d[k + 1] + e[i * 3 + 1])), b = Math.max(0, Math.min(255, d[k + 2] + e[i * 3 + 2]));
            const c = nearest(P, cache, r | 0, gg | 0, b | 0); d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2];
            const er = [r - c[0], gg - c[1], b - c[2]];
            const sp = (dx, dy, f) => { const xx = x + dx, yy = y + dy; if (xx < 0 || xx >= gw || yy >= gh) return; const j = (yy * gw + xx) * 3; e[j] += er[0] * f; e[j + 1] += er[1] * f; e[j + 2] += er[2] * f; };
            sp(1, 0, 7 / 16); sp(-1, 1, 3 / 16); sp(0, 1, 5 / 16); sp(1, 1, 1 / 16);
          }
        } else {
          const amp = dith === "bayer" ? Math.max(24, 160 / Math.sqrt(P.length)) : 0;
          for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
            const k = (y * gw + x) * 4; if (!d[k + 3]) continue;
            const o = amp ? (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * amp : 0;
            const c = nearest(P, cache, Math.max(0, Math.min(255, d[k] + o)) | 0, Math.max(0, Math.min(255, d[k + 1] + o)) | 0, Math.max(0, Math.min(255, d[k + 2] + o)) | 0);
            d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2];
          }
        }
      }
      if (val("outline").checked) {
        const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = d[i * 4 + 3] ? 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2] : 400;
        const dark = P ? P.reduce((a, c) => (c[0] + c[1] + c[2] < a[0] + a[1] + a[2] ? c : a), P[0]) : [20, 16, 28], mark = new Uint8Array(n);
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
          const i = y * gw + x; if (!d[i * 4 + 3]) { /* transparent: outline the opaque neighbour */ continue; }
          const nb = [x > 0 ? i - 1 : -1, x < gw - 1 ? i + 1 : -1, y > 0 ? i - gw : -1, y < gh - 1 ? i + gw : -1];
          for (const j of nb) { if (j < 0) continue; if ((!d[j * 4 + 3]) || (L[j] - L[i] > 105)) { mark[i] = 1; break; } }
        }
        for (let i = 0; i < n; i++) if (mark[i]) { d[i * 4] = dark[0]; d[i * 4 + 1] = dark[1]; d[i * 4 + 2] = dark[2]; }
      }
      gx.putImageData(id, 0, 0);
      return { g, gw, gh, P };
    }
    function finish(r, sc) {
      const o = document.createElement("canvas"); o.width = r.gw * sc; o.height = r.gh * sc;
      const x = o.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(r.g, 0, 0, o.width, o.height);
      if (val("grid").checked && sc >= 4) { x.fillStyle = "rgba(0,0,0,.22)"; for (let i = 0; i <= r.gw; i++) x.fillRect(i * sc, 0, 1, o.height); for (let j = 0; j <= r.gh; j++) x.fillRect(0, j * sc, o.width, 1); }
      if (val("crt").checked && sc >= 2) {
        x.save(); x.globalCompositeOperation = "lighter"; x.globalAlpha = 0.2; x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "low"; x.drawImage(r.g, -sc / 2, -sc / 2, o.width + sc, o.height + sc); x.restore();
        x.fillStyle = "rgba(0,0,0,.28)"; const line = Math.max(1, Math.round(sc / 3)), step = Math.max(2, Math.round(sc / 1.5)); for (let y = step - line; y < o.height; y += step) x.fillRect(0, y, o.width, line);
        const vg = x.createRadialGradient(o.width / 2, o.height / 2, Math.min(o.width, o.height) * 0.35, o.width / 2, o.height / 2, Math.max(o.width, o.height) * 0.75);
        vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.45)"); x.globalCompositeOperation = "source-atop"; x.fillStyle = vg; x.fillRect(0, 0, o.width, o.height);
      }
      return o;
    }
    function render() {
      if (!S) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        try {
          const r = pixelate(), sv = val("scale").value;
          const sc = sv === "orig" ? Math.max(1, Math.round(S.ow / r.gw)) : +sv;
          const pv = Math.max(1, Math.min(sc, Math.floor(1600 / Math.max(r.gw, r.gh))) || 1);
          const view = finish(r, Math.max(pv, val("crt").checked || val("grid").checked ? 4 : 1));
          if (!orig) { cv.width = view.width; cv.height = view.height; cv.getContext("2d").drawImage(view, 0, 0); }
          q(".x-gsz").textContent = `· ${r.gw} × ${r.gh} blocks`;
          const out = finish(r, Math.min(sc, Math.max(1, Math.floor(8000 / Math.max(r.gw, r.gh)))));
          out.toBlob((b) => {
            if (!b) return fail("Your browser couldn't make the PNG. Try a smaller download size.");
            if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
            dl.href = url; dl.download = `${S.name}-pixel-art.png`; dl.classList.remove("is-busy");
            info.textContent = `Pixel art: ${r.gw} × ${r.gh} blocks · ${out.width} × ${out.height} px PNG · ${fmtSize(b.size)}${r.P ? ` · ${r.P.length} colours` : ""}`;
          }, "image/png");
        } catch (e) { console.warn(e); fail("Something went wrong drawing the pixel art. Try a bigger pixel size."); }
      }, 40);
    }
    function setPal(k) { pal = k; ctrls.querySelectorAll("[data-pal]").forEach((b) => b.classList.toggle("is-on", b.dataset.pal === k)); q(".x-colrow").hidden = k !== "original"; }
    function apply(p) {
      val("ps").value = p.ps; val("dith").value = p.dith; val("outline").checked = !!p.outline; val("crt").checked = !!p.crt; val("grid").checked = !!p.grid; val("con").value = p.con; val("sat").value = p.sat; setPal(p.pal);
      ["ps", "con", "sat"].forEach((n) => (ctrls.querySelector(`[data-out="${n}"]`).textContent = val(n).value));
    }
    ctrls.addEventListener("input", (e) => { const o = ctrls.querySelector(`[data-out="${e.target.name}"]`); if (o) o.textContent = e.target.value; ctrls.querySelectorAll("[data-pre].is-on").forEach((b) => b.classList.remove("is-on")); render(); });
    ctrls.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pal],[data-pre]"); if (!b) return;
      if (b.dataset.pal) { setPal(b.dataset.pal); ctrls.querySelectorAll("[data-pre].is-on").forEach((x) => x.classList.remove("is-on")); }
      else {
        const keys = Object.keys(PALS), rnd = (a) => a[Math.floor(Math.random() * a.length)];
        const p = b.dataset.pre === "rand" ? { ps: 4 + Math.floor(Math.random() * 14), pal: rnd(keys.slice(1)), dith: rnd(["none", "fs", "bayer"]), outline: Math.random() < 0.4, crt: Math.random() < 0.35, grid: 0, con: Math.round(Math.random() * 30), sat: Math.round(Math.random() * 40) } : PRESETS[+b.dataset.pre];
        apply(p); ctrls.querySelectorAll("[data-pre]").forEach((x) => x.classList.toggle("is-on", x === b && b.dataset.pre !== "rand"));
      }
      render();
    });
    cmp.addEventListener("click", () => {
      orig = !orig; cmp.textContent = orig ? "Show pixel art" : "Show original"; cv.classList.toggle("x-px", !orig);
      if (orig) { cv.width = S.w; cv.height = S.h; cv.getContext("2d").drawImage(S.c, 0, 0); } else render();
    });
    input.addEventListener("change", () => load(input.files[0]));
    drop.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
    [["dragenter", 1], ["dragover", 1], ["dragleave", 0], ["drop", 0]].forEach(([ev, on]) => m.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.toggle("is-over", !!on); }));
    m.addEventListener("drop", (e) => load(e.dataTransfer.files[0]));
    document.addEventListener("paste", (e) => { const it = [...((e.clipboardData && e.clipboardData.items) || [])].find((i) => /^image\//.test(i.type)); if (it && m.isConnected) load(it.getAsFile()); });
    dl.addEventListener("click", (e) => { if (!dl.getAttribute("href")) e.preventDefault(); });
    q(".x-reset").addEventListener("click", () => { S = null; input.value = ""; if (url) URL.revokeObjectURL(url); url = ""; dl.removeAttribute("href"); dl.classList.add("is-busy"); info.textContent = ""; err.hidden = true; edit.hidden = true; drop.hidden = false; drop.focus(); });
    setPal("original");
  }

  /* ===== Registry ===== */
  const defs = {
    "pdf-to-word": { render: toolPdfToWord }, "word-to-pdf": { render: toolWordToPdf },
    "background-remover": { render: toolBgRemove }, "heic-to-jpg": { render: toolHeic }, "image-to-pixel-art": { render: toolPixel },
  };
  Object.entries(defs).forEach(([id, d]) => { if (byId[id]) Object.assign(byId[id], d, { status: "live" }); });
  T.route();
})();
