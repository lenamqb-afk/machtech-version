// MachTech Chấn – giao diện web (luồng Thư viện → Biên dạng → Mô hình 3D → Chạy, theo kiểu bộ điều khiển máy chấn đồ hoạ)
(function () {
  "use strict";
  const B = window.Brake, $ = id => document.getElementById(id);
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const F = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString();
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));

  // ------------------------------------------------------------ dữ liệu
  const STORE = "machtech-chan-v1";
  let M = B.defaultMachine();
  let lib = [];
  let cur = null;          // chương trình đang mở
  let screen = "lib", tab = "seq";
  let sel = 0;             // bước đang chọn
  let calc = null;         // {L, pl, checks, plan}

  function newProg(part, name) {
    part.punchAuto = part.punchAuto ?? true; part.dieAuto = part.dieAuto ?? true;
    return { id: "P" + Date.now().toString(36) + Math.floor(Math.random() * 1e4), name: name || part.name, part, steps: null, count: 0, corr: {} };
  }
  function seed() {
    const t = B.TEMPLATES;
    return [["P1", t.L()], ["P2", t.U()], ["P3", t.Z()], ["P4", t.C()], ["P5", t.Hat()], ["P6", t.Arc()]].map(([n, p]) => { const g = newProg(p, n + " " + p.name); return g; });
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE) || "null"); if (s && Array.isArray(s.lib) && s.lib.length) { lib = s.lib; if (s.M) M = Object.assign(B.defaultMachine(), s.M, { materials: B.MATERIALS, punches: B.PUNCHES, dies: B.DIES }); return; } } catch (e) { }
    lib = seed();
  }
  function save() {
    const m = Object.assign({}, M); delete m.materials; delete m.punches; delete m.dies;
    try { localStorage.setItem(STORE, JSON.stringify({ lib, M: m })); } catch (e) { }
    try { if (window.chrome && window.chrome.webview) window.chrome.webview.postMessage({ type: "machine", machine: m }); } catch (e) { }
  }

  // ------------------------------------------------------------ tính
  function pickTools(p) {
    if (p.dieAuto) {
      const want = B.recommendedV(p.thickness);
      let best = M.dies[0]; for (const d of M.dies) if (Math.abs(d.v - want) < Math.abs(best.v - want)) best = d;
      p.die = best.name;
    }
    if (p.punchAuto) {
      let first = null;
      for (const pu of M.punches) {
        if (pu.tipAngle > Math.min(...p.bends.map(b => b.angle), 180) + 0.5) continue;
        const q = Object.assign({}, p, { punch: pu.name }), L = B.layout(q, M), plan = B.planner(L, M).autoSequence();
        if (!first) first = pu.name;
        if (plan.complete) { p.punch = pu.name; return; }
      }
      p.punch = first || M.punches[0].name;
    }
  }
  function recalc(replan) {
    if (!cur) { calc = null; return; }
    const p = cur.part;
    pickTools(p);
    const L = B.layout(p, M), pl = B.planner(L, M), n = L.part.bends.length;
    let steps = cur.steps;
    const valid = steps && steps.length === n && new Set(steps.map(s => s.bend)).size === n && steps.every(s => s.bend >= 0 && s.bend < n);
    let plan = null;
    if (replan || !valid) { plan = pl.autoSequence(); steps = cur.steps = plan.steps.map(s => ({ bend: s.bend, backIsAfter: s.backIsAfter, xAdjust: 0, yAdjust: 0, rAdjust: 0 })); }
    const checks = pl.checkAll(steps);
    calc = { L, pl, checks, plan, note: plan ? plan.note : (checks.every(c => c.ok) ? "Thứ tự này không va chạm" : "Thứ tự này có bước bị lỗi") };
    sel = Math.min(sel, Math.max(0, checks.length - 1));
    save();
  }
  function stepY(i) { const c = calc.checks[i]; const corr = (cur.corr && cur.corr[i]) || 0; if (!corr) return c.y; const L = calc.L, d = B.deviation(L.part.bends[c.step.bend]); return B.tipY(L.die, L.punch.tipRadius, L.T, Math.min(170, d + L.material.springback * d / 90 + corr)) + (c.step.yAdjust || 0); }

  // ------------------------------------------------------------ khung giao diện
  const CRUMB = { cab: "Tủ điện • tách tấm, trải phẳng, xuất DXF cắt CNC", lib: "Thư viện", profile: "Tạo / sửa • Biên dạng", model: "Sửa • Mô hình 3D", run: "Chạy chương trình", settings: "Cài đặt máy", manual: "Nhập tay" };
  function go(s) {
    if (s !== "lib" && s !== "settings" && s !== "cab" && !cur) s = "lib";
    if (screen === "run" && s !== "run") stopRun();
    if (screen === "model" && s !== "model") stopSim();
    if (s !== "profile") { sketch = null; pick = null; }
    screen = s;
    document.querySelectorAll(".scr").forEach(e => e.hidden = e.id !== "scr-" + s);
    document.querySelectorAll("#nav button").forEach(b => { b.classList.toggle("on", b.dataset.go === s); b.disabled = !cur && ["profile", "model", "run", "manual"].includes(b.dataset.go); });
    closePop(); closeModal();
    render();
  }
  function header() {
    $("crumb").innerHTML = esc(CRUMB[screen]) + (cur && screen !== "lib" && screen !== "settings" && screen !== "cab" ? ` <span>• ${esc(cur.name)}${lib.includes(cur) ? "" : " (chưa lưu vào thư viện)"}</span>` : "");
    if (screen === "cab") { $("status").textContent = cab ? `${cab.W} × ${cab.H} × ${cab.D} mm · ${cab.T} mm ${cab.material}` : ""; return; }
    if (cur && calc) {
      const p = cur.part, L = calc.L, fin = B.finished(L);
      const xs = fin.outline.map(v => v.x), ys = fin.outline.map(v => v.y);
      $("status").textContent = `${L.material.name}, ${F(p.thickness, 2)} mm · phôi ${F(p.width, 1)} × ${F(L.flatLength, 2)} · chi tiết ${F(Math.max(...xs) - Math.min(...xs), 1)} × ${F(Math.max(...ys) - Math.min(...ys), 1)}`;
    } else $("status").textContent = `${lib.length} chương trình`;
  }
  function actions(list) {
    $("acts").innerHTML = list.map((a, i) => a === "|" ? '<span class="sep"></span>' : `<button data-i="${i}" ${a.dis ? "disabled" : ""} title="${esc(a.tip || a.t)}" class="${a.on ? "on" : ""}"><span class="ic">${a.ic}</span>${esc(a.t)}</button>`).join("");
    $("acts").querySelectorAll("button").forEach(b => b.onclick = () => list[+b.dataset.i].fn());
  }
  function render() {
    header();
    if (screen === "lib") renderLib();
    else if (screen === "profile") renderProfile();
    else if (screen === "model") renderModel();
    else if (screen === "run") renderRun();
    else if (screen === "manual") renderManual();
    else if (screen === "cab") renderCab();
    else renderSettings();
  }

  // ------------------------------------------------------------ hình mặt cắt 2D (SVG)
  function bbox(pts) { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const v of pts) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return { x0, x1, y0, y1 }; }
  const pathOf = (pts, tf) => pts.map((v, i) => (i ? "L" : "M") + tf(v).map(n => n.toFixed(1)).join(" ")).join("") + "Z";
  function thumb(prog) {
    try {
      const va = prog.part.viewAngle || 0, ca = Math.cos(va), sa = Math.sin(va), rot = v => ({ x: v.x * ca - v.y * sa, y: v.x * sa + v.y * ca });
      const L = B.layout(prog.part, M), f = B.finished(L), o = f.outline.map(rot), b = bbox(o), w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0);
      const s = Math.min(130 / w, 70 / h), tf = v => [10 + (v.x - b.x0) * s + (130 - w * s) / 2, 10 + (b.y1 - v.y) * s + (70 - h * s) / 2];
      return `<svg viewBox="0 0 150 90"><path d="${pathOf(o, tf)}" fill="var(--sheet)" stroke="var(--fg)" stroke-width=".6"/></svg>`;
    } catch (e) { return `<svg viewBox="0 0 150 90"></svg>`; }
  }

  // ------------------------------------------------------------ 1. thư viện
  function renderLib() {
    $("lib").innerHTML = `<button class="card new" id="cNew"><span style="font-size:28px">＋</span>Tạo chương trình mới</button>` +
      lib.map((g, i) => { const nb = g.part.bends.length; return `<button class="card ${cur && cur.id === g.id ? "on" : ""}" data-i="${i}">${thumb(g)}<b>${esc(g.name)}</b><span class="muted small">${F(g.part.thickness, 1)} mm · ${nb} đường chấn${g.part.bends.some(b => b.arcRadius > 0) ? " · cung" : ""}</span></button>`; }).join("");
    $("lib").querySelectorAll(".card[data-i]").forEach(c => { c.onclick = () => { cur = lib[+c.dataset.i]; sel = 0; recalc(false); renderLib(); header(); actionsLib(); }; c.ondblclick = () => go("model"); });
    $("cNew").onclick = () => openNew();
    actionsLib();
  }
  function actionsLib() {
    actions([
      { ic: "＋", t: "Tạo mới", fn: openNew },
      { ic: "✎", t: "Sửa", dis: !cur, fn: () => go("profile") },
      { ic: "▶", t: "Chạy", dis: !cur, fn: () => go("run") },
      { ic: "⧉", t: "Nhân bản", dis: !cur, fn: () => { const g = clone(cur); g.id = newProg(B.TEMPLATES.L()).id; g.name = cur.name + " (bản sao)"; lib.push(g); cur = g; recalc(false); renderLib(); } },
      "|",
      { ic: "🗑", t: "Xoá", dis: !cur, fn: () => askDelete() },
    ]);
  }
  function askDelete() {
    modal(`<h2>Xoá chương trình “${esc(cur.name)}”?</h2><p class="muted">Không lấy lại được.</p><div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Không</button><button class="btn pri" id="mYes">Xoá</button></div>`);
    $("mNo").onclick = closeModal;
    $("mYes").onclick = () => { lib = lib.filter(g => g !== cur); cur = null; calc = null; save(); closeModal(); renderLib(); header(); };
  }
  function openNew() {
    const T = [["L", "Chữ L"], ["U", "Chữ U"], ["Z", "Chữ Z"], ["C", "Chữ C có mép"], ["Hat", "Mũ (omega)"], ["Arc", "Cung R100"]];
    modal(`<h2>Tạo chương trình mới</h2>
      <div class="form"><span>Tên</span><input id="nName" value="P${lib.length + 1}"></div>
      <div class="muted small">Chọn hình bắt đầu, rồi sửa kích thước trên hình vẽ.</div>
      <div class="lib" style="padding:0;grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">${T.map(([k, n]) => `<button class="card" data-k="${k}">${thumb({ part: B.TEMPLATES[k]() })}<b>${n}</b></button>`).join("")}</div>
      <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Huỷ</button></div>`);
    $("mNo").onclick = closeModal;
    $("modal").querySelectorAll(".card[data-k]").forEach(c => c.onclick = () => {
      const p = B.TEMPLATES[c.dataset.k](); const g = newProg(p, ($("nName").value || "P").trim() + " " + p.name);
      lib.push(g); cur = g; sel = 0; recalc(true); closeModal(); go("profile");
    });
  }

  // ------------------------------------------------------------ 2. biên dạng
  let popEl = null, activeDim = null;
  function renderProfile() {
    if (sketch) {
      actions([
        { ic: "↶", t: "Bỏ điểm cuối", tip: "Xoá điểm vừa bấm (phím Backspace)", dis: !sketch.pts.length, fn: () => { sketch.pts.pop(); drawProfile(); renderProfile(); } },
        { ic: "✕", t: "Huỷ vẽ", tip: "Thoát, giữ hình cũ (phím Esc)", fn: () => { sketch = null; drawProfile(); renderProfile(); } },
        "|",
        { ic: "✓", t: "Xong vẽ", tip: "Đổi đường vừa vẽ thành chi tiết (bấm đúp chuột hoặc phím Enter)", dis: sketch.pts.length < 2, fn: finishSketch },
      ]);
      drawProfile(); return;
    }
    if (pick) {
      const nb = cur.part.bends.length;
      actions([
        { ic: "↶", t: "Bỏ chọn cuối", dis: !pick.order.length, fn: () => { pick.order.pop(); renderProfile(); } },
        { ic: "✕", t: "Huỷ chọn", fn: () => { pick = null; renderProfile(); } },
        "|",
        { ic: "✓", t: `Xong (${pick.order.length}/${nb})`, tip: "Dùng thứ tự vừa chọn, tự chọn đầu tì cữ / lật mặt cho từng bước, mở mô hình 3D", dis: pick.order.length !== nb, fn: finishPick },
      ]);
      drawProfile(); return;
    }
    actions([
      { ic: "☝", t: "Chọn thứ tự trên hình", tip: "Bấm lần lượt vào các đường chấn trên hình theo thứ tự muốn chấn", dis: !cur.part.bends.length, fn: () => { closePop(); pick = { order: [] }; renderProfile(); } },
      { ic: "✎", t: "Vẽ bằng chuột", tip: "Bấm từng điểm trên lưới để vẽ đường gấp của tôn. Góc bắt 5°, dài bắt 1 mm (giữ Shift để vẽ tự do)", fn: () => { closePop(); sketch = { pts: [], hover: null }; renderProfile(); } },
      { ic: "💾", t: "Lưu vào thư viện", tip: "Đặt tên và lưu chi tiết vào Thư viện", fn: saveToLib },
      { ic: "⚙", t: "Cài đặt chi tiết", fn: openPartSettings },
      { ic: "↶", t: "Mẫu gốc", tip: "Bỏ thay đổi, trở về hình chữ L", fn: () => { cur.part = Object.assign(B.TEMPLATES.L(), { thickness: cur.part.thickness, width: cur.part.width, material: cur.part.material }); cur.steps = null; recalc(true); renderProfile(); header(); } },
      "|",
      { ic: "⇅", t: "Thứ tự chấn & va chạm", tip: "Tính thứ tự chấn, xem va chạm từng bước trên mô hình 3D", fn: () => { recalc(true); tab = "seq"; const bad = calc.checks.findIndex(c => !c.ok); sel = bad >= 0 ? bad : 0; go("model"); } },
      { ic: "▶", t: "Chạy máy", tip: "Nạp chương trình sang màn Chạy máy", fn: () => { recalc(false); sendToMachine(); } },
    ]);
    drawProfile();
  }
  // ---- tìm dao / cối khác chấn được không va chạm (chạy từng cặp, không treo màn hình)
  function findTools() {
    const P = cur.part, minA = Math.min(...P.bends.map(b => b.angle), 180), want = B.recommendedV(P.thickness);
    const dies = M.dies.slice().sort((a, b) => (a.name === P.die ? -1 : b.name === P.die ? 1 : Math.abs(a.v - want) - Math.abs(b.v - want)));
    const punches = M.punches.filter(pu => pu.tipAngle <= minA + 0.5).sort((a, b) => (a.name === P.punch ? -1 : b.name === P.punch ? 1 : 0));
    const pairs = []; for (const d of dies) for (const pu of punches) pairs.push([pu, d]);
    const found = []; let k = 0, stop = false;
    modal(`<h2>Tìm dao / cối chấn được</h2><div class="muted small" id="ftInfo">Đang thử…</div><div id="ftList"></div>
      <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Đóng</button></div>`);
    $("mNo").onclick = () => { stop = true; closeModal(); };
    const show = () => {
      $("ftList").innerHTML = found.map((f, i) => `<div class="step" data-i="${i}" style="cursor:pointer"><span class="n">${i + 1}</span><span><b>${esc(f.pu.name)}</b> + <b>${esc(f.d.name)}</b><br><span class="small ok">✓ ${esc(f.note)}</span></span></div>`).join("");
      $("ftList").querySelectorAll(".step").forEach(el => el.onclick = () => {
        const f = found[+el.dataset.i]; stop = true;
        Object.assign(P, { punch: f.pu.name, die: f.d.name, punchAuto: false, dieAuto: false }); cur.steps = null; recalc(true); closeModal(); sel = 0; renderModel(); header();
      });
    };
    const tick = () => {
      if (stop || !$("ftInfo")) return;
      const t0 = performance.now();
      while (k < pairs.length && performance.now() - t0 < 60) {
        const [pu, d] = pairs[k++];
        const L = B.layout(Object.assign({}, P, { punch: pu.name, die: d.name }), M), r = B.planner(L, M).autoSequence();
        if (r.complete) { found.push({ pu, d, note: r.note }); show(); }
      }
      $("ftInfo").textContent = k < pairs.length && found.length < 6 ? `Đang thử ${k}/${pairs.length} cặp dao – cối… (bấm một dòng để dùng)` : found.length ? `Tìm được ${found.length} cặp. Bấm một dòng để dùng.` : "Không có cặp dao – cối nào trong thư viện chấn được hết không va chạm. Thử sửa kích thước chi tiết.";
      if (k < pairs.length && found.length < 6) setTimeout(tick, 0);
    };
    setTimeout(tick, 30);
  }

  // ---- chọn thứ tự chấn trên hình: bấm lần lượt các đường chấn
  let pick = null;
  function finishPick() {
    const L = calc.L, pl = calc.pl, n = L.part.bends.length, done = new Array(n).fill(false), steps = [];
    let prev = null;
    // cung nhiều nhát: giữ thứ tự nhát như bản tính tự động (từ trong ra)
    const autoOrder = (calc.plan ? calc.plan.steps : calc.checks.map(c => c.step)).map(st => st.bend);
    for (const src of pick.order) {
      const hits = L.part.bends.map((b, k) => (b.source === src ? k : -1)).filter(k => k >= 0);
      hits.sort((a, b) => autoOrder.indexOf(a) - autoOrder.indexOf(b));
      for (const b of hits) {
        const opts = [true, false].map(back => {
          const c = pl.check(done, { bend: b, backIsAfter: back });
          const pos = L.bendLines[b], backLen = back ? L.flatLength - pos : pos;
          let score = c.ok ? 0 : 1000 + 10 * (c.problems.length + c.collisions.length);
          if (backLen > L.flatLength - backLen + 0.5) score += 3;               // phần lớn về phía người đứng
          if (prev) score += prev.flipped !== c.flipped ? 4 : prev.step.backIsAfter !== back ? 2 : 0;
          return { c, score, back };
        }).sort((a, b) => a.score - b.score);
        const best = opts[0]; steps.push({ bend: b, backIsAfter: best.back, xAdjust: 0, yAdjust: 0, rAdjust: 0 }); done[b] = true; prev = best.c;
      }
    }
    pick = null; cur.steps = steps; recalc(false);
    const bad = calc.checks.map((c, i) => (c.ok ? -1 : i)).filter(i => i >= 0);
    calc.note = bad.length ? `Thứ tự anh chọn có va chạm ở bước ${bad.map(i => i + 1).join(", ")}` : "Thứ tự anh chọn không va chạm";
    tab = "seq"; sel = bad.length ? bad[0] : 0; go("model");
  }

  // ---- vẽ bằng chuột: bấm từng điểm, đúp chuột / Enter để xong
  let sketch = null;
  function sketchView() {
    const box = $("draw").getBoundingClientRect(), W = Math.max(300, box.width), H = Math.max(240, box.height);
    const s = Math.max(0.6, Math.min(4, (W - 60) / 400));   // khoảng 400 mm vừa màn
    return { W, H, s, ox: W / 2, oy: H / 2 };
  }
  function snapPt(raw, free) {
    const pts = sketch.pts; if (!pts.length || free) return { x: Math.round(raw.x), y: Math.round(raw.y) };
    const a = pts[pts.length - 1], dx = raw.x - a.x, dy = raw.y - a.y, len = Math.max(1, Math.round(Math.hypot(dx, dy)));
    const ang = Math.round(Math.atan2(dy, dx) * 180 / Math.PI / 5) * 5 * Math.PI / 180;
    return { x: a.x + len * Math.cos(ang), y: a.y + len * Math.sin(ang) };
  }
  function drawSketch() {
    const svg = $("drawSvg"), v = sketchView(), { W, H, s, ox, oy } = v, tf = p => [ox + p.x * s, oy - p.y * s];
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    let out = "";
    const step = s * 10 >= 8 ? 10 : 50;
    for (let x = Math.floor(-ox / s / step) * step; ox + x * s <= W; x += step) out += `<line x1="${ox + x * s}" y1="0" x2="${ox + x * s}" y2="${H}" stroke="var(--line)" stroke-width="${x % 50 === 0 ? 1 : 0.4}" opacity="${x % 50 === 0 ? 0.8 : 0.45}"/>`;
    for (let y = Math.floor(-oy / s / step) * step; oy + y * s <= H; y += step) out += `<line x1="0" y1="${oy + y * s}" x2="${W}" y2="${oy + y * s}" stroke="var(--line)" stroke-width="${y % 50 === 0 ? 1 : 0.4}" opacity="${y % 50 === 0 ? 0.8 : 0.45}"/>`;
    const pts = sketch.pts.slice(); if (sketch.hover && pts.length) pts.push(sketch.hover);
    if (pts.length > 1) out += `<polyline points="${pts.map(p => tf(p).join(",")).join(" ")}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round"/>`;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], m = tf({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), len = Math.hypot(b.x - a.x, b.y - a.y);
      out += `<text x="${m[0] + 8}" y="${m[1] - 8}" font-size="13" fill="var(--fg)" font-weight="600">${F(len, 0)}</text>`;
      if (i >= 2) {
        const p0 = pts[i - 2], t1 = Math.atan2(a.y - p0.y, a.x - p0.x), t2 = Math.atan2(b.y - a.y, b.x - a.x);
        let d = (t2 - t1) * 180 / Math.PI; while (d > 180) d -= 360; while (d < -180) d += 360;
        const q = tf(a); out += `<text x="${q[0] + 10}" y="${q[1] + 18}" font-size="12" fill="var(--accent)">${F(180 - Math.abs(d), 0)}°${d > 0 ? "↑" : "↓"}</text>`;
      }
    }
    for (const p of sketch.pts) { const q = tf(p); out += `<circle cx="${q[0]}" cy="${q[1]}" r="4" fill="var(--accent)"/>`; }
    out += `<text x="12" y="20" fill="var(--muted)" font-size="12">Vẽ bằng chuột: bấm từng điểm (ô lưới ${step} mm) · đúp chuột hoặc Enter = xong · Backspace = bỏ điểm · Esc = huỷ · Shift = không bắt góc</text>`;
    svg.innerHTML = out;
  }
  function sketchEvt(e) {
    const r = $("drawSvg").getBoundingClientRect(), v = sketchView();
    return snapPt({ x: (e.clientX - r.left - v.ox) / v.s, y: (v.oy - (e.clientY - r.top)) / v.s }, e.shiftKey);
  }
  $("drawSvg").addEventListener("mousemove", e => { if (!sketch) return; sketch.hover = sketchEvt(e); drawSketch(); });
  $("drawSvg").addEventListener("mouseleave", () => { if (!sketch) return; sketch.hover = null; drawSketch(); });
  $("drawSvg").addEventListener("click", e => {
    if (!sketch) return; e.stopPropagation();
    const p = sketchEvt(e), last = sketch.pts[sketch.pts.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 1) sketch.pts.push(p);
    drawSketch(); renderProfile();
  });
  $("drawSvg").addEventListener("dblclick", e => { if (!sketch) return; e.preventDefault(); finishSketch(); });
  document.addEventListener("keydown", e => {
    if (!sketch || screen !== "profile" || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === "Escape") { sketch = null; renderProfile(); }
    else if (e.key === "Backspace") { e.preventDefault(); sketch.pts.pop(); renderProfile(); }
    else if (e.key === "Enter") finishSketch();
  });
  // đường vẽ → cạnh + đường chấn (góc trong = 180 − góc rẽ; rẽ trái = gập lên)
  function finishSketch() {
    if (!sketch) return;
    const p = sketch.pts.filter((q, i, a) => i === 0 || Math.hypot(q.x - a[i - 1].x, q.y - a[i - 1].y) >= 1);
    if (p.length < 2) { sketch = null; renderProfile(); return; }
    const segs = [], turns = [];
    for (let i = 1; i < p.length; i++) {
      const len = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y), dir = Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x);
      if (segs.length) {
        let d = (dir - segs[segs.length - 1].dir) * 180 / Math.PI; while (d > 180) d -= 360; while (d < -180) d += 360;
        if (Math.abs(d) < 1) { segs[segs.length - 1].len += len; continue; }   // thẳng hàng: nối cạnh
        turns.push(d);
      }
      segs.push({ len, dir });
    }
    // hình vẽ mới = chương trình mới (chưa vào thư viện tới khi bấm Lưu), không ghi đè chi tiết đang mở
    if (lib.includes(cur)) { const g = clone(cur); g.id = newProg(B.TEMPLATES.L()).id; g.name = "Chi tiết vẽ " + (lib.length + 1); g.steps = null; g.count = 0; cur = g; }
    const P = cur.part;
    P.flanges = segs.map(q => Math.round(q.len * 10) / 10);
    sketch = null;
    P.bends = turns.map(d => B.bend(Math.max(20, Math.round((180 - Math.abs(d)) * 10) / 10), d > 0));
    P.dims = "outside"; P.viewAngle = segs[0].dir; cur.steps = null; recalc(true); renderProfile(); header();
  }
  function saveToLib() {
    modal(`<h2>Lưu vào thư viện</h2><div class="form"><span>Tên chi tiết</span><input id="svName" value="${esc(cur.name)}"></div>
      ${lib.includes(cur) ? `<label class="small row"><input type="checkbox" id="svCopy"> Lưu thành chương trình mới (giữ bản cũ)</label>` : `<div class="muted small">Chi tiết mới vẽ, sẽ thêm vào Thư viện.</div>`}
      <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Huỷ</button><button class="btn" id="svOnly">Lưu</button><button class="btn pri" id="mYes">Lưu và mở mô hình 3D</button></div>`);
    const doSave = () => {
      const name = ($("svName").value || "").trim() || cur.name;
      if ($("svCopy") && $("svCopy").checked) { const g = clone(cur); g.id = newProg(B.TEMPLATES.L()).id; lib.push(g); cur = g; }
      else if (!lib.includes(cur)) lib.push(cur);
      cur.name = name; save(); closeModal(); header();
    };
    $("mNo").onclick = closeModal;
    $("svOnly").onclick = () => { doSave(); renderProfile(); };
    $("mYes").onclick = () => { doSave(); recalc(false); tab = "seq"; sel = 0; go("model"); };
    setTimeout(() => { $("svName").focus(); $("svName").select(); }, 0);
  }
  // trải phẳng: tấm phôi, các đường chấn với khoảng cách từ đầu cạnh 1
  function drawFlat() {
    const el = $("flatBar"); if (!el) return;
    if (!calc || !calc.L || sketch) { el.innerHTML = ""; return; }
    const L = calc.L, n = L.bendLines.length, W = 360, x0 = 8, w = W - 16, sx = v => x0 + v / L.flatLength * w;
    const pos = [0].concat(L.bendLines, [L.flatLength]);
    let o = `<rect x="${x0}" y="26" width="${w}" height="34" fill="var(--sheet)" opacity=".85" stroke="var(--fg)" stroke-width=".5"/>`;
    L.bendLines.forEach((x, j) => {
      const up = L.part.bends[j] && L.part.bends[j].up;
      o += `<line x1="${sx(x)}" x2="${sx(x)}" y1="22" y2="64" stroke="${up ? "var(--accent)" : "var(--bad)"}" stroke-dasharray="3 2" stroke-width="1"/><text x="${sx(x)}" y="18" text-anchor="middle" font-size="8" fill="var(--fg)">${F(x, 1)}</text>`;
    });
    for (let k = 0; k + 1 < pos.length; k++) o += `<text x="${(sx(pos[k]) + sx(pos[k + 1])) / 2}" y="76" text-anchor="middle" font-size="8" fill="var(--muted)">${F(pos[k + 1] - pos[k], 1)}</text>`;
    el.innerHTML = `<div class="fh"><b>Trải phẳng</b><span class="muted">Phôi ${F(L.part.width, 0)} × <b>${F(L.flatLength, 2)}</b> mm · ${n} đường chấn <span style="color:var(--accent)">— lên</span> <span style="color:var(--bad)">— xuống</span></span></div><svg viewBox="0 0 ${W} 82">${o}</svg>`;
  }
  function drawProfile() {
    drawFlat();
    if (sketch) return drawSketch();
    const svg = $("drawSvg"), box = $("draw").getBoundingClientRect();
    const W = Math.max(300, box.width), H = Math.max(240, box.height);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const L = calc.L, P = cur.part, f = B.finished(L);
    // vẽ bằng chuột: giữ đúng hướng người vẽ (cạnh 1 theo hướng đã vẽ)
    const va = P.viewAngle || 0, ca = Math.cos(va), sa = Math.sin(va), rot = v => ({ x: v.x * ca - v.y * sa, y: v.x * sa + v.y * ca });
    const b = bbox(f.outline.map(rot));
    const pad = 70, w = Math.max(1, b.x1 - b.x0), h = Math.max(1, b.y1 - b.y0), s = Math.min((W - 2 * pad) / w, (H - 2 * pad) / h, 6);
    const ox = (W - w * s) / 2, oy = (H - h * s) / 2, tf = v => { const r = rot(v); return [ox + (r.x - b.x0) * s, oy + (b.y1 - r.y) * s]; };
    let out = `<path d="${pathOf(f.outline, tf)}" fill="var(--steel)" stroke="var(--fg)" stroke-width="1"/>`;
    const fs = L.part.flangeSource || L.part.flanges.map((_, i) => i);
    const labels = [];
    const ctr = [W / 2, H / 2];
    P.flanges.forEach((len, i) => {
      const es = fs.map((x, k) => x === i ? k : -1).filter(k => k >= 0), segs = es.map(k => f.flangeSegs[k]).filter(Boolean);
      if (!segs.length) return;
      const a = segs[0][0], c = segs[segs.length - 1][1], m = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
      const d = { x: c.x - a.x, y: c.y - a.y }, l = Math.hypot(d.x, d.y) || 1; let nx = -d.y / l, ny = d.x / l;
      const pm = tf(m); const test = tf({ x: m.x + nx, y: m.y + ny });
      if ((test[0] - ctr[0]) ** 2 + (test[1] - ctr[1]) ** 2 < (pm[0] - ctr[0]) ** 2 + (pm[1] - ctr[1]) ** 2) { nx = -nx; ny = -ny; }
      const p = tf({ x: m.x + nx * 22 / s, y: m.y + ny * 22 / s });
      labels.push({ kind: "f", i, x: p[0], y: p[1], text: F(len, 2) });
    });
    P.bends.forEach((bd, i) => {
      const js = L.part.bends.map((x, k) => x.source === i ? k : -1).filter(k => k >= 0); if (!js.length) return;
      const pt = f.bendPts[js[js.length >> 1]], pp = tf(pt);
      const vx = pp[0] - ctr[0], vy = pp[1] - ctr[1], l = Math.hypot(vx, vy) || 1;
      labels.push({ kind: "b", i, x: pp[0] + vx / l * 30, y: pp[1] + vy / l * 30, text: `${F(bd.angle, 1)}°${bd.up ? "↑" : "↓"}${bd.arcRadius > 0 ? " R" + F(bd.arcRadius, 1) : ""}` });
      if (pick) {
        const k = pick.order.indexOf(i), on = k >= 0;
        out += `<g class="pk" data-i="${i}" style="cursor:pointer"><circle cx="${pp[0]}" cy="${pp[1]}" r="16" fill="${on ? "var(--accent)" : "var(--panel, #fff)"}" stroke="var(--accent)" stroke-width="2.5"/>` +
          `<text x="${pp[0]}" y="${pp[1] + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="${on ? "#fff" : "var(--accent)"}">${on ? k + 1 : "?"}</text></g>`;
      } else out += `<circle cx="${pp[0]}" cy="${pp[1]}" r="3.5" fill="var(--accent)"/>`;
    });
    // đầu cạnh 1: chấm để biết chiều vẽ
    const st = tf(f.mid[0]); out += `<circle cx="${st[0]}" cy="${st[1]}" r="5" fill="none" stroke="var(--accent)" stroke-width="2"><title>Đầu cạnh 1</title></circle>`;
    for (const lb of labels) {
      const wpx = lb.text.length * 8.2 + 14;
      out += `<g class="dim ${activeDim && activeDim.kind === lb.kind && activeDim.i === lb.i ? "on" : ""}" data-k="${lb.kind}" data-i="${lb.i}" transform="translate(${lb.x.toFixed(1)},${lb.y.toFixed(1)})"><rect x="${-wpx / 2}" y="-12" width="${wpx}" height="24" rx="4"/><text text-anchor="middle" y="5">${esc(lb.text)}</text></g>`;
    }
    if (L.warnings.length) out += `<text x="12" y="${H - 12}" fill="var(--bad)" font-size="12">${esc(L.warnings[0])}</text>`;
    out += pick ? `<text x="12" y="20" fill="var(--accent)" font-size="13" font-weight="600">Bấm lần lượt vào các đường chấn theo thứ tự muốn chấn (bấm lại để bỏ). Đã chọn ${pick.order.length}/${P.bends.length}</text>`
                : `<text x="12" y="20" fill="var(--muted)" font-size="12">Kích thước ${P.dims === "outside" ? "ngoài" : "trong"} · đầu cạnh 1 = vòng tròn</text>`;
    svg.innerHTML = out;
    svg.querySelectorAll(".pk").forEach(g => g.onclick = e => {
      e.stopPropagation(); const i = +g.dataset.i, k = pick.order.indexOf(i);
      if (k >= 0) pick.order.splice(k); else pick.order.push(i);
      if (pick.order.length === P.bends.length) finishPick(); else renderProfile();
    });
    svg.querySelectorAll(".dim").forEach(g => g.onclick = e => { e.stopPropagation(); if (pick) return; openPop(g.dataset.k, +g.dataset.i, g); });
  }
  function closePop() { if (popEl) popEl.remove(); popEl = null; activeDim = null; }
  function openPop(kind, i, anchor) {
    closePop(); activeDim = { kind, i };
    const P = cur.part, host = $("draw"), r = anchor.getBoundingClientRect(), hr = host.getBoundingClientRect();
    popEl = document.createElement("div"); popEl.className = "pop";
    const b = P.bends[i];
    popEl.innerHTML = (kind === "f"
      ? `<div class="disp"><label>Cạnh ${i + 1} (mm)<input id="kv0" type="number" step="0.1" value="${P.flanges[i]}" class="tgt"></label></div>`
      : `<div class="disp"><label>Góc đường ${i + 1} (°)<input id="kv0" type="number" step="0.5" value="${b.angle}" class="tgt"></label>
         <label>Cung R (0 = góc thường)<input id="kv1" type="number" step="1" value="${b.arcRadius || 0}"></label>
         <label>Số nhát cung (0 = tự)<input id="kv2" type="number" step="1" value="${b.hits || 0}"></label></div>`) +
      `<div class="keys">${["7", "8", "9", "C", "4", "5", "6", "⌫", "1", "2", "3", "OK", "0", ".", "±"].map(k => `<button data-k="${k}" class="${k === "OK" ? "okk" : ""}">${k}</button>`).join("")}</div>` +
      (kind === "b" ? `<div class="row"><div class="seg" style="flex:1"><button id="bUp" class="${b.up ? "on" : ""}">Gập lên ↑</button><button id="bDn" class="${b.up ? "" : "on"}">Gập xuống ↓</button></div></div>` : "");
    host.appendChild(popEl);
    let x = r.right - hr.left + 8, y = r.top - hr.top - 20;
    if (x + 220 > hr.width) x = Math.max(4, r.left - hr.left - 220);
    y = Math.max(4, Math.min(y, hr.height - popEl.offsetHeight - 4));
    popEl.style.left = x + "px"; popEl.style.top = y + "px";
    let tgt = $("kv0"), fresh = true;
    popEl.querySelectorAll(".disp input").forEach(inp => { inp.onfocus = () => { popEl.querySelectorAll(".disp input").forEach(o => o.classList.remove("tgt")); inp.classList.add("tgt"); tgt = inp; fresh = true; }; inp.onkeydown = e => { if (e.key === "Enter") apply(); if (e.key === "Escape") closePop(); }; });
    popEl.querySelectorAll(".keys button").forEach(k => k.onclick = () => {
      const c = k.dataset.k;
      if (c === "OK") return apply();
      if (c === "C") tgt.value = ""; else if (c === "⌫") tgt.value = tgt.value.slice(0, -1); else if (c === "±") tgt.value = tgt.value.startsWith("-") ? tgt.value.slice(1) : "-" + tgt.value;
      else { if (fresh) tgt.value = ""; tgt.value += c; }
      fresh = false;
    });
    if (kind === "b") { $("bUp").onclick = () => { b.up = true; apply(); }; $("bDn").onclick = () => { b.up = false; apply(); }; }
    function apply() {
      if (kind === "f") { const v = parseFloat($("kv0").value); if (v > 0) P.flanges[i] = v; }
      else { const a = parseFloat($("kv0").value), r2 = parseFloat($("kv1").value), h = parseInt($("kv2").value); if (a >= 20 && a < 180) b.angle = a; b.arcRadius = r2 > 0 ? r2 : 0; b.hits = h > 1 ? h : 0; }
      cur.steps = null; recalc(true); closePop(); drawProfile(); header();
    }
    setTimeout(() => { $("kv0").focus(); $("kv0").select(); }, 0);
  }
  $("draw").addEventListener("click", e => { if (popEl && !popEl.contains(e.target)) { closePop(); drawProfile(); } });
  $("addUp").onclick = () => addFlange(true);
  $("addDown").onclick = () => addFlange(false);
  $("delLast").onclick = () => { const P = cur.part; if (P.flanges.length > 1) { P.flanges.pop(); P.bends.pop(); cur.steps = null; recalc(true); closePop(); drawProfile(); header(); } };
  function addFlange(up) { const P = cur.part; P.bends.push(B.bend(90, up)); P.flanges.push(Math.max(20, Math.round(P.flanges[P.flanges.length - 1] / 2))); cur.steps = null; recalc(true); closePop(); drawProfile(); header(); }

  // hộp cài đặt chi tiết
  function openPartSettings() {
    const P = cur.part, L = calc.L;
    const opt = (list, v) => list.map(x => `<option ${x.name === v ? "selected" : ""}>${esc(x.name)}</option>`).join("");
    modal(`<h2>Cài đặt chi tiết</h2>
      <div class="cols">
        <div class="form">
          <span>Tên chương trình</span><input id="sName" value="${esc(cur.name)}">
          <span>Vật liệu</span><select id="sMat">${opt(M.materials, P.material)}</select>
          <span>Độ dày (mm)</span><input id="sT" type="number" step="0.1" value="${P.thickness}">
          <span>Dao</span><select id="sPunch"><option value="">Tự chọn</option>${opt(M.punches, P.punchAuto ? "" : P.punch)}</select>
          <span>Cối</span><select id="sDie"><option value="">Tự chọn (theo độ dày)</option>${opt(M.dies, P.dieAuto ? "" : P.die)}</select>
          <span>Dài chấn (mm)</span><input id="sW" type="number" value="${P.width}">
          <span>Ghi kích thước</span><select id="sDims"><option value="outside" ${P.dims === "outside" ? "selected" : ""}>Kích thước ngoài</option><option value="inside" ${P.dims === "inside" ? "selected" : ""}>Kích thước trong</option></select>
          <span>Bán kính trong</span><input id="sR" type="number" step="0.1" value="${P.innerRadius || 0}" title="0 = tự tính theo cối V">
        </div>
        <div><div class="kv" id="toolKv"></div><div id="toolPic"></div></div>
      </div>
      <div class="radios">
        <label><input type="radio" name="ded" value="k" ${P.deduction !== "custom" ? "checked" : ""}> Tính phôi theo hệ số K của vật liệu (K = ${L.material.k})</label>
        <label><input type="radio" name="ded" value="custom" ${P.deduction === "custom" ? "checked" : ""}> Trừ phôi nhập tay: <input id="sDed" type="number" step="0.01" value="${P.deduction90 || ""}" style="width:80px"> mm cho mỗi góc 90°</label>
      </div>
      <div class="row" style="justify-content:space-between"><span class="muted small" id="sFlat"></span><span class="row"><button class="btn" id="mNo">Huỷ</button><button class="btn pri" id="mYes">Lưu ✓</button></span></div>`);
    const kv = () => {
      const q = Object.assign({}, P, { material: $("sMat").value, thickness: +$("sT").value || P.thickness, punch: $("sPunch").value || P.punch, die: $("sDie").value || P.die });
      if (!$("sDie").value) { const want = B.recommendedV(q.thickness); let bd = M.dies[0]; for (const d of M.dies) if (Math.abs(d.v - want) < Math.abs(bd.v - want)) bd = d; q.die = bd.name; }
      const pu = M.punches.find(x => x.name === q.punch) || M.punches[0], di = M.dies.find(x => x.name === q.die) || M.dies[0], ma = M.materials.find(x => x.name === q.material);
      $("toolKv").innerHTML = `<b>Bán kính mũi dao</b><span>${pu.tipRadius}</span><b>Góc mũi dao</b><span>${pu.tipAngle}°</span><b>Cao dao</b><span>${pu.height}</span>
        <b>V cối</b><span>${di.v}</span><b>Góc cối</b><span>${di.angle}°</span><b>Cao cối</b><span>${di.height}</span><b>Bán kính vai cối</b><span>${di.shoulderRadius}</span>
        <b>V nên dùng</b><span>${F(B.recommendedV(q.thickness), 1)}</span><b>Hệ số K</b><span>${ma.k}</span><b>Bật lại 90°</b><span>${ma.springback}°</span>`;
      $("toolPic").innerHTML = toolPics(pu, di);
    };
    kv();
    ["sMat", "sT", "sPunch", "sDie"].forEach(id => $(id).addEventListener("input", kv));
    $("mNo").onclick = closeModal;
    $("mYes").onclick = () => {
      cur.name = $("sName").value.trim() || cur.name;
      P.material = $("sMat").value; P.thickness = +$("sT").value || P.thickness; P.width = +$("sW").value || P.width;
      P.punchAuto = !$("sPunch").value; if (!P.punchAuto) P.punch = $("sPunch").value;
      P.dieAuto = !$("sDie").value; if (!P.dieAuto) P.die = $("sDie").value;
      P.dims = $("sDims").value; P.innerRadius = +$("sR").value || 0;
      P.deduction = document.querySelector("input[name=ded]:checked").value; P.deduction90 = +$("sDed").value || 0;
      cur.steps = null; recalc(true); closeModal(); render();
    };
  }
  // hình minh hoạ dao / cối đang chọn (biên dạng thật + thông số)
  function profSvg(pts, color, w, h) {
    const b = bbox(pts), pad = 6, sc = Math.min((w - 2 * pad) / (b.x1 - b.x0), (h - 2 * pad) / (b.y1 - b.y0));
    const ox = (w - (b.x1 - b.x0) * sc) / 2, oy = (h - (b.y1 - b.y0) * sc) / 2;
    const d = pts.map((p, i) => `${i ? "L" : "M"}${F(ox + (p.x - b.x0) * sc, 1)},${F(h - oy - (p.y - b.y0) * sc, 1)}`).join("") + "Z";
    return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><path d="${d}" fill="${color}" stroke="var(--fg)" stroke-opacity=".55" stroke-width="1"/></svg>`;
  }
  function toolPics(pu, di) {
    return `<div class="toolpic"><figure>${profSvg(punchProfile(pu, 0), "var(--upper)", 120, 150)}<figcaption><b>${esc(pu.name)}</b><br>${pu.kind === "goose" ? "Cổ ngỗng" : "Thẳng"} · H${pu.height} · ${pu.tipAngle}° · R${pu.tipRadius}<br>Tải ${pu.maxLoad} t/m</figcaption></figure>
      <figure>${profSvg(dieProfile(di), "var(--lower)", 120, 150)}<figcaption><b>${esc(di.name)}</b><br>V${di.v} · ${di.angle}° · R vai ${di.shoulderRadius}<br>Cao ${di.height} · rộng ${di.width} · ${di.maxLoad} t/m</figcaption></figure></div>`;
  }
  function modal(html) { const m = $("modal"); m.innerHTML = `<div class="dlg">${html}</div>`; m.hidden = false; }
  function closeModal() { $("modal").hidden = true; $("modal").innerHTML = ""; }

  // ------------------------------------------------------------ 3D
  const V3 = { renderer: null, scene: null, cam: null, ctl: null, groups: {}, host: null, dyn: [], need: true };
  function init3d() {
    if (V3.renderer || !window.THREE) return !!V3.renderer;
    const T = window.THREE;
    V3.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    V3.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    V3.scene = new T.Scene();
    V3.cam = new T.PerspectiveCamera(32, 1, 10, 30000);
    setView("3d");
    V3.scene.add(new T.HemisphereLight(0xffffff, 0x556677, 0.55));
    const dl = new T.DirectionalLight(0xffffff, 0.6); dl.position.set(-2500, 3500, 2000); V3.scene.add(dl);
    const dl2 = new T.DirectionalLight(0xffffff, 0.3); dl2.position.set(2500, 2500, -800); V3.scene.add(dl2);
    V3.scene.add(new T.AmbientLight(0xffffff, 0.1));
    if (T.OrbitControls) { V3.ctl = new T.OrbitControls(V3.cam, V3.renderer.domElement); V3.ctl.enableDamping = true; V3.ctl.addEventListener("change", () => V3.need = true); }
    for (const g of ["frame", "beam", "ram", "tool", "gauge", "sheet"]) { V3.groups[g] = new T.Group(); V3.scene.add(V3.groups[g]); }
    setView("3d");
    const loop = () => { requestAnimationFrame(loop); if (!V3.host || !V3.host.isConnected || V3.host.offsetParent === null) return; resize3d(); if (V3.ctl) V3.ctl.update(); if (V3.need) { V3.renderer.render(V3.scene, V3.cam); V3.need = false; } };
    loop();
    return true;
  }
  // góc nhìn: 3d = chéo từ đầu máy phía người đứng; ben = nhìn thẳng mặt cắt; truoc = nhìn từ chỗ người đứng
  const VIEWS = { "3d": [[-650, 520, 1250], [60, 20, 150]], may: [[-5600, 1500, 3600], [0, 250, 0]], ben: [[150, 120, 4200], [150, 120, 0]], truoc: [[-6500, 700, 0], [0, 400, 0]], sau: [[2300, 650, 1500], [250, -60, 0]] };
  function setView(k) {
    if (!V3.cam) return; const [p, t] = VIEWS[k] || VIEWS["3d"];
    V3.view = k;
    V3.cam.fov = k === "ben" ? 14 : k === "3d" ? 28 : 32;
    V3.cam.position.set(p[0], p[1], p[2]); if (V3.ctl) V3.ctl.target.set(t[0], t[1], t[2]); else V3.cam.lookAt(t[0], t[1], t[2]);
    V3.cam.updateProjectionMatrix(); V3.need = true;
    // nhìn mặt bên thì ẩn tấm thân máy cho thấy rõ mặt cắt
    // cận dao / mặt bên: chỉ hiện dao, cối, tôn, cữ (như phần mềm lập trình chấn); cả máy / phía trước: hiện hết
    const full = k === "may" || k === "truoc" || k === "sau";
    for (const g of ["frame", "beam"]) { if (V3.groups[g]) V3.groups[g].visible = full; document.querySelectorAll(`#vis input[data-g=${g}]`).forEach(i => i.checked = full); }
    if (V3.groups.ram) V3.groups.ram.visible = full;
  }
  function viewButtons(host) {
    if (host.querySelector(".views")) return;
    host.insertAdjacentHTML("beforeend", `<div class="views seg"><button data-v="3d" class="on">Cận dao</button><button data-v="may">Cả máy</button><button data-v="ben">Mặt bên</button><button data-v="truoc">Phía trước</button><button data-v="sau">Cữ sau</button></div>`);
    host.querySelectorAll(".views button").forEach(b => b.onclick = () => { host.querySelectorAll(".views button").forEach(x => x.classList.toggle("on", x === b)); setView(b.dataset.v); if (screen === "model") showStep(); else if (screen === "run" && !run.timer) renderRun(); });
  }
  function resize3d() {
    const h = V3.host, w = h.clientWidth, ht = h.clientHeight; if (!w || !ht) return;
    const c = V3.renderer.domElement; if (c.width !== Math.round(w * V3.renderer.getPixelRatio()) || c.height !== Math.round(ht * V3.renderer.getPixelRatio())) { V3.renderer.setSize(w, ht, false); V3.cam.aspect = w / ht; V3.cam.updateProjectionMatrix(); V3.need = true; }
  }
  function attach3d(host) {
    if (!init3d()) { if (!host.querySelector(".no3d")) host.insertAdjacentHTML("afterbegin", `<div class="no3d pad muted">Không tải được thư viện 3D. Mặt cắt 2D vẫn dùng được.</div>`); return false; }
    if (V3.renderer.domElement.parentNode !== host) host.prepend(V3.renderer.domElement);
    V3.host = host; V3.need = true; viewButtons(host); return true;
  }
  const col = n => new THREE.Color(css(n) || "#888");
  function mat(n, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: col(n), metalness: 0.15, roughness: 0.7 }, o || {})); }
  function extrude(pts, depth, z0, material) {
    const T = THREE; let vs = pts.map(p => new T.Vector2(p.x, p.y));
    if (T.ShapeUtils.isClockWise(vs)) vs = vs.reverse();
    const sh = new T.Shape(vs);
    const g = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, z0);
    return new T.Mesh(g, material);
  }
  function clearGroup(g) { while (g.children.length) { const c = g.children.pop(); c.geometry && c.geometry.dispose(); } }
  // khung, dầm, dao, cối, cữ, tôn tại trạng thái: bước i, tiến độ p (0..1), độ cao mũi dao tip
  // ---- mô hình máy: thân chữ C hai bên, dầm trên có xi lanh Y1/Y2, bàn dưới, kẹp dao, cữ sau trên ray X
  // khối đùn theo phương đứng từ biên dạng nhìn từ trên (x, z), có lỗ
  function topExtrude(pts, holes, y0, y1, material) {
    const T = THREE; let vs = pts.map(p => new T.Vector2(p.x, -p.z));
    if (T.ShapeUtils.isClockWise(vs)) vs = vs.reverse();
    const sh = new T.Shape(vs);
    for (const h of holes) { let hv = h.map(p => new T.Vector2(p.x, -p.z)); if (!T.ShapeUtils.isClockWise(hv)) hv = hv.reverse(); sh.holes.push(new T.Path(hv)); }
    const g = new T.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 8 });
    g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
    return new T.Mesh(g, material);
  }
  function chamfer(x0, z0, x1, z1, c) { return [{ x: x0 + c, z: z0 }, { x: x1 - c, z: z0 }, { x: x1, z: z0 + c }, { x: x1, z: z1 - c }, { x: x1 - c, z: z1 }, { x: x0 + c, z: z1 }, { x: x0, z: z1 - c }, { x: x0, z: z0 + c }]; }
  // lỗ chìa khóa: đầu tròn bán kính R ở phía trước, rãnh rộng 2w kéo ra sau
  function keyhole(x0, x1, z, w, R) {
    const o = [], a = Math.asin(w / R), cx = x0 + R;
    for (let i = 0; i <= 16; i++) { const t = a + (2 * Math.PI - 2 * a) * i / 16; o.push({ x: cx + R * Math.cos(t), z: z + R * Math.sin(t) }); }
    o.push({ x: x1 - w, z: z - w }); for (let i = 1; i < 8; i++) { const t = -Math.PI / 2 + Math.PI * i / 8; o.push({ x: x1 - w + w * Math.cos(t), z: z + w * Math.sin(t) }); } o.push({ x: x1 - w, z: z + w });
    return o;
  }
  function box(x0, y0, x1, y1, z0, z1, m) { return extrude([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], z1 - z0, z0, m); }
  function edges(mesh, op = 0.35) {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), new THREE.LineBasicMaterial({ color: col("--fg"), transparent: true, opacity: op }));
    mesh.add(l); return mesh;
  }
  function cyl(r, y0, y1, x, z, m, seg = 32) {
    const g = new THREE.CylinderGeometry(r, r, Math.max(1, y1 - y0), seg); g.translate(x, (y0 + y1) / 2, z);
    return new THREE.Mesh(g, m);
  }
  function clearDeep(g) { while (g.children.length) { const c = g.children.pop(); c.traverse(o => { o.geometry && o.geometry.dispose(); }); } }
  function frameDims(D) {
    const len = M.tableLength, col = Math.min(len - 100, M.columnDistance || len - 350);
    const floor = -(M.tableHeight || 900), throat = M.throatDepth || 350;
    const ramTopMax = M.yMax + 140 + M.clampHeight + M.ramHeight;   // dầm mở hết (dao cao nhất ~140)
    return { len, half: len / 2, col, floor, throat, armBot: ramTopMax + 40, top: ramTopMax + 420, back: throat + 450, front: -260, lowTop: -D.height - 120 };
  }
  // nhãn chữ vẽ bằng canvas (Y1, Y2, tên máy)
  function labelMesh(text, w, h, color, bg) {
    const c = document.createElement("canvas"); c.width = 512; c.height = Math.round(512 * h / w);
    const g = c.getContext("2d"); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
    g.fillStyle = color; g.font = `600 ${Math.round(c.height * 0.62)}px "Be Vietnam Pro", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, c.width / 2, c.height / 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: !bg }));
    m.rotation.y = -Math.PI / 2;   // mặt quay về phía người đứng (−x)
    return m;
  }
  const MC = { body: "#3c4248", body2: "#2f3439", white: "#eceef0", rail: "#9aa3ab", alu: "#c9cfd4", green: "#2fb36a", pedal: "#e07a1f", pedalGo: "#2e9e4f", pedalUp: "#c8322a", screen: "#22405e" };
  const mc = (hex, o) => new THREE.MeshStandardMaterial(Object.assign({ color: new THREE.Color(hex), roughness: 0.55, metalness: 0.1 }, o || {}));
  function buildStatic(L) {
    const G = V3.groups, D = L.die, d = frameDims(D);
    clearDeep(G.frame); clearDeep(G.beam);
    const body = mc(MC.body), body2 = mc(MC.body2), white = mc(MC.white, { roughness: 0.4, emissive: "#ffffff", emissiveIntensity: 0.12 }), rail = mc(MC.rail, { metalness: 0.4, roughness: 0.35 });
    const cz = d.col / 2, coverW = 420, ramTopOpen = d.armBot - 40;
    // thân máy hai bên (dày 70) có họng sâu
    const plate = [
      { x: d.front + 60, y: d.floor }, { x: d.back, y: d.floor }, { x: d.back, y: d.top - 300 }, { x: d.back - 250, y: d.top - 60 }, { x: d.front + 160, y: d.top - 60 },
      { x: d.front + 160, y: d.armBot }, { x: d.throat - 80, y: d.armBot }, { x: d.throat, y: d.armBot - 80 },
      { x: d.throat, y: d.lowTop + 80 }, { x: d.throat - 80, y: d.lowTop }, { x: d.front + 60, y: d.lowTop },
    ];
    for (const s of [-1, 1]) G.frame.add(edges(extrude(plate, 70, s * cz - 35, body), 0.25));
    // hộp che xi lanh Y1 / Y2 phía trên hai đầu
    for (const s of [-1, 1]) {
      const z0 = s > 0 ? cz + 60 - coverW : -cz - 60, z1 = z0 + coverW;
      G.frame.add(edges(box(-380, d.armBot + 20, 200, d.top + 120, z0, z1, body), 0.3));
      const lb = labelMesh(s < 0 ? "Y1" : "Y2", 160, 110, "#f2f2f2"); lb.position.set(-381, d.top - 40, (z0 + z1) / 2); G.frame.add(lb);
      // khe thông gió
      for (let k = 0; k < 3; k++) G.frame.add(box(-382, d.armBot + 180 + k * 14, -380, d.armBot + 186 + k * 14, (z0 + z1) / 2 - 40, (z0 + z1) / 2 + 40, body2));
    }
    // dầm trên cố định (mặt trắng) giữa hai hộp, có đèn chiếu sáng phía dưới
    G.frame.add(edges(box(-300, d.armBot + 20, 120, d.top + 40, -cz + coverW - 60, cz - coverW + 60, white), 0.25));
    G.frame.add(box(-302, d.armBot + 30, -300, d.armBot + 60, -cz + coverW, cz - coverW, mc("#222a30")));
    const nm = labelMesh("MachTech", 520, 110, "#1d6f8a"); nm.position.set(-302, d.top - 60, -cz + coverW + 300); G.frame.add(nm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(60, 12, d.col - 2 * coverW), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9 }));
    lamp.position.set(-240, d.armBot + 14, 0); G.frame.add(lamp);
    // bàn dưới: tấm trước lớn màu đậm, viền, chân đế
    G.beam.add(edges(box(-90, d.floor + 120, 60, -D.height - 140, -d.half, d.half, body), 0.25));
    G.beam.add(edges(box(-110, -D.height - 140, 60, -D.height - 60, -d.half, d.half, body2), 0.3));
    G.beam.add(edges(box(-45, -D.height - 60, 45, -D.height, -d.half + 40, d.half - 40, rail)));
    for (const y of [-D.height - 230, -D.height - 420]) G.beam.add(box(-92, y, -90, y + 10, -d.half + 80, d.half - 80, body2));
    G.beam.add(edges(box(-140, d.floor, 90, d.floor + 120, -d.half - 40, d.half + 40, body2), 0.3));
    for (const s of [-1, 1]) G.frame.add(edges(box(d.front + 40, d.floor - 20, d.back + 40, d.floor + 20, s * cz - 120, s * cz + 120, body2), 0.3));
    // tay đỡ tôn phía trước (2 cái)
    for (const z of [-d.half * 0.45, d.half * 0.45]) {
      G.beam.add(edges(box(-360, -D.height - 40, -110, -D.height - 10, z - 30, z + 30, rail), 0.3));
      G.beam.add(edges(extrude([{ x: -110, y: -D.height - 40 }, { x: -110, y: -D.height - 260 }, { x: -140, y: -D.height - 260 }, { x: -330, y: -D.height - 40 }], 16, z - 8, body2), 0.3));
    }
    // ray X cữ sau hai bên (vít me + ray dẫn hướng)
    for (const s of [-1, 1]) {
      const z = s * (cz - 170);
      G.beam.add(edges(box(140, -D.height - 200, d.back + 300, -D.height - 120, z - 55, z + 55, body2), 0.3));
      G.beam.add(edges(box(140, -D.height - 120, d.back + 300, -D.height - 108, z - 40, z + 40, rail), 0.2));
      const sc = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, d.back + 140, 12), rail); sc.rotation.z = Math.PI / 2; sc.position.set((150 + d.back + 290) / 2, -D.height - 140, z + 45); G.beam.add(sc);
      // động cơ X ở phía sau
      G.beam.add(edges(box(d.back + 300, -D.height - 220, d.back + 420, -D.height - 110, z - 50, z + 50, mc("#1f2326")), 0.3));
    }
    // sàn
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshStandardMaterial({ color: col("--bg"), roughness: 1 }));
    fl.rotation.x = -Math.PI / 2; fl.position.y = d.floor - 20; G.frame.add(fl);
    // trạm bàn đạp + hộp điều khiển: đế inox vuông, khung ống inox chữ Z, bàn đạp đôi vàng, hộp nghiêng có màn hình, nút xanh,
    // nút dừng khẩn đỏ vòng vàng, nút đỏ, công tắc xoay, tay nắm (người đứng phía x âm)
    const pz = d.half + 380, F = d.floor;
    const inox = mc("#d6dbe0", { metalness: 0.2, roughness: 0.35 }), blk = mc("#1b1e22"), yel = mc("#e8b21c", { roughness: 0.4 });
    const tube = (x0, y0, x1, y1, z, t = 50) => {
      const len = Math.hypot(x1 - x0, y1 - y0), m = new THREE.Mesh(new THREE.BoxGeometry(len + t, t, t), inox);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); G.frame.add(edges(m, 0.4));
    };
    G.frame.add(edges(box(-1370, F, -770, F + 14, pz - 250, pz + 250, inox), 0.3));                   // đế inox
    // bàn đạp đôi: đế đen, 2 chụp vàng
    G.frame.add(edges(box(-1290, F + 14, -1090, F + 40, pz - 150, pz + 150, blk), 0.3));
    for (const zc of [pz - 72, pz + 72]) {
      G.frame.add(edges(box(-1285, F + 40, -1100, F + 70, zc - 65, zc + 65, blk), 0.3));
      G.frame.add(edges(box(-1280, F + 70, -1120, F + 120, zc - 68, zc + 68, yel), 0.3));              // chụp vàng
      G.frame.add(edges(box(-1295, F + 60, -1280, F + 108, zc - 68, zc + 68, yel), 0.3));              // mép trước chụp
    }
    // hộp điều khiển nghiêng về phía người đứng: viền ống inox vuông, mặt đen lõm, màn hình, nút, tay nắm bên trái
    const th = -0.55, lx0 = -1320, ly0 = F + 930;   // góc dưới hộp (đỉnh chân), hộp ngả ra sau, mặt nhìn lên về người đứng
    const cx0 = lx0 - (25 * Math.cos(th) + 150 * Math.sin(th)), cy0 = ly0 - (25 * Math.sin(th) - 150 * Math.cos(th));
    const W2 = (lx, ly) => ({ x: cx0 + lx * Math.cos(th) - ly * Math.sin(th), y: cy0 + lx * Math.sin(th) + ly * Math.cos(th) });   // toạ độ hộp → máy
    const pg = new THREE.Group(); pg.position.set(cx0, cy0, pz); pg.rotation.z = th;
    const P = (o) => pg.add(o);
    P(edges(box(-20, -160, 70, -120, -230, 230, inox), 0.3)); P(edges(box(-20, 120, 70, 160, -230, 230, inox), 0.3));   // viền dưới, trên
    P(edges(box(-20, -160, 70, 160, -230, -190, inox), 0.3)); P(edges(box(-20, -160, 70, 160, 190, 230, inox), 0.3));   // viền trái, phải
    P(box(0, -120, 60, 120, -190, 190, blk));                                                          // mặt đen lõm
    P(box(-6, -100, 0, 110, -40, 175, mc("#0d0f12")));                                                 // viền màn hình
    P(box(-8, -80, -6, 95, -25, 160, mc("#3d8fe0", { emissive: "#1c4f8a", emissiveIntensity: 0.6, roughness: 0.2 }))); // màn hình
    const btn = (y, z, r, c, h = 14) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), mc(c, { roughness: 0.35 })); m.rotation.z = Math.PI / 2; m.position.set(-h / 2, y, z); P(edges(m, 0.5)); };
    btn(90, -150, 16, "#1f9a4a"); btn(90, -118, 13, "#202327", 18);                                     // nút xanh + nút đen
    btn(20, -130, 32, "#f2c230", 4); btn(20, -130, 22, "#d4161d", 22);                                  // dừng khẩn: vòng vàng, nấm đỏ
    btn(-50, -150, 10, "#1f9a4a", 10); btn(-50, -118, 13, "#d4161d", 14);                              // nút xanh nhỏ + nút đỏ
    btn(-100, -130, 15, "#202327", 20);                                                                 // công tắc xoay
    P(edges(cyl(9, -120, 120, -30, -250, inox, 16), 0.4));                                             // tay nắm ống tròn bên trái
    P(box(-38, -125, -10, -105, -256, -230, inox)); P(box(-38, 105, -10, 125, -256, -230, inox));
    G.frame.add(pg);
    // hai chân ống inox thẳng, nhìn ngang thành chữ Z: đế (nét dưới, chìa ra trước) – chân chéo từ mép SAU đế ngả về phía người đứng – hộp (nét trên, ngả ra sau)
    const tube3 = (a, b, t = 50) => {
      const A = new THREE.Vector3(a[0], a[1], a[2]), Bv = new THREE.Vector3(b[0], b[1], b[2]), dir = Bv.clone().sub(A), len = dir.length();
      const m = new THREE.Mesh(new THREE.BoxGeometry(t, len + t * 0.6, t), inox);
      m.position.copy(A.clone().add(Bv).multiplyScalar(0.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); G.frame.add(edges(m, 0.4));
    };
    const bl = W2(25, -150);
    for (const zc of [pz - 210, pz + 210]) {
      tube3([-800, F + 30, zc], [bl.x, bl.y, zc]);    // mép sau đế → góc dưới hộp (phía trước)
      G.frame.add(edges(box(-840, F + 14, -770, F + 24, zc - 40, zc + 40, inox), 0.4)); // bích chân
    }
    // tay treo + màn hình điều khiển bên phải
    const az = cz + 60, ay = d.top - 260, arm = mc("#f1f3f5", { roughness: 0.35 });
    G.frame.add(edges(box(-80, ay, 40, ay + 90, az, az + 650, arm), 0.3));
    G.frame.add(edges(cyl(40, ay - 520, ay + 90, -20, az + 650, arm), 0.15));
    G.frame.add(edges(box(-520, ay - 560, -20, ay - 480, az + 610, az + 690, arm), 0.3));
    G.frame.add(edges(box(-640, ay - 980, -580, ay - 500, az + 280, az + 1040, mc("#c9ced3", { metalness: 0.5, roughness: 0.3 })), 0.3)); // khung bạc màn hình ngang
    G.frame.add(box(-642, ay - 960, -640, ay - 520, az + 300, az + 1020, mc("#15181b")));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(680, 400), new THREE.MeshStandardMaterial({ color: new THREE.Color("#dfe8f2"), emissive: new THREE.Color("#9fb8d4"), emissiveIntensity: 0.35 }));
    scr.rotation.y = -Math.PI / 2; scr.position.set(-643, ay - 740, az + 660); G.frame.add(scr);
    G.frame.add(box(-644, ay - 600, -643, ay - 585, az + 330, az + 990, mc("#2d6db5")));            // thanh tiêu đề trên màn hình
    G.frame.add(box(-580, ay - 760, -520, ay - 700, az + 620, az + 700, arm));
    // rèm an toàn hai đầu bàn (thanh đen, chân xanh lá), gắn tay đỡ ngoài thân máy
    for (const s of [-1, 1]) {
      const z = s * (d.half + 70);
      G.frame.add(edges(box(-190, -D.height - 120, -150, 420, z - 22, z + 22, mc("#1b1e22")), 0.4));
      G.frame.add(box(-192, -D.height - 120, -150, -D.height - 60, z - 23, z + 23, mc("#21a35b")));
      G.frame.add(box(-192, 380, -150, 420, z - 23, z + 23, mc("#21a35b")));
      G.frame.add(edges(box(-150, 100, -60, 130, z - 15, z + 15, mc("#2f3439")), 0.4));
    }
    // thân dưới: tấm che trước liền khối có 2 rãnh ngang sáng và hốc giữa
    for (const y of [d.floor + 420, d.floor + 520]) G.beam.add(box(-93, y, -90, y + 8, -d.half + 120, d.half - 120, mc("#8d959c")));
    G.beam.add(box(-93, -D.height - 420, -90, -D.height - 150, -120, 120, mc("#1f2327")));
    V3.dims = d;
  }
  // ---- biên dạng thật của dao / cối để vẽ (va chạm vẫn dùng các khối lồi trong core.js)
  function arcPts(cx, cy, r, a0, a1, n = 6) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; o.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }); } return o; }
  function punchProfile(P, ty) {
    if (P.outline) return B.outlinePts(P).map(p => ({ x: p.x, y: p.y + ty }));
    const H = P.height, w = P.width / 2, a = Math.max(10, P.tipAngle) * Math.PI / 360, rt = Math.max(0.3, P.tipRadius);
    const ht = Math.min(w / Math.tan(a), H * 0.6);
    // mũi dao bo tròn
    const tip = arcPts(0, rt / Math.sin(a), rt, -Math.PI / 2 - (Math.PI / 2 - a), -Math.PI / 2 + (Math.PI / 2 - a), 6);
    const tang = [ // chuôi kẹp kiểu châu Âu: rộng 13, có rãnh an toàn
      { x: w, y: H - 32 }, { x: 6.5, y: H - 26 }, { x: 6.5, y: H - 16 }, { x: 4, y: H - 13 }, { x: 6.5, y: H - 10 }, { x: 6.5, y: H },
      { x: -6.5, y: H }, { x: -6.5, y: H - 10 }, { x: -4, y: H - 13 }, { x: -6.5, y: H - 16 }, { x: -6.5, y: H - 26 }, { x: -w, y: H - 32 }];
    let pts;
    if (P.kind === "goose" && P.gooseDepth > 1) {
      const s = P.gooseFront ? 1 : -1, d = P.gooseDepth, neck = Math.max(12, P.width * 0.7), arm = Math.max(15, (H - ht) * 0.22);
      const o = s * (w + d), i = o - s * neck, y1 = ht + arm, y2 = H - 32 - arm * 0.6;
      // đi từ mũi lên phía hõm (−s) rồi vòng qua cổ
      const side = [{ x: -s * w, y: ht }, { x: -s * w, y: y1 * 0.8 }, { x: i, y: y1 }, { x: i, y: y2 }, { x: -s * w, y: y2 + arm * 0.6 }];
      const back = [{ x: s * w, y: y2 + arm * 0.6 }, { x: o, y: y2 }, { x: o, y: y1 * 0.7 }, { x: s * w, y: ht }];
      pts = s < 0 ? [...tip, ...back.slice().reverse().map(p => p), ...tang.slice(), ...side.slice().reverse()] : [...tip, ...side, ...tang, ...back];
      // đảm bảo thứ tự hợp lệ: dựng lại theo chiều kim đồng hồ
      pts = s < 0 ? [...tip, { x: w, y: ht }, { x: w, y: H - 32 }, ...tang.slice(1, -1), { x: -w, y: H - 32 }, { x: -w, y: y2 + arm * 0.6 }, { x: i, y: y2 }, { x: i, y: y1 }, { x: o, y: y1 * 0.75 }, { x: o, y: ht * 0.9 }, { x: -w, y: ht }]
                  : [...tip, { x: w, y: ht }, { x: o, y: ht * 0.9 }, { x: o, y: y1 * 0.75 }, { x: i, y: y1 }, { x: i, y: y2 }, { x: w, y: y2 + arm * 0.6 }, { x: w, y: H - 32 }, ...tang.slice(1, -1), { x: -w, y: H - 32 }, { x: -w, y: ht }];
    } else {
      // thân thon dần lên vai (dao thẳng)
      pts = [...tip, { x: w * 0.55, y: ht * 0.55 }, { x: w, y: ht }, { x: w, y: H - 32 }, ...tang.slice(1, -1), { x: -w, y: H - 32 }, { x: -w, y: ht }, { x: -w * 0.55, y: ht * 0.55 }];
    }
    return pts.map(p => ({ x: p.x, y: p.y + ty }));
  }
  function dieProfile(D) {
    if (D.outline) { const o = []; for (let i = 0; i < D.outline.length; i += 2) o.push({ x: D.outline[i], y: D.outline[i + 1] }); return o; }
    const w = D.width / 2, v = D.v / 2, rd = Math.max(0.3, D.shoulderRadius), h = B.grooveDepth(D), Hd = D.height, half = Math.max(20, D.angle) * Math.PI / 360;
    // vai cối bo R, rãnh V, đáy rãnh thoát, thân, chuôi dưới
    const sh = s => arcPts(s * (v + rd * Math.cos(half) * 0), -rd, rd, s > 0 ? Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 - (Math.PI / 2 - half) : Math.PI / 2 + (Math.PI / 2 - half), 4);
    const relief = Math.min(2.5, v * 0.25);
    const r = [
      { x: -w + 4, y: 0 }, { x: -v - rd, y: 0 }, ...arcPts(-v - rd * 0 , -rd, rd, Math.PI / 2, Math.PI / 2 - (Math.PI / 2 - half) * 1, 4).map(p => ({ x: p.x - rd * 0, y: p.y })),
      { x: -relief, y: -h + relief }, { x: -relief, y: -h - 2 }, { x: relief, y: -h - 2 }, { x: relief, y: -h + relief },
      ...arcPts(v, -rd, rd, Math.PI / 2 + (Math.PI / 2 - half), Math.PI / 2, 4), { x: v + rd, y: 0 }, { x: w - 4, y: 0 }, { x: w, y: -4 },
      { x: w, y: -Hd + 18 }, { x: 10, y: -Hd + 18 }, { x: 10, y: -Hd }, { x: -10, y: -Hd }, { x: -10, y: -Hd + 18 }, { x: -w, y: -Hd + 18 }, { x: -w, y: -4 }];
    // cối khối 4 mặt (MV95): khối vuông vát góc, không có chuôi dưới
    if (/^MV\d/.test(D.name)) { const k = r.findIndex(p => p.x === w && p.y === -4); r.splice(k + 1, r.length - k - 1, { x: w, y: -Hd + 6 }, { x: w - 6, y: -Hd }, { x: -w + 6, y: -Hd }, { x: -w, y: -Hd + 6 }, { x: -w, y: -4 }); }
    return r;
  }
  function build3d(state) {
    if (!V3.renderer || !calc) return;
    const L = calc.L, G = V3.groups, W = cur.part.width, D = L.die, P = L.punch;
    const key = [cur.id, P.name, D.name, M.tableLength, M.columnDistance, M.throatDepth, M.tableHeight, css("--frame")].join("|");
    if (V3.builtFor !== key) { V3.builtFor = key; buildStatic(L); }
    const d = V3.dims, half = d.half;
    clearDeep(G.tool); clearDeep(G.sheet); clearDeep(G.gauge); clearDeep(G.ram);
    G.sheet.rotation.set(0, 0, 0); G.sheet.position.set(0, 0, 0);
    const tip = state.tip, toolLen = Math.min(d.len, Math.ceil((W + 100) / 100) * 100), tz = -toolLen / 2 + (state.toolPos || 0);
    const steel = mat("--steel", { metalness: 0.15, roughness: 0.45 }), hit = mat("--bad"), body = mat("--frame", { roughness: 0.55 }), paint = mat("--paint", { roughness: 0.45 }), dark = mat("--steel2");
    // dao, cối chia đoạn 100–200 mm như bộ dao thật
    const segs = []; { let z = tz, left = toolLen; for (const sz of [200, 100]) while (left >= sz && (sz === 100 || left - sz >= 0)) { if (sz === 200 && left < 300 && left !== 200) break; segs.push([z, z + sz]); z += sz; left -= sz; } if (left > 0) segs.push([z, z + left]); }
    const upperM = mat("--upper", { roughness: 0.5 }), lowerM = mat("--lower", { roughness: 0.5 });
    for (const [z0, z1] of segs) {
      const hitDie = state.hitTags && state.hitTags.has("cối"), hitPunch = state.hitTags && [...state.hitTags].some(t => /dao/.test(t));
      G.tool.add(edges(extrude(dieProfile(D), z1 - z0 - 1.5, z0, hitDie ? hit : lowerM), 0.45));
      G.tool.add(edges(extrude(punchProfile(P, tip), z1 - z0 - 1.5, z0, hitPunch ? hit : upperM), 0.45));
    }
    // dầm trên (chạy theo Y): kẹp dao từng khối có tay gạt, tấm trước trắng, hai đầu đen che xi lanh
    const top = tip + P.height, cw = M.clampWidth / 2, rt = top + M.clampHeight + M.ramHeight, cz = d.col / 2;
    const cblk = mc("#24292e"), lever = mc("#c23b2e");
    for (let z = -half + 40; z < half - 40; z += 170) {
      const z1 = Math.min(z + 160, half - 40);
      G.ram.add(edges(box(-cw, top, cw, top + M.clampHeight, z, z1, cblk), 0.35));
      G.ram.add(box(-cw - 14, top + M.clampHeight * 0.45, -cw, top + M.clampHeight * 0.75, (z + z1) / 2 - 12, (z + z1) / 2 + 12, lever));
    }
    G.ram.add(edges(box(-110, top + M.clampHeight, 60, rt, -half, half, mc(MC.white, { roughness: 0.4 })), 0.25));
    G.ram.add(box(-112, top + M.clampHeight + 30, -110, top + M.clampHeight + 38, -half + 60, half - 60, mc("#9aa3ab")));
    for (const s of [-1, 1]) { const z0 = s > 0 ? cz + 40 - 380 : -cz - 40, z1 = z0 + 380; G.ram.add(edges(box(-330, rt - 330, 150, d.armBot + 10, z0, z1, mc(MC.body)), 0.3)); }
    // cữ sau: 3 ngón thép đen dài (mũi 2 bậc, lỗ tròn, chốt bạc, núm khóa), thanh ngang xanh có ray trượt, trụ R
    if (state.x != null) {
      const fx = state.x, r = state.r, full = V3.view !== "3d" && V3.view !== "ben";
      const fHit = state.hitTags && state.hitTags.has("ngón cữ sau");
      const steel = mc("#3a3f46", { metalness: 0.5, roughness: 0.3 }), steel2 = mc("#26292d", { metalness: 0.45, roughness: 0.4 });
      const silver = mc("#c7ccd1", { metalness: 0.85, roughness: 0.22 }), blue = mc("#2563b8", { metalness: 0.15, roughness: 0.45 }), rubber = mc("#151719", { roughness: 0.8 });
      const rail = mc(MC.rail, { metalness: 0.6, roughness: 0.25 });
      const circle = (x, z, R, n = 20) => Array.from({ length: n }, (_, i) => ({ x: x + R * Math.cos(2 * Math.PI * i / n), z: z + R * Math.sin(2 * Math.PI * i / n) }));
      const fH = M.fingerHeight, sh = M.fingerStepHeight > 0 && M.fingerStepDepth > 0 ? M.fingerStepHeight : fH, sd = M.fingerStepDepth > 0 ? Math.min(M.fingerStepDepth, 60) : 22;
      const FL = 330, bx = fx + FL - 150;   // ngón dài, thanh ngang xanh dưới nửa sau ngón
      const top = r + fH, mid = r + sh, slideY0 = r - 22, railTop = slideY0 - 22;
      // cữ kiểu ngón dài thép đen dạng tấm 2 bậc (mỗi bậc theo cài đặt, mặc định 10 mm): bậc dưới suốt chiều dài, bậc trên lùi sau,
      // lỗ tròn, bàn trượt + núm khóa khía, chốt bạc, xe trượt trên ray thanh ngang xanh
      const fingerAt = z => {
        const m = fHit ? mat("--bad") : steel, g = new THREE.Group();
        // tấm ngón 2 đoạn nối bằng khớp xoay giữa ngón: có khớp mềm thì lúc tôn hất lên, đoạn trước bật lên quanh khớp
        const tip = new THREE.Group(), jx = fx + 150;
        tip.add(edges(topExtrude(chamfer(fx, z - 24, jx - 1, z + 24, 2), [], r, mid, m), 0.5));
        g.add(edges(topExtrude(chamfer(jx, z - 24, fx + FL, z + 24, 2), [], r, mid, m), 0.5));
        if (top > mid + 0.5) {
          tip.add(edges(topExtrude(chamfer(fx + sd, z - 24, jx - 1, z + 24, 2), [circle(fx + 105, z, 9)], mid, top, m), 0.45));
          g.add(edges(topExtrude(chamfer(jx, z - 24, fx + FL, z + 24, 2), [circle(fx + 185, z, 13), circle(fx + 245, z, 13)], mid, top, m), 0.45));
        }
        g.add(cyl(4, r - 1, top + 1, jx - 0.5, z - 25, silver, 12));   // chốt khớp xoay
        if (state.fingerLift) {
          const piv = new THREE.Group(); piv.position.set(jx, top, 0); tip.position.set(-jx, -top, 0); piv.add(tip);
          piv.rotation.z = -0.45; g.add(piv);
        } else g.add(tip);
        // bàn trượt dưới thân + rãnh hai bên
        g.add(edges(box(fx + 140, slideY0, fx + FL - 10, r, z - 32, z + 32, fHit ? m : steel2), 0.4));
        g.add(box(fx + 150, slideY0 + 8, fx + FL - 20, slideY0 + 13, z - 33, z + 33, mc("#0e1012")));
        // xe trượt ôm ray
        g.add(edges(box(bx + 8, railTop, bx + 112, slideY0, z - 30, z + 30, steel2), 0.4));
        // chốt khóa bạc trên mặt
        g.add(cyl(9, top, top + 12, fx + FL - 55, z, silver, 24)); g.add(cyl(5, top + 12, top + 15, fx + FL - 55, z, silver, 20));
        // núm khóa khía nhám ở đuôi
        const kn = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 20, 20), rubber); kn.rotation.z = Math.PI / 2; kn.position.set(fx + FL + 11, (slideY0 + r) / 2, z); g.add(edges(kn, 0.6));
        const kc = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 10, 16), silver); kc.rotation.z = Math.PI / 2; kc.position.set(fx + FL - 3, (slideY0 + r) / 2, z); g.add(kc);
        G.gauge.add(g);
      };
      if (full) {
        // thanh ngang sơn xanh, hai ray trượt bạc trên mặt, nâng hạ theo R ở hai đầu, trục đồng bộ
        G.gauge.add(edges(box(bx - 10, railTop - 95, bx + 130, railTop - 10, -cz + 100, cz - 100, blue), 0.3));
        for (const rx of [bx + 10, bx + 90]) {
          G.gauge.add(edges(box(rx, railTop - 10, rx + 22, railTop, -cz + 110, cz - 110, rail), 0.4));
        }
        G.gauge.add(box(bx + 40, railTop - 10, bx + 72, railTop - 4, -cz + 110, cz - 110, mc("#0e1012")));
        for (const s of [-1, 1]) {
          const zz = s * (cz - 170), yb = -D.height - 108;
          G.gauge.add(edges(box(bx - 20, yb, bx + 140, yb + 30, zz - 60, zz + 60, steel2), 0.3));
          G.gauge.add(edges(box(bx + 15, yb + 30, bx + 105, railTop - 95, zz - 40, zz + 40, steel2), 0.3));
          G.gauge.add(edges(box(bx + 105, railTop - 160, bx + 185, railTop - 70, zz - 45, zz + 45, steel2), 0.3));
        }
        const shf = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, d.col - 340, 12), mc(MC.rail, { metalness: 0.5 })); shf.rotation.x = Math.PI / 2; shf.position.set(bx + 60, -D.height - 60, 0); G.gauge.add(shf);
      }
      fingerAt(-W / 3); fingerAt(0); fingerAt(W / 3);
    }
    if (state.sheet) G.sheet.add(edges(extrude(state.sheet.outline, W, -W / 2, mat("--part", { metalness: 0.05, roughness: 0.5, side: THREE.FrontSide })), 0.6));
    V3.need = true;
  }
  document.querySelectorAll("#vis input").forEach(i => i.onchange = () => { if (V3.groups[i.dataset.g]) { V3.groups[i.dataset.g].visible = i.checked; if (i.dataset.g === "beam") V3.groups.ram.visible = i.checked; V3.need = true; } });

  // trạng thái mặt cắt cho bước i ở tiến độ p (−1..1: âm = dầm đang mở/xuống, chưa chạm)
  function stateAt(i, p, tipOverride) {
    const L = calc.L, c = calc.checks[i]; if (!c) return { tip: 120 };
    const done = new Array(L.part.bends.length).fill(false); for (let k = 0; k < i; k++) done[calc.checks[k].step.bend] = true;
    const s = B.pose(L, done, c.step.bend, c.step.backIsAfter, Math.max(0, p));
    const tip = tipOverride != null ? tipOverride : s.topAtBend;
    const tools = calc.pl.lower().concat(calc.pl.upper(tip), B.finger(M, c.x, c.r));
    const hitTags = new Set(), hitPieces = new Set();
    let fingerLift = false;
    for (const t of tools) for (const pc of s.pieces) if (B.overlap(pc.shape, t, 0.2)) {
      // ngón cữ có khớp mềm: lúc chấn tôn hất lên thì ngón cữ bật lên theo, không tính va chạm
      if (p > 0 && M.fingerHinge && t.tag === "ngón cữ sau") { fingerLift = true; continue; }
      hitTags.add(t.tag); hitPieces.add(pc);
    }
    return { tip, sheet: s, x: c.x, r: c.r, hitTags, hitPieces, tools, fingerLift, toolPos: cur.toolPos || 0 };
  }
  function insetSvg(el, st) {
    if (!st || !st.sheet) { el.innerHTML = ""; return; }
    const pts = st.sheet.outline, b = bbox(pts.concat([{ x: -60, y: -70 }, { x: Math.min(st.x + 60, 700), y: st.tip + 120 }]));
    const W = 220, H = 170, s = Math.min((W - 16) / (b.x1 - b.x0), (H - 16) / (b.y1 - b.y0)), tf = v => [8 + (v.x - b.x0) * s, H - 8 - (v.y - b.y0) * s];
    let o = "";
    for (const t of st.tools) o += `<path d="${pathOf(t.p, tf)}" fill="${st.hitTags.has(t.tag) ? "var(--bad)" : t.tag === "ngón cữ sau" ? "var(--finger)" : "var(--steel)"}" opacity=".85"/>`;
    for (const pc of st.sheet.pieces) o += `<path d="${pathOf(pc.shape.p, tf)}" fill="${st.hitPieces.has(pc) ? "var(--bad)" : "var(--sheet)"}"/>`;
    el.setAttribute("viewBox", `0 0 ${W} ${H}`); el.innerHTML = o;
  }

  // ------------------------------------------------------------ 3. mô hình 3D
  let simT = null, simProg = null;
  function renderModel() {
    attach3d($("modelView"));
    actions([
      { ic: "⚙", t: "Cài đặt chi tiết", fn: openPartSettings },
      { ic: "⟳", t: "Tự tính thứ tự", tip: "Tự tìm thứ tự chấn tránh va chạm (có đổi đầu tì cữ và lật mặt tôn)", fn: () => { recalc(true); renderModel(); header(); } },
      { ic: "☝", t: "Chọn thứ tự trên hình", tip: "Bấm lần lượt các đường chấn trên hình biên dạng", fn: () => { pick = { order: [] }; go("profile"); } },
      ...(calc.checks.some(c => !c.ok) ? [{ ic: "🔎", t: "Tìm dao / cối", tip: "Thử các dao, cối khác để chấn được không va chạm", fn: findTools }] : []),
      { ic: "⏭", t: "Bước kế", fn: () => { sel = (sel + 1) % Math.max(1, calc.checks.length); showStep(); renderSide(); } },
      { ic: simT ? "■" : "▷", t: simT ? "Dừng mô phỏng" : "Chạy mô phỏng", on: !!simT, tip: "Chạy mô phỏng hết các bước ngay trên mô hình 3D, kiểm tra va chạm", fn: () => { if (simT) { stopSim(); renderModel(); } else { tab = "sim"; stopSim(); renderModel(); startSim(); } } },
      "|",
      { ic: "▶", t: "Chạy máy", tip: "Nạp chương trình sang màn Chạy máy", fn: sendToMachine },
    ]);
    document.querySelectorAll("#tabs button").forEach(b => { b.classList.toggle("on", b.dataset.tab === tab); b.onclick = () => { tab = b.dataset.tab; stopSim(); renderModel(); }; });
    renderSide(); showStep();
  }
  function showStep(p = 1) { const st = stateAt(sel, p); build3d(st); insetSvg($("inset"), st); }
  function stepLine(c, i) {
    const L = calc.L, b = L.part.bends[c.step.bend], prev = calc.checks[i - 1];
    const turn = prev ? (prev.flipped !== c.flipped ? "Lật mặt tôn" : prev.step.backIsAfter !== c.step.backIsAfter ? "Quay đầu tôn" : "") : (c.flipped ? "Đặt lật mặt" : "");
    return { name: `Đường ${L.bendName(c.step.bend)} · ${F(b.angle, 1)}°`, turn };
  }
  function renderSide() {
    const body = $("sideBody"), ch = calc.checks, L = calc.L;
    if (tab === "seq") {
      body.innerHTML = `<div class="note ${ch.every(c => c.ok) ? "" : "badn"}">${esc(calc.note)}</div>` + ch.map((c, i) => {
        const s = stepLine(c, i);
        return `<div class="step ${i === sel ? "on" : ""}" data-i="${i}"><span class="n">${i + 1}</span><span><b>${esc(s.name)}</b><br><span class="muted small">X ${F(c.x, 2)} · R ${F(c.r, 1)}${c.support ? " · tì bậc trên" : ""}</span>${s.turn ? `<br><span class="turnb ${/Lật|lật/.test(s.turn) ? "flip" : ""}">${/Lật|lật/.test(s.turn) ? "⟲" : "↻"} ${esc(s.turn)}</span>` : ""}<br><span class="small ${c.ok ? "ok" : "bad"}">${esc(c.summary)}</span></span>
          <span class="acts"><button data-a="up" title="Lên trước">▲</button><button data-a="dn" title="Xuống sau">▼</button><button data-a="flip" class="qd" title="Quay đầu tôn 180°: đầu kia tì cữ sau, mặt tôn giữ nguyên">↻ Quay đầu</button></span></div>`;
      }).join("") + (L.warnings.length ? `<div class="note badn">${esc(L.warnings.join(". "))}</div>` : "");
      body.querySelectorAll(".step").forEach(el => el.onclick = e => {
        const i = +el.dataset.i, a = e.target.dataset && e.target.dataset.a, st = cur.steps;
        if (a === "up" && i > 0) { [st[i - 1], st[i]] = [st[i], st[i - 1]]; sel = i - 1; recalc(false); }
        else if (a === "dn" && i < st.length - 1) { [st[i + 1], st[i]] = [st[i], st[i + 1]]; sel = i + 1; recalc(false); }
        else if (a === "flip") { st[i].backIsAfter = !st[i].backIsAfter; sel = i; recalc(false); }
        else sel = i;
        calc.note = calc.checks.every(c => c.ok) ? "Thứ tự này không va chạm" : "Thứ tự này có bước bị lỗi";
        renderSide(); showStep(); header();
      });
    } else if (tab === "gauge") {
      body.innerHTML = `<div class="muted small">X, R tính từ hình tôn khi tì cữ. Ô chỉnh cộng thêm vào số tính.</div><div class="tblwrap"><table><tr><th>Bước</th><th>X</th><th>R</th><th>Y</th><th>Mở</th><th>Chỉnh X</th><th>Chỉnh R</th><th>Chỉnh Y</th></tr>` +
        ch.map((c, i) => `<tr class="${i === sel ? "on" : ""}"><td>${i + 1}</td><td>${F(c.x, 2)}</td><td>${F(c.r, 2)}</td><td>${F(c.y, 3)}</td><td>${F(c.yOpen, 1)}</td>
          <td><input type="number" step="0.05" data-i="${i}" data-k="xAdjust" value="${cur.steps[i].xAdjust || 0}"></td><td><input type="number" step="0.5" data-i="${i}" data-k="rAdjust" value="${cur.steps[i].rAdjust || 0}"></td><td><input type="number" step="0.01" data-i="${i}" data-k="yAdjust" value="${cur.steps[i].yAdjust || 0}"></td></tr>`).join("") + `</table></div>`;
      body.querySelectorAll("input").forEach(inp => inp.onchange = () => { cur.steps[+inp.dataset.i][inp.dataset.k] = parseFloat(inp.value) || 0; sel = +inp.dataset.i; recalc(false); renderSide(); showStep(); });
    } else if (tab === "tool") {
      const toolLen = Math.min(M.tableLength, Math.ceil((cur.part.width + 100) / 100) * 100);
      body.innerHTML = `<div class="form"><span>Dao</span><b>${esc(L.punch.name)}${cur.part.punchAuto ? " (tự chọn)" : ""}</b><span>Cối</span><b>${esc(L.die.name)}${cur.part.dieAuto ? " (tự chọn)" : ""}</b>
        <span>Dài đoạn dao</span><span class="num">${toolLen} mm</span><span>Lệch tâm bàn</span><input id="tPos" type="number" step="10" value="${cur.toolPos || 0}" title="0 = dao đặt giữa bàn; dương = lệch về Y2"></div>
        <div class="muted small">Lực chấn ${F(L.tonnage, 1)} tấn trên ${F(cur.part.width, 0)} mm (${F(L.tonnage / Math.max(0.001, cur.part.width / 1000), 1)} t/m). Dao chịu ${L.punch.maxLoad} t/m, cối chịu ${L.die.maxLoad} t/m.</div>
        <button class="btn" id="tSet">Đổi dao / cối…</button>`;
      $("tPos").onchange = () => { cur.toolPos = parseFloat($("tPos").value) || 0; save(); showStep(); };
      $("tSet").onclick = openPartSettings;
    } else {
      const res = simRes && simRes.sig === progSig() ? simRes : null;
      body.innerHTML = `<div class="muted small">Chạy lần lượt các bước: đưa cữ, dầm xuống, chấn, mở dầm, kiểm tra va chạm từng bước. Chỗ va chạm tô đỏ.</div>
        <div class="row"><button class="btn pri" id="simGo">${simT ? "■ Dừng" : "▶ Chạy mô phỏng"}</button><label class="small row">Tốc độ <select id="simSpd">${[["0.5", "chậm"], ["1", "vừa"], ["2", "nhanh"], ["4", "rất nhanh"]].map(([v, n]) => `<option value="${v}" ${v === simSpeed ? "selected" : ""}>${n}</option>`).join("")}</select></label></div>
        <div id="simInfo" class="note">Bước ${sel + 1}/${ch.length}</div>
        <div id="simList">${ch.map((c, i) => simRow(i, res)).join("")}</div>`;
      $("simGo").onclick = () => { if (simT) stopSim(); else startSim(); renderSide(); renderModel(); };
      $("simSpd").onchange = () => { simSpeed = $("simSpd").value; };
      body.querySelectorAll(".step[data-i]").forEach(el => el.onclick = () => { if (simT) return; sel = +el.dataset.i; showStep(); renderSide(); });
    }
  }
  // kết quả mô phỏng: từng bước đã chạy qua, va chạm gì
  let simRes = null, simSpeed = "1";
  function simRow(i, res) {
    const c = calc.checks[i], s = stepLine(c, i), r = res && res.steps[i];
    const st = !r ? `<span class="muted small">chưa chạy</span>` : r.hits.length ? `<span class="small bad">✕ chạm ${esc(r.hits.join(", "))}</span>` : `<span class="small ok">✓ không va chạm</span>`;
    return `<div class="step ${i === sel ? "on" : ""}" data-i="${i}"><span class="n">${i + 1}</span><span><b>${esc(s.name)}</b><br>${st}</span></div>`;
  }
  function stopSim() { if (simT) cancelAnimationFrame(simT); simT = null; simProg = null; }
  function simDone() {
    const res = simRes, bad = res.steps.map((r, i) => (r && r.hits.length ? i : -1)).filter(i => i >= 0);
    if (!bad.length) run.passed = progSig();
    renderModel();
    modal(bad.length
      ? `<h2>Mô phỏng: có va chạm</h2><div class="note badn">${bad.map(i => `Bước ${i + 1}: chạm ${esc(res.steps[i].hits.join(", "))}`).join("<br>")}</div><div class="muted small">Đổi thứ tự (tab Thứ tự), đổi dao / cối hoặc sửa kích thước rồi chạy mô phỏng lại.</div>
         <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Đóng</button>${HOST ? `<button class="btn" id="mForce">Vẫn chạy máy</button>` : ""}<button class="btn pri" id="mYes">Xem bước ${bad[0] + 1}</button></div>`
      : `<h2>Mô phỏng: không va chạm ✓</h2><div class="muted">${calc.checks.length} bước chấn chạy hết, không chạm dao, cối, cữ hay thân máy.</div>
         <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Để sau</button><button class="btn pri" id="mYes">Chạy máy ▶</button></div>`);
    $("mNo").onclick = closeModal;
    $("mYes").onclick = () => { closeModal(); if (bad.length) { sel = bad[0]; tab = "seq"; renderModel(); } else sendToMachine(); };
    if ($("mForce")) $("mForce").onclick = () => { closeModal(); hostSend("run", gcodeText(), null, { part: cur.part, steps: calc.checks.map(c => c.step) }); };
  }
  function startSim() {
    const spd = () => parseFloat(simSpeed) || 1;
    simRes = { sig: progSig(), steps: calc.checks.map(() => null) };
    let i = 0, t = 0, last = performance.now();
    const mark = (k, st) => {
      const r = simRes.steps[k] || (simRes.steps[k] = { hits: [] });
      if (st && st.hitTags) for (const h of st.hitTags) if (!r.hits.includes(h)) r.hits.push(h);
      const c = calc.checks[k];
      if (c && !c.ok) for (const p of c.problems) if (!r.hits.includes(p)) r.hits.push(p);
      const row = document.querySelector(`#simList .step[data-i="${k}"]`); if (row) row.outerHTML = simRow(k, simRes);
    };
    const frame = now => {
      const dt = (now - last) / 1000 * spd(); last = now; t += dt;
      const c = calc.checks[i]; if (!c) { stopSim(); renderSide(); return; }
      const top0 = stateAt(i, 0).tip, prev = calc.checks[i - 1];
      const turn = prev ? (prev.flipped !== c.flipped ? (prev.step.backIsAfter === c.step.backIsAfter ? "x" : "z") : prev.step.backIsAfter !== c.step.backIsAfter ? "y" : "") : "";
      const TT = turn ? 1.4 : 0;   // thời gian lật / xoay tôn trước khi đưa cữ
      let st, phase;
      if (t < TT) {
        // lật mặt (quanh trục ngang) hoặc xoay đầu (quanh trục đứng): quay tôn từ tư thế bước trước về tư thế bước này
        st = stateAt(i, 0, c.yOpen); phase = turn === "y" ? "↻ Quay đầu tôn 180°" : "⟲ Lật mặt tôn";
        sel = i; build3d(st); insetSvg($("inset"), st);
        const k = Math.min(1, t / TT), e = k * k * (3 - 2 * k), ang = Math.PI * (1 - e), b = bbox(st.sheet.outline), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2 + 60 * Math.sin(Math.PI * e);
        const G = V3.groups.sheet, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(turn === "x" ? 1 : 0, turn === "y" ? 1 : 0, turn === "z" ? 1 : 0), ang);
        const c3 = new THREE.Vector3(cx, (b.y0 + b.y1) / 2, 0), r3 = c3.clone().applyQuaternion(q);
        G.quaternion.copy(q); G.position.set(c3.x - r3.x, cy - r3.y, c3.z - r3.z); V3.need = true;
        const info = $("simInfo"); if (info) info.innerHTML = `Bước ${i + 1}/${calc.checks.length} · <b>${phase}</b>`;
        return (simT = requestAnimationFrame(frame));
      }
      const u = t - TT;
      if (u < 0.8) { st = stateAt(i, 0, c.yOpen); phase = "Đưa cữ"; }
      else if (u < 1.6) { const k = (u - 0.8) / 0.8; st = stateAt(i, 0, c.yOpen + (top0 - c.yOpen) * k); phase = "Dầm xuống"; }
      else if (u < 3.6) { const k = (u - 1.6) / 2; st = stateAt(i, k); phase = "Chấn"; }
      else if (u < 4.4) { const k = (u - 3.6) / 0.8, s1 = stateAt(i, 1).tip; st = stateAt(i, 1, s1 + (c.yOpen - s1) * k); phase = "Mở dầm"; }
      else { mark(i); i++; t = 0; sel = Math.min(i, calc.checks.length - 1); if (i >= calc.checks.length) { stopSim(); renderSide(); showStep(); simDone(); return; } document.querySelectorAll("#simList .step").forEach(el => el.classList.toggle("on", +el.dataset.i === i)); return (simT = requestAnimationFrame(frame)); }
      sel = i; build3d(st); insetSvg($("inset"), st); mark(i, st);
      const info = $("simInfo"); if (info) info.innerHTML = `Bước ${i + 1}/${calc.checks.length} · ${phase}${st.hitTags.size ? ` · <b class="bad">chạm ${[...st.hitTags].join(", ")}</b>` : ""}`;
      simT = requestAnimationFrame(frame);
    };
    simT = requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------ 4. chạy
  const PHASES = ["Chờ", "Xuống nhanh", "Xuống chậm", "Đang ép", "Nhả", "Mở dầm"];
  let run = { step: 0, phase: 0, auto: false, count: 0, sheet: false, timer: null, waitPedal: true, t: 0 };
  function stopRun() { if (run.timer) cancelAnimationFrame(run.timer); run.timer = null; run.phase = 0; run.test = false; }
  function renderRun() {
    if (!calc.checks.length) { $("runInfo").innerHTML = `<div class="note">Tấm phẳng, không có bước chấn.</div>`; actions([]); return; }
    run.step = Math.min(run.step, calc.checks.length - 1);
    const showSheet = run.sheet;
    $("setupSheet").hidden = !showSheet; $("runView").hidden = showSheet;
    if (!showSheet) attach3d($("runView"));
    actions([
      { ic: "☰", t: showSheet ? "Màn chạy" : "Phiếu gá", fn: () => { run.sheet = !run.sheet; renderRun(); } },
      { ic: "←", t: "Bước trước", dis: !!run.timer, fn: () => { run.step = Math.max(0, run.step - 1); renderRun(); } },
      { ic: "→", t: "Bước sau", dis: !!run.timer, fn: () => { run.step = Math.min(calc.checks.length - 1, run.step + 1); renderRun(); } },
      { ic: "±", t: "Bù góc", fn: openCorr },
      "|",
      { ic: run.timer ? "■" : "▷", t: run.timer ? "Dừng thử" : "Chạy thử", on: !!run.timer, tip: "Mô phỏng chấn hết các bước từ bước 1, kiểm tra va chạm. Không va chạm thì chuyển sang chạy máy", fn: () => { if (run.timer) { stopRun(); renderRun(); } else startTest(); } },
      { ic: "▶", t: "Chạy máy", dis: !!run.timer, tip: "Nạp chương trình sang màn Chạy máy (bo i4s)", fn: sendToMachine },
    ]);
    runInfo();
    if (showSheet) renderSheet(); else { const st = stateAt(run.step, run.phase >= 3 ? 1 : 0, run.phase === 0 ? calc.checks[run.step].yOpen : null); build3d(st); }
  }
  function runInfo() {
    const c = calc.checks[run.step], L = calc.L, b = L.part.bends[c.step.bend], i = run.step, next = calc.checks[i + 1];
    let tip = "";
    if (next) tip = next.flipped !== c.flipped ? "Bước sau: lật mặt tôn" : next.step.backIsAfter !== c.step.backIsAfter ? "Bước sau: quay đầu tôn 180°" : "";
    const y = stepY(i), ydev = cur.corr && cur.corr[i] ? ` (bù ${F(cur.corr[i], 1)}°)` : "";
    $("runInfo").innerHTML = `<div class="row" style="justify-content:space-between"><b>Bước ${i + 1}/${calc.checks.length}</b><span class="pill ${c.ok ? "ok" : "bad"}">${c.ok ? "OK" : "Lỗi"}</span></div>
      <div class="phases">${PHASES.map((p, k) => `<div class="${k === run.phase ? "on" : ""}">${p}</div>`).join("")}</div>
      ${run.test ? `<div class="banner">Đang chạy thử mô phỏng, kiểm tra va chạm…</div>` : run.timer && run.phase === 0 ? `<div class="banner">Đạp bàn đạp để chấn</div>` : ""}
      ${!run.test && run.passed === progSig() ? `<div class="note">Đã chạy thử không va chạm ✓ Bấm <b>Chạy máy</b> để chuyển sang chạy.</div>` : ""}
      ${tip ? `<div class="banner">${tip}</div>` : ""}
      <div class="kv" style="grid-template-columns:auto 1fr">
        <b>Kiểu</b><span>Chấn không khí</span><b>Góc</b><span>${F(b.angle, 1)}°${ydev}</span><b>Đường chấn</b><span>${esc(L.bendName(c.step.bend))}</span>
        <b>Dài chấn</b><span>${F(cur.part.width, 0)} mm</span><b>Dao</b><span>${esc(L.punch.name)}</span><b>Cối</b><span>${esc(L.die.name)}</span>
        <b>Cữ X</b><span>${F(c.x, 2)}</span><b>Cữ R</b><span>${F(c.r, 2)}${c.support ? " (tì bậc trên, bậc dưới đỡ phôi)" : ""}</span><b>Chặn Y1</b><span>${F(y, 3)}</span><b>Chặn Y2</b><span>${F(y + M.y2Offset, 3)}</span>
        <b>Độ mở</b><span>${F(c.yOpen, 1)}</span><b>Lực</b><span>${F(c.tonnage, 1)} t</span></div>
      ${c.ok ? "" : `<div class="note badn">${esc(c.summary)}</div>`}
      <div class="switch"><div class="seg"><button id="mSemi" class="${run.auto ? "" : "on"}">Bán tự động</button><button id="mAuto" class="${run.auto ? "on" : ""}">Tự động</button></div></div>
      <div class="muted small">Bán tự động: dừng sau mỗi bước. Tự động: chạy hết các bước, mỗi bước vẫn chờ bàn đạp.</div>
      <div class="row"><span>Đếm chi tiết</span><span class="big">${run.count}</span><button class="btn" id="cntReset">Về 0</button></div>
      ${run.timer && !run.test && run.phase === 0 ? `<button class="btn pri" id="pedal" style="padding:14px">Đạp bàn đạp (phím cách)</button>` : ""}
      <details><summary class="small">G-code gửi xuống bo i4s</summary><pre>${esc(gcodeText().join("\n"))}</pre></details>`;
    $("mSemi").onclick = () => { run.auto = false; runInfo(); };
    $("mAuto").onclick = () => { run.auto = true; runInfo(); };
    $("cntReset").onclick = () => { run.count = 0; runInfo(); };
    if ($("pedal")) $("pedal").onclick = pedal;
  }
  function gcodeText() {
    const ch = calc.checks.map((c, i) => Object.assign({}, c, { y: stepY(i) }));
    return B.gcode(Object.assign({}, cur.part, { name: cur.name }), calc.L, M, ch, 1);
  }
  function openCorr() {
    const ch = calc.checks;
    modal(`<h2>Bù góc từng bước</h2><div class="muted small">Đo góc thực tế sau khi chấn. Góc ra to hơn bản vẽ thì nhập số dương để ép sâu hơn.</div>
      <div class="tblwrap"><table><tr><th>Bước</th><th>Góc vẽ</th><th>Bù (°)</th><th>Y1 mới</th></tr>${ch.map((c, i) => `<tr><td>${i + 1}</td><td>${F(calc.L.part.bends[c.step.bend].angle, 1)}°</td><td><input type="number" step="0.1" data-i="${i}" value="${(cur.corr && cur.corr[i]) || 0}"></td><td class="num" id="cy${i}">${F(stepY(i), 3)}</td></tr>`).join("")}</table></div>
      <div class="row" style="justify-content:flex-end"><button class="btn pri" id="mYes">Xong</button></div>`);
    $("modal").querySelectorAll("input").forEach(inp => inp.oninput = () => { cur.corr = cur.corr || {}; cur.corr[+inp.dataset.i] = parseFloat(inp.value) || 0; $("cy" + inp.dataset.i).textContent = F(stepY(+inp.dataset.i), 3); save(); });
    $("mYes").onclick = () => { closeModal(); renderRun(); };
  }
  function pedal() { if (run.timer && run.phase === 0) { run.waitPedal = false; run.t = 0; } }
  document.addEventListener("keydown", e => { if (screen === "run" && e.code === "Space" && run.timer && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); pedal(); } });
  function startRun() {
    run.sheet = false; run.phase = 0; run.waitPedal = !run.test; run.t = 0;
    let last = performance.now();
    const frame = now => {
      const dt = (now - last) / 1000; last = now;
      const i = run.step, c = calc.checks[i];
      const top0 = stateAt(i, 0).tip, mute = c.yMute, s1 = stateAt(i, 1).tip;
      const prevPhase = run.phase;
      let st;
      if (run.waitPedal) { run.phase = 0; st = stateAt(i, 0, c.yOpen); }
      else {
        run.t += dt; const t = run.t, tf = 0.6, ts = 0.6, tb = M.pressTime, th = M.dwell + 0.2, to = 0.9;
        if (t < tf) { run.phase = 1; st = stateAt(i, 0, c.yOpen + (mute - c.yOpen) * (t / tf)); }
        else if (t < tf + ts) { run.phase = 2; st = stateAt(i, 0, mute + (top0 - mute) * ((t - tf) / ts)); }
        else if (t < tf + ts + tb) { run.phase = 3; st = stateAt(i, (t - tf - ts) / tb); }
        else if (t < tf + ts + tb + th) { run.phase = 4; st = stateAt(i, 1); }
        else if (t < tf + ts + tb + th + to) { run.phase = 5; st = stateAt(i, 1, s1 + (c.yOpen - s1) * ((t - tf - ts - tb - th) / to)); }
        else {
          // xong một bước
          const lastStep = i === calc.checks.length - 1;
          if (run.test) {
            if (lastStep) { run.test = false; stopRun(); testDone(); return; }
            run.step++; run.t = 0; run.phase = 0; renderRun(); run.timer = requestAnimationFrame(frame); return;
          }
          if (lastStep) { run.count++; run.step = 0; } else run.step++;
          run.waitPedal = true; run.t = 0; run.phase = 0;
          if (!run.auto || lastStep && !run.auto) { stopRun(); renderRun(); return; }
          renderRun();
          run.timer = requestAnimationFrame(frame); return;
        }
      }
      if (run.test && st.hitTags && st.hitTags.size) run.hits.add(i);
      if (!run.sheet) build3d(st);
      if (prevPhase !== run.phase) runInfo();
      run.timer = requestAnimationFrame(frame);
    };
    run.timer = requestAnimationFrame(frame);
    renderRun();
  }
  // chạy thử: mô phỏng liền hết các bước (không chờ bàn đạp), ghi lại bước va chạm
  const progSig = () => cur ? JSON.stringify([cur.id, gcodeText()]) : "";
  function startTest() {
    if (!calc.checks.length) return;
    stopRun(); run.test = true; run.hits = new Set(); run.step = 0; run.autoPrev = run.auto; run.auto = true; run.passed = null;
    startRun();
  }
  function testDone() {
    run.auto = !!run.autoPrev; run.step = 0;
    calc.checks.forEach((c, i) => { if (!c.ok) run.hits.add(i); });
    const bad = [...run.hits].sort((a, b) => a - b);
    if (!bad.length) run.passed = progSig();
    renderRun();
    modal(bad.length
      ? `<h2>Chạy thử: có va chạm</h2><div class="note badn">Va chạm hoặc lỗi ở bước ${bad.map(i => i + 1).join(", ")}. Sửa thứ tự chấn, đổi dao / cối rồi chạy thử lại.</div>
         <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Đóng</button><button class="btn pri" id="mYes">Xem bước ${bad[0] + 1}</button></div>`
      : `<h2>Chạy thử: không va chạm ✓</h2><div class="muted">${calc.checks.length} bước chấn chạy hết, không chạm dao, cối, cữ hay thân máy.</div>
         ${HOST ? "" : `<div class="note">Chuyển sang chạy máy chỉ có trong bản cài trên máy chấn.</div>`}
         <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Để sau</button>${HOST ? `<button class="btn pri" id="mYes">Chuyển sang chạy máy ▶</button>` : ""}</div>`);
    $("mNo").onclick = closeModal;
    if ($("mYes")) $("mYes").onclick = () => { closeModal(); if (bad.length) { run.step = bad[0]; renderRun(); } else toMachine(); };
  }
  // nạp chương trình sang màn Chạy máy: chỉ khi mọi bước đã kiểm tra không va chạm
  function sendToMachine() {
    if (!cur || !calc) return;
    if (!calc.checks.length) { modal(`<h2>Chạy máy</h2><div class="muted">Tấm phẳng, không có bước chấn.</div><div class="row" style="justify-content:flex-end"><button class="btn pri" id="mNo">Đóng</button></div>`); $("mNo").onclick = closeModal; return; }
    const bad = calc.checks.map((c, i) => c.ok ? -1 : i).filter(i => i >= 0);
    if (bad.length) {
      modal(`<h2>Chưa chạy máy được</h2><div class="note badn">Bước ${bad.map(i => i + 1).join(", ")} còn va chạm hoặc lỗi:<br>${bad.slice(0, 4).map(i => `B${i + 1}: ${esc(calc.checks[i].summary)}`).join("<br>")}</div>
        <div class="muted small">Sửa thứ tự chấn, đổi dao / cối hoặc sửa kích thước.</div>
        <div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Đóng</button>${HOST ? `<button class="btn" id="mForce" title="Anh tự chịu trách nhiệm kiểm tra các bước còn lỗi khi chạy">Vẫn chạy máy</button>` : ""}<button class="btn pri" id="mYes">Xem bước ${bad[0] + 1}</button></div>`);
      $("mNo").onclick = closeModal; $("mYes").onclick = () => { closeModal(); sel = bad[0]; tab = "seq"; go("model"); };
      if ($("mForce")) $("mForce").onclick = () => { closeModal(); hostSend("run", gcodeText(), null, { part: cur.part, steps: calc.checks.map(c => c.step) }); };
      return;
    }
    if (!HOST) { modal(`<h2>Chạy máy</h2><div class="muted">Không va chạm ✓. Nạp sang máy chỉ có trong bản cài trên máy chấn.</div><div class="row" style="justify-content:flex-end"><button class="btn pri" id="mNo">Đóng</button></div>`); $("mNo").onclick = closeModal; return; }
    hostSend("run", gcodeText(), null, { part: cur.part, steps: calc.checks.map(c => c.step) });
  }
  const toMachine = sendToMachine;
  function renderSheet() {
    const L = calc.L, P = cur.part, f = B.finished(L), b = bbox(f.outline);
    const flat = `<svg viewBox="0 0 320 120"><rect x="10" y="30" width="300" height="60" fill="var(--sheet)" opacity=".85"/>${L.bendLines.map((x, j) => `<line x1="${10 + x / L.flatLength * 300}" x2="${10 + x / L.flatLength * 300}" y1="26" y2="94" stroke="var(--fg)" stroke-dasharray="3 3"/><text x="${10 + x / L.flatLength * 300}" y="20" text-anchor="middle" font-size="9" fill="var(--fg)">${F(x, 1)}</text>`).join("")}<text x="160" y="110" text-anchor="middle" font-size="10" fill="var(--muted)">Phôi ${F(P.width, 0)} × ${F(L.flatLength, 2)} mm</text></svg>`;
    const toolLen = Math.min(M.tableLength, Math.ceil((P.width + 100) / 100) * 100), sx = 300 / M.tableLength, cx = 160 + (cur.toolPos || 0) * sx;
    const bed = `<svg viewBox="0 0 320 120"><rect x="10" y="70" width="300" height="24" fill="var(--paint)"/><rect x="${cx - toolLen * sx / 2}" y="54" width="${toolLen * sx}" height="16" fill="var(--steel)"/><rect x="${cx - toolLen * sx / 2}" y="26" width="${toolLen * sx}" height="18" fill="var(--steel)"/>
      <text x="160" y="110" text-anchor="middle" font-size="10" fill="var(--muted)">Dao, cối dài ${toolLen} mm, tâm ${cur.toolPos ? "lệch " + cur.toolPos + " mm" : "giữa bàn"}</text><text x="12" y="18" font-size="10" fill="var(--fg)">Y1</text><text x="300" y="18" font-size="10" fill="var(--fg)" text-anchor="end">Y2</text></svg>`;
    $("setupSheet").innerHTML = `<div><h2>Phiếu gá</h2><div class="kv" style="grid-template-columns:auto 1fr;margin-top:8px"><b>Chương trình</b><span>${esc(cur.name)}</span><b>Vật liệu</b><span>${esc(L.material.name)}</span><b>Độ dày</b><span>${F(P.thickness, 2)} mm</span>
      <b>Phôi</b><span>${F(P.width, 0)} × ${F(L.flatLength, 2)} mm</span><b>Chi tiết</b><span>${F(P.width, 0)} × ${F(b.x1 - b.x0, 1)} × ${F(b.y1 - b.y0, 1)} mm</span><b>Số bước</b><span>${calc.checks.length}</span><b>Lực</b><span>${F(L.tonnage, 1)} t</span></div></div>
      <div><h2>Dao và cối</h2><div class="kv" style="grid-template-columns:auto 1fr;margin-top:8px"><b>Dao</b><span>${esc(L.punch.name)}</span><b>Mũi dao</b><span>R${L.punch.tipRadius}, ${L.punch.tipAngle}°</span><b>Cối</b><span>${esc(L.die.name)}</span><b>V cối</b><span>${L.die.v} mm</span></div></div>
      <div><div class="muted small">Gá dao trên bàn</div>${bed}</div><div><div class="muted small">Đường chấn trên phôi (tính từ đầu cạnh 1)</div>${flat}</div>`;
  }

  // ------------------------------------------------------------ nhập tay (bảng bước kiểu bộ điều khiển số)
  let mSel = 0;
  const mBlank = () => ({ angle: 90, outer: 50, r: 0, x: 0, y: 0, len: 0, count: 1, hold: -1, delay: 0, open: 0, yadj: 0, c1: 0, c2: 0, cx: 0, arc: 0, hits: 0, note: "" });
  function mFromPlan() {
    return calc.checks.map((c, i) => { const b = calc.L.part.bends[c.step.bend]; return Object.assign(mBlank(), { angle: b.angle, outer: 0, x: +F(c.x, 2), r: +F(c.r, 2), note: `đường ${calc.L.bendName(c.step.bend)}` }); });
  }
  function mStepX(s, L) {
    if (s.outer <= 0 || s.angle <= 0) return s.x + s.cx;
    const dev = (180 - Math.min(179.9, Math.max(20, s.angle))) * Math.PI / 180, half = Math.tan(Math.min(dev, 170 * Math.PI / 180) / 2);
    if (s.arc > 0) return s.outer - (s.arc + L.T) * half + s.cx;
    const r = Math.max(L.punch.tipRadius, L.die.v * L.material.radiusFactor);
    return s.outer - (r + L.T) * half + dev * (r + L.material.k * L.T) / 2 + s.cx;
  }
  const mYDev = (dev, corr, L) => B.tipY(L.die, L.punch.tipRadius, L.T, Math.min(170, Math.max(0, dev + L.material.springback * dev / 90 + corr)));
  function mStrokes(L) {
    const out = [], P = cur.part;
    (cur.manual || []).forEach((s, i) => {
      const open = L.T + (s.open > 0 ? s.open : M.openGap), hold = s.hold >= 0 ? s.hold : M.dwell, len = s.len > 0 ? s.len : P.width, ton = B.tonnage(L.material.tensile, L.T, len, L.die.v);
      if (s.arc > 0 && s.angle > 0) {
        const dev = 180 - Math.min(179.9, Math.max(20, s.angle)), arcLen = dev * Math.PI / 180 * (s.arc + L.material.k * L.T), n = s.hits > 1 ? s.hits : B.autoHits(dev, arcLen, L.die.v), x0 = mStepX(s, L);
        for (let k = 0; k < n; k++) out.push({ step: i, x: x0 + k * arcLen / n, r: s.r, y1: mYDev(dev / n, s.c1 / n, L) + s.yadj, y2: mYDev(dev / n, s.c2 / n, L) + s.yadj, yo: open, hold, delay: k ? 0 : s.delay, ton, label: `cung R${s.arc} ${s.angle}°, nhát ${k + 1}/${n}` });
        return;
      }
      const x = mStepX(s, L); let a1, a2;
      if (s.angle > 0) { const dev = 180 - Math.min(179.9, Math.max(20, s.angle)); a1 = mYDev(dev, s.c1, L) + s.yadj; a2 = mYDev(dev, s.c2, L) + s.yadj; } else { a1 = a2 = s.y + s.yadj; }
      const c = Math.max(1, s.count | 0);
      for (let k = 0; k < c; k++) out.push({ step: i, x, r: s.r, y1: a1, y2: a2, yo: Math.max(open, Math.max(a1, a2) + 5), hold, delay: k ? 0 : s.delay, ton, label: (s.angle > 0 ? `${s.angle}°` : `Y${F(a1, 3)}`) + (c > 1 ? `, lần ${k + 1}/${c}` : "") });
    });
    return out;
  }
  function mGcode(L, st) {
    const g = [`(MachTech Chấn - nhập tay - ${cur.name.replace(/[()]/g, "")})`, `(Tôn ${F(L.T, 3)} mm ${L.material.name.replace(/[()]/g, "")}, dao ${L.punch.name}, cối ${L.die.name})`, "G21 G90 G94"];
    if (M.hydraulic && M.inTop > 0) g.push(`M66 P${M.inTop} L3 Q1 (dầm phải ở trên)`);
    st.forEach((s, k) => { const n = cur.manual[s.step].note; g.push(`(Bước ${k + 1}: dòng ${s.step + 1}, ${s.label}${n ? " - " + n.replace(/[()]/g, "") : ""})`); B.stroke(g, M, s.x, s.r, s.y1, s.yo, L.T + M.muteGap, s.y2, s.hold, s.delay); });
    g.push("M30"); return g;
  }
  const MF = [["angle", "Góc chấn (°)", "Góc trong sau khi chấn. 0 = nhập Y tay."], ["outer", "Cạnh ngoài (mm)", "Từ mép tôn chạm cữ tới đỉnh góc. Tự trừ phần lùi để ra X. 0 = nhập X tay."], ["r", "R cữ (mm)", "Độ cao ngón cữ sau."], ["x", "X tay (mm)", "Dùng khi Cạnh ngoài = 0."], ["y", "Y tay (mm)", "Dùng khi Góc = 0."]];
  const MX = [["len", "Dài chấn bước", "0 = dài chấn của chương trình"], ["count", "Lặp", "Số lần ép giống nhau"], ["hold", "Giữ (s)", "-1 = theo máy"], ["delay", "Trễ (s)", "Chờ trước bàn đạp"], ["open", "Độ mở (mm)", "0 = theo máy"], ["yadj", "Chỉnh Y (mm)", "Âm = ép sâu hơn"], ["c1", "Bù góc Y1 (°)", "Góc to hơn bản vẽ thì nhập dương"], ["c2", "Bù góc Y2 (°)", "Như Y1 cho bên Y2"], ["cx", "Bù X (mm)", ""], ["arc", "Cung R (mm)", "0 = góc thường"], ["hits", "Số nhát cung", "0 = tự tính"]];
  function renderManual() {
    if (!cur.manual || !cur.manual.length) cur.manual = calc.checks.length ? mFromPlan() : [mBlank()];
    mSel = Math.min(mSel, cur.manual.length - 1);
    const P = cur.part, L = calc.L, s = cur.manual[mSel];
    const opt = (list, v) => list.map(x => `<option ${x.name === v ? "selected" : ""}>${esc(x.name)}</option>`).join("");
    actions([
      { ic: "＋", t: "Thêm bước", fn: () => { cur.manual.splice(mSel + 1, 0, Object.assign({}, s, { note: "" })); mSel++; save(); renderManual(); } },
      { ic: "✕", t: "Xoá bước", dis: cur.manual.length < 2, fn: () => { cur.manual.splice(mSel, 1); mSel = Math.max(0, mSel - 1); save(); renderManual(); } },
      { ic: "⇩", t: "Lấy từ bản vẽ", tip: "Chép thứ tự chấn tự động sang bảng nhập tay", fn: () => { cur.manual = mFromPlan(); mSel = 0; save(); renderManual(); } },
      "|",
      { ic: "⧉", t: "Chép G-code", fn: () => { const t = mGcode(L, mStrokes(L)).join("\n"); navigator.clipboard?.writeText(t).catch(() => { }); } },
      ...(HOST ? [{ ic: "▶", t: "Chạy máy", tip: "Chuyển bảng nhập tay sang màn Chạy máy (bo i4s)", fn: () => hostSend("run", mGcode(L, mStrokes(L))) }] : []),
    ]);
    const st = mStrokes(L), mine = st.filter(k => k.step === mSel), k0 = mine[0];
    const warn = [];
    if (s.angle > 0 && s.outer > 0 && !(s.arc > 0)) { const mf = B.minFlange(L.die, 180 - s.angle); if (s.outer < mf) warn.push(`Cạnh ngoài ${s.outer} mm ngắn hơn ${F(mf, 1)} mm: tôn lọt rãnh cối V${L.die.v}.`); }
    if (s.angle > 0 && s.angle < L.punch.tipAngle - 0.5) warn.push(`Góc ${s.angle}° nhỏ hơn góc mũi dao ${L.punch.tipAngle}°: chọn dao nhọn hơn.`);
    const rv = B.recommendedV(L.T); if (Math.abs(L.die.v - rv) / rv > 0.35) warn.push(`Tôn ${L.T} mm nên dùng cối khoảng V${F(rv, 1)}.`);
    mine.forEach(k => { if (k.x < M.xMin || k.x > M.xMax) warn.push(`X ${F(k.x, 2)} ngoài hành trình cữ.`); if (Math.min(k.y1, k.y2) < M.yMin) warn.push(`Y thấp hơn giới hạn ${M.yMin}.`); });
    if (k0 && k0.ton > M.maxTonnage) warn.push(`Lực ${F(k0.ton, 1)} t vượt máy.`);
    $("manBody").innerHTML = `
      <div class="mhdr">
        <label>Vật liệu<select id="mMat">${opt(M.materials, P.material)}</select></label>
        <label>Độ dày tôn (mm)<input id="mT" type="number" step="0.1" value="${P.thickness}"></label>
        <label>Dao<select id="mPunch">${opt(M.punches, L.punch.name)}</select></label>
        <label>Cối<div class="row" style="flex-wrap:nowrap"><select id="mDie" style="flex:1">${opt(M.dies, L.die.name)}</select><button class="btn" id="mV" title="Chọn V theo độ dày (8T/9T/10T/12T)">Chọn V</button></div></label>
        <label>Dài chấn (mm)<input id="mW" type="number" value="${P.width}"></label>
      </div>
      ${toolPics(L.punch, L.die)}
      <div class="mgrid">
        <div class="mcol"><div class="row" style="justify-content:space-between"><button class="btn" id="mPrev">◀</button><b class="num" style="font-size:18px">${mSel + 1}/${cur.manual.length}</b><button class="btn" id="mNext">▶</button></div>
          ${cur.manual.map((x, i) => `<button class="mstep ${i === mSel ? "on" : ""}" data-i="${i}"><span>${i + 1}. ${x.angle > 0 ? x.angle + "°" : "Y tay"}${x.arc > 0 ? " R" + x.arc : ""}</span><span class="num">${x.outer > 0 && x.angle > 0 ? x.outer : "X" + x.x}</span></button>`).join("")}</div>
        <div class="mcol">
          <div class="mbig">${MF.map(([k, t, tip]) => `<label title="${esc(tip)}">${t} ⓘ<input type="number" step="any" data-k="${k}" value="${s[k]}"></label>`).join("")}</div>
          <div class="tg"><div><b>Y1</b><span>${k0 ? F(k0.y1, 3) : "–"}</span></div><div><b>Y2</b><span>${k0 ? F(k0.y2, 3) : "–"}</span></div><div><b>X</b><span>${k0 ? F(k0.x, 2) : "–"}</span></div><div><b>R</b><span>${k0 ? F(k0.r, 2) : "–"}</span></div><div><b>Lực (t)</b><span>${k0 ? F(k0.ton, 1) : "–"}</span></div></div>
          ${(warn.length ? warn : ["Bước này không có cảnh báo."]).map(w => `<div class="note ${warn.length ? "badn" : ""}">${esc(w)}</div>`).join("")}
        </div>
        <div class="mcol mf">${MX.map(([k, t, tip]) => `<label title="${esc(tip)}">${t}${tip ? " ⓘ" : ""}<input type="number" step="any" data-k="${k}" value="${s[k]}"></label>`).join("")}<label style="grid-column:1/-1">Ghi chú<input data-k="note" value="${esc(s.note)}"></label></div>
      </div>
      <div class="mcol"><b>Các lần ép (${st.length})</b><div class="tblwrap"><table><tr><th>Lần</th><th>Bước</th><th>Nội dung</th><th>X</th><th>R</th><th>Y1</th><th>Y2</th><th>Giữ</th><th>Trễ</th><th>Lực</th></tr>${st.map((k, i) => `<tr style="${k.step === mSel ? "font-weight:600" : ""}"><td>${i + 1}</td><td>${k.step + 1}</td><td style="text-align:left">${esc(k.label)}</td><td>${F(k.x, 2)}</td><td>${F(k.r, 2)}</td><td>${F(k.y1, 3)}</td><td>${F(k.y2, 3)}</td><td>${F(k.hold, 2)}</td><td>${F(k.delay, 2)}</td><td>${F(k.ton, 1)}</td></tr>`).join("")}</table></div>
        <details><summary class="small">G-code gửi xuống bo i4s</summary><pre>${esc(mGcode(L, st).join("\n"))}</pre></details></div>`;
    // chọn dao / cối / vật liệu: khoá lại (không tự chọn nữa)
    const setTool = () => { P.material = $("mMat").value; P.thickness = +$("mT").value || P.thickness; P.punch = $("mPunch").value; P.punchAuto = false; P.die = $("mDie").value; P.dieAuto = false; P.width = +$("mW").value || P.width; cur.steps = null; recalc(true); header(); renderManual(); };
    ["mMat", "mPunch", "mDie"].forEach(id => $(id).onchange = setTool);
    ["mT", "mW"].forEach(id => $(id).onchange = setTool);
    $("mV").onclick = () => { const want = B.recommendedV(+$("mT").value || P.thickness); let bd = M.dies[0]; for (const d of M.dies) if (Math.abs(d.v - want) < Math.abs(bd.v - want)) bd = d; $("mDie").value = bd.name; setTool(); };
    $("mPrev").onclick = () => { mSel = Math.max(0, mSel - 1); renderManual(); };
    $("mNext").onclick = () => { mSel = Math.min(cur.manual.length - 1, mSel + 1); renderManual(); };
    $("manBody").querySelectorAll(".mstep").forEach(b => b.onclick = () => { mSel = +b.dataset.i; renderManual(); });
    $("manBody").querySelectorAll("input[data-k]").forEach(inp => inp.onchange = () => { const k = inp.dataset.k; s[k] = k === "note" ? inp.value : parseFloat(inp.value) || 0; save(); const id = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null; renderManual(); if (id) { const el = $("manBody").querySelector(`input[data-k=${id}]`); if (el) el.focus(); } });
  }

  // ------------------------------------------------------------ 5. cài đặt máy
  function renderSettings() {
    actions([{ ic: "↶", t: "Mặc định", fn: () => { M = B.defaultMachine(); if (lastHost) applyHost(lastHost, false); save(); if (cur) recalc(false); renderSettings(); } }]);
    const f = (k, t, step = 1) => `<span>${t}</span><input type="number" step="${step}" data-k="${k}" value="${M[k]}">`;
    $("settingsBody").innerHTML = `
      <fieldset><legend>Máy</legend><div class="form">${f("tableLength", "Dài bàn (mm)")}${f("maxTonnage", "Lực tối đa (t)")}${f("xMin", "X nhỏ nhất")}${f("xMax", "X lớn nhất")}${f("rMax", "R lớn nhất")}${f("yMin", "Y thấp nhất", 0.1)}${f("yMax", "Y cao nhất")}</div></fieldset>
      <fieldset><legend>Kích thước khung (vẽ 3D)</legend><div class="form">${f("columnDistance", "Khoảng cách hai thân (mm)")}${f("throatDepth", "Họng sâu (mm)")}${f("tableHeight", "Mặt cối tới sàn (mm)")}${f("ramHeight", "Cao dầm trên (mm)")}${f("bedHeight", "Cao bàn dưới (mm)")}</div></fieldset>
      <fieldset><legend>Dầm thủy lực</legend><div class="form"><span>Kiểu dầm</span><select data-k="hydraulic"><option value="1" ${M.hydraulic ? "selected" : ""}>Thủy lực, chặn vít me Y1/Y2</option><option value="0" ${M.hydraulic ? "" : "selected"}>Servo chạy thẳng</option></select>
        ${f("outDown", "Output dầm xuống")}${f("outUp", "Output dầm lên")}${f("outSlow", "Output nén chậm (0 = không)")}${f("inTop", "Input công tắc trên")}${f("inMid", "Input công tắc giữa")}${f("inBottom", "Input công tắc dưới")}${f("pedalInput", "Input bàn đạp")}${f("pressTime", "Thời gian nén (s)", 0.1)}${f("dwell", "Giữ ở đáy (s)", 0.1)}</div></fieldset>
      <fieldset><legend>Chạy</legend><div class="form">${f("openGap", "Độ mở trên tôn (mm)")}${f("muteGap", "Điểm đổi tốc độ (mm)")}${f("y2Offset", "Chênh Y2 so với Y1", 0.01)}${f("xRetract", "Lùi cữ khi ép (mm)")}</div></fieldset>
      <fieldset><legend>Dao, cối, vật liệu</legend>${hostTools
        ? `<div class="row" style="align-items:center;gap:8px"><span class="muted small" style="flex:1">Theo Cài đặt của phần mềm (${M.punches.length} dao, ${M.dies.length} cối). Sửa xong bấm Lưu, ở đây tự cập nhật.</span><button class="btn" id="hostPunch">Sửa dao</button><button class="btn" id="hostDie">Sửa cối</button></div>`
        : `<div class="muted small">Bản web dùng bảng có sẵn. Bản cài trên máy sửa được đầy đủ.</div>`}
        <div class="tblwrap"><table><tr><th>Dao</th><th>Kiểu</th><th>Cao</th><th>Góc mũi</th><th>Hình</th></tr>${M.punches.map(d => `<tr><td>${esc(d.name)}</td><td>${d.kind === "goose" ? "Cổ ngỗng" : "Thẳng"}</td><td>${d.height}</td><td>${d.tipAngle}°</td><td>${d.outline ? "Bản vẽ" : "Thông số"}</td></tr>`).join("")}</table></div>
        <div class="tblwrap"><table><tr><th>Cối</th><th>V</th><th>Góc</th><th>R vai</th><th>Hình</th></tr>${M.dies.map(d => `<tr><td>${esc(d.name)}</td><td>${d.v}</td><td>${d.angle}</td><td>${d.shoulderRadius}</td><td>${d.outline ? "Bản vẽ" : "Thông số"}</td></tr>`).join("")}</table></div>
        <div class="tblwrap"><table><tr><th>Vật liệu</th><th>Rm</th><th>K</th><th>Bật lại</th></tr>${M.materials.map(d => `<tr><td>${esc(d.name)}</td><td>${d.tensile}</td><td>${d.k}</td><td>${d.springback}°</td></tr>`).join("")}</table></div></fieldset>`;
    if (hostTools) { $("hostPunch").onclick = () => HOST.postMessage({ type: "openSettings", tab: "punch" }); $("hostDie").onclick = () => HOST.postMessage({ type: "openSettings", tab: "die" }); }
    $("settingsBody").querySelectorAll("[data-k]").forEach(el => el.onchange = () => { const k = el.dataset.k; M[k] = k === "hydraulic" ? el.value === "1" : parseFloat(el.value) || 0; save(); if (cur) recalc(false); V3.builtFor = null; });
  }

  // ------------------------------------------------------------ Tủ điện: mẫu tiêu chuẩn, tách tấm, trải phẳng, lỗ / thông gió / quạt, xuất DXF cắt CNC, tạo chương trình chấn
  const CAB_STORE = "machtech-chan-tu-dien";
  // mẫu tủ điện tiêu chuẩn (Rộng × Cao × Sâu, dày) + lỗ thường dùng
  const CAB_STD = [
    { n: "Tủ nhỏ 200×300×150", W: 200, H: 300, D: 150, T: 1.0, plate: true, feats: [{ p: "day", t: "tron", d: 20.5 }] },
    { n: "Tủ 300×400×200", W: 300, H: 400, D: 200, T: 1.0, feats: [{ p: "day", t: "tron", d: 25.5, x: -60 }, { p: "day", t: "tron", d: 25.5, x: 60 }] },
    { n: "Tủ 400×600×200", W: 400, H: 600, D: 200, T: 1.2, feats: [{ p: "day", t: "ovan", L: 120, w: 40, rot: 0 }, { p: "than", f: 0, t: "thonggio", L: 60, w: 5, rot: 90, nx: 6, ny: 2, px: 12, py: 80, y: 80 }, { p: "than", f: 2, t: "thonggio", L: 60, w: 5, rot: 90, nx: 6, ny: 2, px: 12, py: 80, y: 80 }] },
    { n: "Tủ 500×700×250", W: 500, H: 700, D: 250, T: 1.2, feats: [{ p: "day", t: "chunhat", w: 200, h: 80, r: 10 }, { p: "than", f: 0, t: "quat", size: 120, y: 520 }, { p: "than", f: 2, t: "thonggio", L: 60, w: 5, rot: 90, nx: 8, ny: 2, px: 12, py: 80, y: 120 }] },
    { n: "Tủ 600×800×250", W: 600, H: 800, D: 250, T: 1.2, feats: [{ p: "day", t: "chunhat", w: 300, h: 100, r: 10 }, { p: "than", f: 0, t: "quat", size: 120, y: 620 }, { p: "than", f: 2, t: "thonggio", L: 60, w: 5, rot: 90, nx: 8, ny: 2, px: 12, py: 80, y: 140 }] },
    { n: "Tủ 600×1000×300", W: 600, H: 1000, D: 300, T: 1.5, feats: [{ p: "day", t: "chunhat", w: 350, h: 120, r: 10 }, { p: "than", f: 0, t: "quat", size: 150, y: 800 }, { p: "than", f: 2, t: "luoi", d: 5, w: 160, h: 160, pitch: 8, y: 180 }] },
    { n: "Tủ đứng 800×1600×400", W: 800, H: 1600, D: 400, T: 1.5, feats: [{ p: "day", t: "chunhat", w: 500, h: 150, r: 15 }, { p: "canh", t: "thonggio", L: 80, w: 6, rot: 0, nx: 3, ny: 10, px: 120, py: 14, y: 200 }, { p: "than", f: 1, t: "quat", size: 150, y: 1350 }] },
    { n: "Tủ đứng 800×2000×600", W: 800, H: 2000, D: 600, T: 2.0, feats: [{ p: "day", t: "chunhat", w: 600, h: 250, r: 20 }, { p: "canh", t: "thonggio", L: 80, w: 6, rot: 0, nx: 3, ny: 12, px: 120, py: 14, y: 220 }, { p: "than", f: 1, t: "quat", size: 172, y: 1700 }] },
  ];
  // kiểu lỗ: tham số + mặc định
  const FEAT = {
    tron: { n: "Lỗ tròn", f: [["d", "Đường kính Ø", 20]] },
    ovan: { n: "Lỗ ovan", f: [["L", "Dài", 40], ["w", "Rộng", 12], ["rot", "Hướng (0 ngang, 90 dọc)", 0]] },
    chunhat: { n: "Lỗ chữ nhật", f: [["w", "Rộng", 100], ["h", "Cao", 50], ["r", "Bo góc R", 0]] },
    thonggio: { n: "Thông gió (dãy rãnh)", f: [["L", "Dài rãnh", 60], ["w", "Rộng rãnh", 5], ["rot", "Hướng (0 ngang, 90 dọc)", 90], ["nx", "Số cột", 8], ["ny", "Số hàng", 2], ["px", "Bước cột", 12], ["py", "Bước hàng", 80]] },
    luoi: { n: "Lưới lỗ tròn", f: [["d", "Lỗ Ø", 5], ["w", "Vùng rộng", 150], ["h", "Vùng cao", 150], ["pitch", "Bước lỗ", 8]] },
    quat: { n: "Quạt tản nhiệt", f: [["size", "Cỡ quạt (60/80/92/120/150/172)", 120], ["screw", "Lỗ vít Ø", 4.5]] },
  };
  // quạt vuông chuẩn: cỡ → [khoảng cách lỗ vít, đường kính khoét]
  const FAN = { 60: [50, 57], 80: [71.5, 76], 92: [82.5, 88], 120: [105, 114], 150: [124.5, 140], 172: [162, 165] };
  const PANEL_KEYS = { than: "Thân", hau: "Hậu", hong: "Hông", noc: "Nóc", day: "Đáy", canh: "Cánh cửa", tam: "Tấm lắp thiết bị" };
  function cabDefault() {
    return { name: "Tủ điện 1", W: 600, H: 800, D: 250, T: 1.2, material: M.materials[0].name, qty: 1, body: "lien",
      f: 20, fr: 20, fc: 25, door: true, fd: 15, gap: 2, lock: 22, lockSide: "phai", top: true, bottom: true,
      plate: true, plateMargin: 60, fp: 15, plateHole: 8, feats: [] };
  }
  let cab = null;
  function cabLoad() { try { cab = Object.assign(cabDefault(), JSON.parse(localStorage.getItem(CAB_STORE) || "null") || {}); } catch (e) { cab = cabDefault(); } if (!Array.isArray(cab.feats)) cab.feats = []; }
  function cabSave() { try { localStorage.setItem(CAB_STORE, JSON.stringify(cab)); } catch (e) { } }
  function cabApplyStd(s) {
    const keep = { name: cab.name, material: cab.material, qty: cab.qty };
    cab = Object.assign(cabDefault(), keep, { W: s.W, H: s.H, D: s.D, T: s.T, name: s.n.replace(/^Tủ (nhỏ |đứng )?/, "Tủ ") });
    cab.feats = s.feats.map(f => { const o = Object.assign({ f: 0, x: null, y: null }, f); for (const [k, , d] of FEAT[f.t].f) if (o[k] == null) o[k] = d; return o; });
    cabSave();
  }
  const DENS = n => /inox/i.test(n) ? 7.93 : /nhôm|nhom/i.test(n) ? 2.68 : 7.85;
  const ascii = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\x20-\x7e]/g, "");

  // các tấm của tủ (kích thước ngoài, mm). segX/segY: các cạnh theo hai chiều (0 = bỏ mép), flX: đoạn X nào là mặt (có mép theo chiều Y)
  function cabPanels(c) {
    const P = [], T = c.T;
    const add = (key, name, qty, segX, segY, flX, holes, note, faces) => P.push({ key, name, qty, segX, segY, flX, holes: holes || [], note: note || "", faces: faces || null });
    if (c.body === "lien") add("than", "Thân (hông + hậu + hông)", 1, [c.fr, c.D, c.W, c.D, c.fr], [c.f, c.H, c.f], [0, 1, 1, 1, 0], [], "Chấn mép trên / dưới từng mặt trước, rồi 4 đường dọc", ["Mặt 1 (hông)", "Mặt 2 (hậu)", "Mặt 3 (hông)"]);
    else {
      add("hau", "Hậu", 1, [c.f, c.W, c.f], [c.f, c.H, c.f], [0, 1, 0]);
      add("hong", "Hông (trái, phải)", 2, [c.fr, c.D, c.f], [c.f, c.H, c.f], [0, 1, 0], [], "Mép trước " + c.fr + ", mép sau " + c.f);
    }
    const cw = c.W + 2 * T + 1, cd = c.D + 2 * T + 1;
    if (c.top) add("noc", "Nóc", 1, [c.fc, cw, c.fc], [c.fc, cd, c.fc], [0, 1, 0], [], "Chụp ngoài thân, hở 0.5 mm mỗi bên");
    if (c.bottom) add("day", "Đáy", 1, [c.fc, cw, c.fc], [c.fc, cd, c.fc], [0, 1, 0]);
    if (c.door) {
      const dw = c.W - 2 * c.gap, dh = c.H - 2 * c.gap, hl = [];
      if (c.lock > 0) hl.push({ t: "tron", x: c.lockSide === "trai" ? 40 : dw - 40, y: dh / 2, d: c.lock });
      add("canh", "Cánh cửa", 1, [c.fd, dw, c.fd], [c.fd, dh, c.fd], [0, 1, 0], hl, c.lock > 0 ? `Lỗ khoá Ø${c.lock} cách mép ${c.lockSide === "trai" ? "trái" : "phải"} 40` : "");
    }
    if (c.plate) {
      const pw = c.W - 2 * c.plateMargin, ph = c.H - 2 * c.plateMargin, e = 20, hl = [];
      if (c.plateHole > 0) for (const x of [e, pw - e]) for (const y of [e, ph - e]) hl.push({ t: "tron", x, y, d: c.plateHole });
      add("tam", "Tấm lắp thiết bị", 1, [c.fp, pw, c.fp], [c.fp, ph, c.fp], [0, 1, 0], hl);
    }
    return P;
  }
  // trải phẳng một chiều: dùng đúng cách tính phôi của phần chấn (hệ số K, bán kính theo dao / cối tự chọn)
  function flat1D(segs, c) {
    if (segs.length < 2) return { len: segs[0] || 0, lines: [], arcs: [], warn: [], part: null };
    const p = B.part("x", segs.slice(), segs.slice(1).map(() => B.bend(90, true)), { thickness: c.T, material: c.material, width: 500, punchAuto: true, dieAuto: true });
    pickTools(p);
    const L = B.layout(p, M);
    return { len: L.flatLength, lines: L.bendLines.slice(), arcs: L.arcLength.slice(), warn: L.warnings.slice(), part: p };
  }
  // hình cắt của một lỗ (toạ độ mặt: gốc = góc dưới trái mặt, nhìn từ ngoài): danh sách {c: tròn} hoặc {p: đường kín gồm đoạn thẳng / cung}
  function featShapes(ft) {
    const S = [], slot = (cx, cy, L, w, rot) => {
      const r = w / 2, a = Math.max(0, L / 2 - r);
      if (a <= 1e-6) { S.push({ c: [cx, cy, r] }); return; }
      if (+rot === 90) S.push({ p: [{ l: [cx + r, cy - a, cx + r, cy + a] }, { a: [cx, cy + a, r, 0, 180] }, { l: [cx - r, cy + a, cx - r, cy - a] }, { a: [cx, cy - a, r, 180, 360] }] });
      else S.push({ p: [{ l: [cx - a, cy - r, cx + a, cy - r] }, { a: [cx + a, cy, r, 270, 450] }, { l: [cx + a, cy + r, cx - a, cy + r] }, { a: [cx - a, cy, r, 90, 270] }] });
    };
    const rect = (cx, cy, w, h, r) => {
      r = Math.max(0, Math.min(r || 0, w / 2, h / 2)); const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2;
      if (r <= 1e-6) { S.push({ p: [{ l: [x0, y0, x1, y0] }, { l: [x1, y0, x1, y1] }, { l: [x1, y1, x0, y1] }, { l: [x0, y1, x0, y0] }] }); return; }
      S.push({ p: [{ l: [x0 + r, y0, x1 - r, y0] }, { a: [x1 - r, y0 + r, r, 270, 360] }, { l: [x1, y0 + r, x1, y1 - r] }, { a: [x1 - r, y1 - r, r, 0, 90] }, { l: [x1 - r, y1, x0 + r, y1] }, { a: [x0 + r, y1 - r, r, 90, 180] }, { l: [x0, y1 - r, x0, y0 + r] }, { a: [x0 + r, y0 + r, r, 180, 270] }] });
    };
    const x = ft.x, y = ft.y;
    if (ft.t === "tron") S.push({ c: [x, y, ft.d / 2] });
    else if (ft.t === "ovan") slot(x, y, ft.L, ft.w, ft.rot);
    else if (ft.t === "chunhat") rect(x, y, ft.w, ft.h, ft.r);
    else if (ft.t === "thonggio") {
      const nx = Math.max(1, Math.round(ft.nx)), ny = Math.max(1, Math.round(ft.ny));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) slot(x + (i - (nx - 1) / 2) * ft.px, y + (j - (ny - 1) / 2) * ft.py, ft.L, ft.w, ft.rot);
    } else if (ft.t === "luoi") {
      const p = Math.max(ft.d + 1, ft.pitch), r = ft.d / 2, dy = p * Math.sqrt(3) / 2;
      const nr = Math.max(1, Math.floor((ft.h - ft.d) / dy) + 1);
      for (let j = 0; j < nr; j++) {
        const off = j % 2 ? p / 2 : 0, nc = Math.max(1, Math.floor((ft.w - ft.d - off) / p) + 1), x0 = x - (ft.w - ft.d) / 2 + off;
        for (let i = 0; i < nc; i++) S.push({ c: [x0 + i * p, y - (nr - 1) * dy / 2 + j * dy, r] });
      }
    } else if (ft.t === "quat") {
      const fan = FAN[ft.size] || [ft.size * 0.875, ft.size * 0.95], h = fan[0] / 2;
      S.push({ c: [x, y, fan[1] / 2] });
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) S.push({ c: [x + sx * h, y + sy * h, (ft.screw || 4.5) / 2] });
    }
    return S;
  }
  function featBox(ft) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const g = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    for (const s of featShapes(ft)) {
      if (s.c) { g(s.c[0] - s.c[2], s.c[1] - s.c[2]); g(s.c[0] + s.c[2], s.c[1] + s.c[2]); }
      else for (const e of s.p) { if (e.l) { g(e.l[0], e.l[1]); g(e.l[2], e.l[3]); } else { g(e.a[0] - e.a[2], e.a[1] - e.a[2]); g(e.a[0] + e.a[2], e.a[1] + e.a[2]); } }
    }
    return { x0, x1, y0, y1 };
  }
  function featText(ft) {
    const k = { tron: `Ø${ft.d}`, ovan: `${ft.L}×${ft.w}${+ft.rot === 90 ? " dọc" : ""}`, chunhat: `${ft.w}×${ft.h}${ft.r ? " R" + ft.r : ""}`, thonggio: `${ft.nx}×${ft.ny} rãnh ${ft.L}×${ft.w}`, luoi: `Ø${ft.d} bước ${ft.pitch}, vùng ${ft.w}×${ft.h}`, quat: `quạt ${ft.size}` }[ft.t] || "";
    return `${FEAT[ft.t].n} ${k}`;
  }

  function panelFlat(pn, c) {
    const keepX = pn.segX.map((v, i) => v > 0 || (i > 0 && i < pn.segX.length - 1));
    const segX = pn.segX.filter((v, i) => keepX[i]), flX = pn.flX.filter((v, i) => keepX[i]);
    const segY = pn.segY.filter((v, i) => v > 0 || (i > 0 && i < pn.segY.length - 1));
    const X = flat1D(segX, c), Y = flat1D(segY, c);
    const Lx = X.len, Ly = Y.len, n = segX.length;
    const hasLo = segY.length >= 2 && pn.segY[0] > 0, hasHi = segY.length >= 2 && pn.segY[pn.segY.length - 1] > 0;
    let c0 = 0, c1 = Ly;
    if (hasLo) c0 = Y.lines[0] + Y.arcs[0] / 2;
    if (hasHi) { const k = Y.lines.length - 1; c1 = Y.lines[k] - Y.arcs[k] / 2; }
    const sStart = k => k === 0 ? 0 : X.lines[k - 1] + X.arcs[k - 1] / 2, sEnd = k => k === n - 1 ? Lx : X.lines[k] - X.arcs[k] / 2;
    const iv = []; for (let k = 0; k < n; k++) if (flX[k]) iv.push([sStart(k), sEnd(k)]);
    const pts = [[0, c0]];
    if (hasLo) for (const [a, b] of iv) pts.push([a, c0], [a, 0], [b, 0], [b, c0]);
    pts.push([Lx, c0], [Lx, c1]);
    if (hasHi) for (const [a, b] of iv.slice().reverse()) pts.push([b, c1], [b, Ly], [a, Ly], [a, c1]);
    pts.push([0, c1]);
    const out = [];
    for (const q of pts) { const l = out[out.length - 1]; if (!l || Math.abs(l[0] - q[0]) > 1e-6 || Math.abs(l[1] - q[1]) > 1e-6) out.push(q); }
    if (out.length > 1 && Math.abs(out[0][0] - out[out.length - 1][0]) < 1e-6 && Math.abs(out[0][1] - out[out.length - 1][1]) < 1e-6) out.pop();
    const bends = [];
    X.lines.forEach((x, j) => { const fl = flX[j] && flX[j + 1]; bends.push({ x1: x, y1: fl && hasLo ? 0 : c0, x2: x, y2: fl && hasHi ? Ly : c1 }); });
    if (segY.length >= 2) Y.lines.forEach(y => { for (const [a, b] of iv) bends.push({ x1: a, y1: y, x2: b, y2: y }); });
    // các mặt: vùng phẳng trên phôi + ánh xạ toạ độ mặt (kích thước ngoài) → phôi, giữ đúng tâm mặt
    const ky = hasLo ? 1 : 0, faceH = segY[ky] || Ly;
    const yMid = segY.length >= 2 ? (hasLo && hasHi ? (Y.lines[0] + Y.lines[1]) / 2 : hasLo ? (Y.lines[0] + Ly) / 2 : Y.lines[0] / 2) : Ly / 2;
    const faces = [];
    for (let k = 0; k < n; k++) if (flX[k]) {
      const xm = k === 0 ? (n > 1 ? X.lines[0] / 2 : Lx / 2) : k === n - 1 ? (X.lines[k - 1] + Lx) / 2 : (X.lines[k - 1] + X.lines[k]) / 2;
      faces.push({ k, w: segX[k], h: faceH, x0: sStart(k), x1: sEnd(k), y0: c0, y1: c1, xm, ym: yMid });
    }
    const cuts = [], warn = X.warn.concat(Y.warn);
    const place = (ft, fi) => {
      const F0 = faces[Math.min(fi || 0, faces.length - 1)]; if (!F0) return;
      const f = Object.assign({}, ft); if (f.x == null) f.x = F0.w / 2; if (f.y == null) f.y = F0.h / 2;
      const dx = F0.xm - F0.w / 2, dy = F0.ym - F0.h / 2, mv = (x, y) => [x + dx, y + dy];
      const bx = featBox(f), m = Math.max(c.T, 2);
      if (bx.x0 + dx < F0.x0 + m || bx.x1 + dx > F0.x1 - m || bx.y0 + dy < F0.y0 + m || bx.y1 + dy > F0.y1 - m) warn.push(`${featText(f)} lấn vào vùng chấn / mép tấm`);
      for (const s of featShapes(f)) {
        if (s.c) { const [x, y] = mv(s.c[0], s.c[1]); cuts.push({ c: [x, y, s.c[2]] }); }
        else cuts.push({ p: s.p.map(e => e.l ? { l: mv(e.l[0], e.l[1]).concat(mv(e.l[2], e.l[3])) } : { a: mv(e.a[0], e.a[1]).concat([e.a[2], e.a[3], e.a[4]]) }) });
      }
    };
    for (const h of pn.holes) place(h, 0);
    for (const ft of c.feats || []) {
      if (ft.p === pn.key) place(ft, ft.f || 0);
      // lỗ đặt trên thân liền khi chuyển sang thân rời: mặt 2 → hậu, mặt 1 / 3 → hông
      else if (ft.p === "than" && pn.key === "hau" && (ft.f || 0) === 1) place(ft, 0);
      else if (ft.p === "than" && pn.key === "hong" && (ft.f || 0) !== 1) place(ft, 0);
    }
    return { Lx, Ly, outline: out, bends, cuts, faces, X, Y, segX, segY, warn };
  }
  function cabCalc() { return cabPanels(cab).map(pn => Object.assign(pn, { flat: panelFlat(pn, cab) })); }

  function cutPath(s, X, Y, k) {
    const pts = [];
    for (const e of s.p) {
      if (e.l) pts.push([e.l[0], e.l[1]], [e.l[2], e.l[3]]);
      else { const [cx, cy, r, a0, a1] = e.a; for (let i = 0; i <= 8; i++) { const a = (a0 + (a1 - a0) * i / 8) * Math.PI / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } }
    }
    return pts.map((p, i) => (i ? "L" : "M") + X(p[0]) + " " + Y(p[1])).join("") + "Z";
  }
  function flatSvg(fl, w = 260, h = 170) {
    const s = Math.min((w - 20) / Math.max(1, fl.Lx), (h - 30) / Math.max(1, fl.Ly)), ox = (w - fl.Lx * s) / 2, oy = 8 + (h - 30 - fl.Ly * s) / 2;
    const X = x => (ox + x * s).toFixed(1), Y = y => (oy + (fl.Ly - y) * s).toFixed(1);
    let o = `<path d="${fl.outline.map((p, i) => (i ? "L" : "M") + X(p[0]) + " " + Y(p[1])).join("")}Z" fill="var(--sheet)" fill-opacity=".8" stroke="var(--fg)" stroke-width=".8"/>`;
    for (const b of fl.bends) o += `<line x1="${X(b.x1)}" y1="${Y(b.y1)}" x2="${X(b.x2)}" y2="${Y(b.y2)}" stroke="var(--accent)" stroke-dasharray="4 3" stroke-width="1"/>`;
    for (const c of fl.cuts) o += c.c ? `<circle cx="${X(c.c[0])}" cy="${Y(c.c[1])}" r="${Math.max(0.6, c.c[2] * s).toFixed(2)}" fill="var(--panel)" stroke="var(--fg)" stroke-width=".5"/>` : `<path d="${cutPath(c, X, Y)}" fill="var(--panel)" stroke="var(--fg)" stroke-width=".5"/>`;
    o += `<text x="${w / 2}" y="${h - 6}" text-anchor="middle" font-size="11" fill="var(--fg)">${F(fl.Lx, 1)} × ${F(fl.Ly, 1)}</text>`;
    return `<svg viewBox="0 0 ${w} ${h}">${o}</svg>`;
  }

  // DXF R12 (ASCII, mm): lớp CUT = đường cắt (ngoài + lỗ), BEND = đường chấn (không cắt), TEXT = tên tấm. Nhìn từ mặt ngoài tủ, mép gấp vào trong.
  function dxfOf(items) {
    const o = [];
    const P = (...a) => { for (let i = 0; i < a.length; i += 2) o.push(String(a[i]), String(a[i + 1])); };
    const N = v => (Math.round(v * 1000) / 1000).toString();
    P(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSUNITS", 70, 4, 9, "$MEASUREMENT", 70, 1, 0, "ENDSEC");
    P(0, "SECTION", 2, "TABLES");
    P(0, "TABLE", 2, "LTYPE", 70, 2);
    P(0, "LTYPE", 2, "CONTINUOUS", 70, 0, 3, "Solid line", 72, 65, 73, 0, 40, 0);
    P(0, "LTYPE", 2, "DASHED", 70, 0, 3, "Dashed", 72, 65, 73, 2, 40, 9, 49, 6, 49, -3);
    P(0, "ENDTAB");
    P(0, "TABLE", 2, "LAYER", 70, 3);
    P(0, "LAYER", 2, "CUT", 70, 0, 62, 7, 6, "CONTINUOUS");
    P(0, "LAYER", 2, "BEND", 70, 0, 62, 3, 6, "DASHED");
    P(0, "LAYER", 2, "TEXT", 70, 0, 62, 8, 6, "CONTINUOUS");
    P(0, "ENDTAB", 0, "ENDSEC");
    P(0, "SECTION", 2, "ENTITIES");
    for (const it of items) {
      const fl = it.flat, dx = it.dx || 0, dy = it.dy || 0;
      const line = (lay, x1, y1, x2, y2) => P(0, "LINE", 8, lay, 10, N(x1 + dx), 20, N(y1 + dy), 30, 0, 11, N(x2 + dx), 21, N(y2 + dy), 31, 0);
      fl.outline.forEach((p, i) => { const q = fl.outline[(i + 1) % fl.outline.length]; line("CUT", p[0], p[1], q[0], q[1]); });
      for (const s of fl.cuts) {
        if (s.c) P(0, "CIRCLE", 8, "CUT", 10, N(s.c[0] + dx), 20, N(s.c[1] + dy), 30, 0, 40, N(s.c[2]));
        else for (const e of s.p) {
          if (e.l) line("CUT", e.l[0], e.l[1], e.l[2], e.l[3]);
          else P(0, "ARC", 8, "CUT", 10, N(e.a[0] + dx), 20, N(e.a[1] + dy), 30, 0, 40, N(e.a[2]), 50, N(((e.a[3] % 360) + 360) % 360), 51, N(((e.a[4] % 360) + 360) % 360));
        }
      }
      for (const b of fl.bends) line("BEND", b.x1, b.y1, b.x2, b.y2);
      if (it.label) P(0, "TEXT", 8, "TEXT", 10, N(dx), 20, N(dy - 20), 30, 0, 40, 10, 1, ascii(it.label));
    }
    P(0, "ENDSEC", 0, "EOF");
    return o.join("\r\n") + "\r\n";
  }
  function saveText(name, text, mime) {
    if (HOST) { HOST.postMessage({ type: "saveFile", name, text }); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([mime === "text/csv" ? "\ufeff" + text : text], { type: mime || "application/dxf" }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  const cabFile = s => ascii(cab.name + (s ? " - " + s : "")).replace(/[\\/:*?"<>|]/g, "_").trim() || "tu-dien";
  const cabLabel = pn => pn.name + " x" + pn.qty * cab.qty + "  " + F(pn.flat.Lx, 1) + "x" + F(pn.flat.Ly, 1) + "  T" + cab.T + " " + cab.material;
  function cabDxfAll(list) {
    let x = 0; const items = [];
    for (const pn of list) { items.push({ flat: pn.flat, dx: x, dy: 0, label: cabLabel(pn) }); x += pn.flat.Lx + 60; }
    saveText(cabFile("tat ca tam") + ".dxf", dxfOf(items));
  }
  function cabCsv(list) {
    const d = DENS(cab.material), rows = [["Tấm", "Số lượng", "Phôi dài (mm)", "Phôi rộng (mm)", "Dày (mm)", "Vật liệu", "Kg / tấm", "Số lỗ cắt", "Dao", "Cối", "Ghi chú"]];
    for (const pn of list) {
      const f = pn.flat, kg = f.Lx * f.Ly * cab.T * d / 1e6, pp = f.X.part || f.Y.part;
      rows.push([pn.name, pn.qty * cab.qty, F(f.Lx, 2), F(f.Ly, 2), cab.T, cab.material, F(kg, 2), f.cuts.length, pp ? pp.punch : "", pp ? pp.die : "", pn.note]);
    }
    saveText(cabFile("bang ke") + ".csv", rows.map(r => r.map(v => { const s = String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(",")).join("\r\n"), "text/csv");
  }
  // mỗi tấm thành chương trình chấn trong Thư viện: "(mép)" = mép trên / dưới, "(dọc)" = các đường chấn dọc
  function cabToLib(list) {
    let n = 0, last = null;
    for (const pn of list) {
      const f = pn.flat;
      const mk = (segs, width, tag) => {
        if (segs.length < 2) return;
        const p = B.part(cab.name + " - " + pn.name + tag, segs.slice(), segs.slice(1).map(() => B.bend(90, true)), { thickness: cab.T, material: cab.material, width: Math.round(width) });
        const g = newProg(p, p.name); lib.push(g); last = g; n++;
      };
      const faceW = Math.max(...f.faces.map(x => x.w), 1), faceH = f.faces.length ? f.faces[0].h : f.Ly;
      if (f.segY.length >= 2) mk(f.segY, faceW, " (mép)");
      mk(f.segX, faceH, f.segY.length >= 2 ? " (dọc)" : "");
    }
    if (last) { cur = last; recalc(true); }
    save();
    return n;
  }

  function featDialog(list, idx) {
    const old = idx >= 0 ? cab.feats[idx] : null;
    const ft = old ? clone(old) : { p: list[0] ? list[0].key : "than", f: 0, t: "tron", x: null, y: null };
    for (const k in FEAT) for (const [p, , d] of FEAT[k].f) if (ft[p] == null) ft[p] = d;
    const draw = () => {
      const pn = list.find(p => p.key === ft.p) || list[0], faces = pn ? pn.faces || [] : [], fc = pn && pn.flat.faces[Math.min(ft.f || 0, pn.flat.faces.length - 1)];
      modal(`<h2>${old ? "Sửa" : "Thêm"} lỗ / khoét</h2>
        <div class="form">
          <span>Tấm</span><select id="fP">${list.map(p => `<option value="${p.key}" ${p.key === ft.p ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select>
          ${faces && faces.length > 1 ? `<span>Mặt</span><select id="fF">${faces.map((n, i) => `<option value="${i}" ${i === (ft.f || 0) ? "selected" : ""}>${esc(n)}</option>`).join("")}</select>` : ""}
          <span>Kiểu</span><select id="fT">${Object.keys(FEAT).map(k => `<option value="${k}" ${k === ft.t ? "selected" : ""}>${FEAT[k].n}</option>`).join("")}</select>
          ${FEAT[ft.t].f.map(([k, t]) => k === "size" ? `<span>${t.replace(/ \(.*/, "")}</span><select data-f="size">${Object.keys(FAN).map(z => `<option ${+z === +ft.size ? "selected" : ""}>${z}</option>`).join("")}</select>` : k === "rot" ? `<span>Hướng</span><select data-f="rot"><option value="0" ${+ft.rot === 90 ? "" : "selected"}>Ngang</option><option value="90" ${+ft.rot === 90 ? "selected" : ""}>Dọc</option></select>` : `<span>${t}</span><input type="number" step="0.5" data-f="${k}" value="${ft[k]}" ${k === "d" && ft.t === "tron" ? 'list="glands"' : ""}>`).join("")}
          <span title="Đo từ mép trái mặt (kích thước ngoài, nhìn từ ngoài tủ) tới tâm lỗ. Để trống = giữa">Tâm X ⓘ</span><input type="number" step="0.5" id="fX" placeholder="giữa${fc ? " = " + F(fc.w / 2, 1) : ""}" value="${ft.x == null ? "" : ft.x}">
          <span title="Đo từ mép dưới mặt tới tâm lỗ. Để trống = giữa">Tâm Y ⓘ</span><input type="number" step="0.5" id="fY" placeholder="giữa${fc ? " = " + F(fc.h / 2, 1) : ""}" value="${ft.y == null ? "" : ft.y}">
        </div>
        <datalist id="glands"><option value="12.5">M12</option><option value="16.5">M16</option><option value="20.5">M20</option><option value="25.5">M25</option><option value="32.5">M32</option><option value="40.5">M40</option><option value="50.5">M50</option><option value="22.5">Nút nhấn / đèn Ø22</option></datalist>
        <div class="muted small">Mặt ${fc ? F(fc.w, 1) + " × " + F(fc.h, 1) : ""} mm, gốc ở góc dưới trái nhìn từ ngoài tủ. Lỗ ốc siết cáp: gõ Ø hoặc chọn M16, M20…</div>
        <div class="row" style="justify-content:flex-end">${old ? '<button class="btn" id="fDel">Xoá</button>' : ""}<button class="btn" id="mNo">Huỷ</button><button class="btn pri" id="mYes">${old ? "Lưu" : "Thêm"}</button></div>`);
      const read = () => {
        ft.p = $("fP").value; if ($("fF")) ft.f = +$("fF").value; ft.t = $("fT").value;
        $("modal").querySelectorAll("[data-f]").forEach(el => { ft[el.dataset.f] = parseFloat(el.value) || 0; });
        ft.x = $("fX").value === "" ? null : parseFloat($("fX").value); ft.y = $("fY").value === "" ? null : parseFloat($("fY").value);
      };
      $("fP").onchange = () => { read(); ft.f = 0; draw(); };
      $("fT").onchange = () => { read(); draw(); };
      if ($("fF")) $("fF").onchange = () => { read(); draw(); };
      $("mNo").onclick = closeModal;
      if (old) $("fDel").onclick = () => { cab.feats.splice(idx, 1); cabSave(); closeModal(); renderCab(); };
      $("mYes").onclick = () => {
        read();
        const keep = { p: ft.p, f: ft.f || 0, t: ft.t, x: ft.x, y: ft.y }; for (const [k] of FEAT[ft.t].f) keep[k] = ft[k];
        if (old) cab.feats[idx] = keep; else cab.feats.push(keep);
        cabSave(); closeModal(); renderCab();
      };
    };
    draw();
  }

  function renderCab() {
    if (!cab) cabLoad();
    header();
    let list = [];
    try { list = cabCalc(); } catch (e) { console.error(e); list = []; }
    actions([
      { ic: "⤓", t: "DXF tất cả", tip: "Một file DXF, các tấm xếp hàng ngang (lớp CUT cắt, BEND đường chấn)", dis: !list.length, fn: () => cabDxfAll(list) },
      { ic: "▤", t: "Bảng kê", tip: "Bảng kê tấm (CSV, mở bằng Excel)", dis: !list.length, fn: () => cabCsv(list) },
      { ic: "＋", t: "Tạo CT chấn", tip: "Thêm chương trình chấn của từng tấm vào Thư viện", dis: !list.length, fn: () => { const n = cabToLib(list); modal(`<h2>Đã thêm ${n} chương trình chấn vào Thư viện</h2><p class="muted">Mỗi tấm có chương trình "(mép)" cho mép trên / dưới và "(dọc)" cho các đường chấn dọc. Chấn mép trước, dọc sau.</p><div class="row" style="justify-content:flex-end"><button class="btn" id="mNo">Ở lại</button><button class="btn pri" id="mYes">Mở Thư viện</button></div>`); $("mNo").onclick = closeModal; $("mYes").onclick = () => { closeModal(); go("lib"); }; } },
      "|",
      { ic: "◫", t: "Thêm lỗ", tip: "Lỗ tròn, ovan, chữ nhật, thông gió, lưới, quạt", dis: !list.length, fn: () => featDialog(list, -1) },
      { ic: "↶", t: "Mặc định", fn: () => { cab = cabDefault(); cabSave(); renderCab(); } },
    ]);
    const num = (k, t, step = 1, tip) => `<span${tip ? ` title="${esc(tip)}"` : ""}>${t}${tip ? " ⓘ" : ""}</span><input type="number" step="${step}" data-c="${k}" value="${cab[k]}">`;
    const chk = (k, t) => `<label class="small row" style="grid-column:1/-1"><input type="checkbox" data-c="${k}" ${cab[k] ? "checked" : ""}> ${t}</label>`;
    const wt = list.reduce((s, pn) => s + pn.flat.Lx * pn.flat.Ly * cab.T * DENS(cab.material) / 1e6 * pn.qty, 0) * cab.qty;
    const featsOf = key => cab.feats.map((f, i) => [f, i]).filter(([f]) => f.p === key);
    $("cabBody").innerHTML = `
      <div class="cabform">
        <fieldset><legend>Mẫu tiêu chuẩn</legend><div class="form"><span>Chọn mẫu</span><select id="cStd"><option value="">— chọn để điền nhanh —</option>${CAB_STD.map((s, i) => `<option value="${i}">${esc(s.n)} · ${s.T} mm</option>`).join("")}</select></div>
          <div class="muted small" style="margin-top:4px">Điền kích thước, độ dày, lỗ cáp ở đáy, quạt và thông gió hay dùng. Sửa tiếp bên dưới.</div></fieldset>
        <fieldset><legend>Tủ</legend><div class="form">
          <span>Tên</span><input data-c="name" value="${esc(cab.name)}">
          ${num("W", "Rộng (mm)")}${num("H", "Cao (mm)")}${num("D", "Sâu (mm)")}
          ${num("T", "Dày tôn (mm)", 0.1)}
          <span>Vật liệu</span><select data-c="material">${M.materials.map(m => `<option ${m.name === cab.material ? "selected" : ""}>${esc(m.name)}</option>`).join("")}</select>
          ${num("qty", "Số bộ")}
          <span>Thân tủ</span><select data-c="body"><option value="lien" ${cab.body === "lien" ? "selected" : ""}>Liền 1 tấm (hông + hậu + hông)</option><option value="roi" ${cab.body === "roi" ? "selected" : ""}>Rời (hậu + 2 hông)</option></select>
          ${num("f", "Mép trên / dưới thân", 1, "Mép gấp vào trong ở đỉnh và đáy thân, để bắt nóc / đáy. 0 = không có")}
          ${num("fr", "Mép trước thân", 1, "Mép gấp vào ở mặt trước, để cánh cửa đóng vào. 0 = không có")}
        </div></fieldset>
        <fieldset><legend>Tấm kèm theo</legend><div class="form">
          ${chk("top", "Nóc")}${chk("bottom", "Đáy")}${num("fc", "Mép nóc / đáy", 1, "Nóc / đáy chụp ngoài thân, mép gấp xuống")}
          ${chk("door", "Cánh cửa")}${num("fd", "Mép cánh")}${num("gap", "Khe hở cánh mỗi bên", 0.5)}${num("lock", "Lỗ khoá Ø (0 = không)")}
          <span>Bên khoá</span><select data-c="lockSide"><option value="phai" ${cab.lockSide !== "trai" ? "selected" : ""}>Phải</option><option value="trai" ${cab.lockSide === "trai" ? "selected" : ""}>Trái</option></select>
          ${chk("plate", "Tấm lắp thiết bị")}${num("plateMargin", "Cách thành tủ", 1, "Tấm lắp nhỏ hơn tủ mỗi bên bằng số này")}${num("fp", "Mép tấm lắp")}${num("plateHole", "Lỗ bắt góc Ø (0 = không)")}
        </div></fieldset>
        <div class="muted small">Tổng ${list.reduce((s, p) => s + p.qty, 0) * cab.qty} tấm, khoảng ${F(wt, 1)} kg. Phôi tính theo hệ số K và dao / cối tự chọn như phần chấn. Hình và DXF nhìn từ mặt ngoài tủ, mép gấp vào trong.</div>
      </div>
      <div class="cabpanels">${list.map((pn, i) => `<div class="card cabp">
          ${flatSvg(pn.flat)}
          <b>${esc(pn.name)} × ${pn.qty * cab.qty}</b>
          <span class="muted small">Phôi ${F(pn.flat.Lx, 2)} × ${F(pn.flat.Ly, 2)} mm · cạnh ${pn.flat.segX.join(" / ")}${pn.flat.segY.length > 1 ? " | " + pn.flat.segY.join(" / ") : ""}</span>
          ${pn.note ? `<span class="muted small">${esc(pn.note)}</span>` : ""}
          ${featsOf(pn.key).map(([f, j]) => `<button class="featrow" data-fe="${j}">✎ ${esc(featText(f))}${pn.faces && pn.faces.length > 1 ? " · " + esc(pn.faces[f.f || 0] || "") : ""}${f.x != null || f.y != null ? ` · tâm ${f.x == null ? "giữa" : f.x}, ${f.y == null ? "giữa" : f.y}` : ""}</button>`).join("")}
          ${pn.flat.warn.map(w => `<span class="small" style="color:var(--bad)">⚠ ${esc(w)}</span>`).join("")}
          <div class="row"><button class="btn" data-add="${pn.key}">◫ Thêm lỗ</button><button class="btn" data-dxf="${i}">⤓ DXF</button></div>
        </div>`).join("")}</div>`;
    $("cStd").onchange = () => { const s = CAB_STD[+$("cStd").value]; if (s) { cabApplyStd(s); renderCab(); } };
    $("cabBody").querySelectorAll("[data-c]").forEach(el => el.onchange = () => {
      const k = el.dataset.c;
      cab[k] = el.type === "checkbox" ? el.checked : el.type === "number" ? Math.max(0, parseFloat(el.value) || 0) : el.value;
      if (k === "T" && cab.T <= 0) cab.T = 1;
      cabSave(); renderCab();
    });
    $("cabBody").querySelectorAll("[data-fe]").forEach(b => b.onclick = () => featDialog(list, +b.dataset.fe));
    $("cabBody").querySelectorAll("[data-add]").forEach(b => b.onclick = () => { const L2 = list.slice().sort((a, c) => (a.key === b.dataset.add ? -1 : c.key === b.dataset.add ? 1 : 0)); featDialog(L2, -1); });
    $("cabBody").querySelectorAll("[data-dxf]").forEach(b => b.onclick = () => { const pn = list[+b.dataset.dxf]; saveText(cabFile(ascii(pn.name)) + ".dxf", dxfOf([{ flat: pn.flat, label: cabLabel(pn) }])); });
  }
  window.__cab = { panels: () => cabCalc(), dxf: items => dxfOf(items), std: CAB_STD, set: o => { if (!cab) cabLoad(); Object.assign(cab, o); }, applyStd: i => { if (!cab) cabLoad(); cabApplyStd(CAB_STD[i]); } };

  // ------------------------------------------------------------ khởi động
  document.querySelectorAll("#nav button").forEach(b => b.onclick = () => go(b.dataset.go));
  window.addEventListener("resize", () => { if (screen === "profile") drawProfile(); V3.need = true; });
  if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { V3.builtFor = null; if (screen === "model") showStep(); });
  load();
  // chạy trong bản cài Windows (WebView2): lấy cài đặt máy từ phần mềm, gửi chương trình xuống bo
  const HOST = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  // dao / cối / vật liệu lấy theo Cài đặt của phần mềm (thêm, sửa, biên dạng DXF); sửa Cài đặt xong thì phần mềm gửi lại
  let hostTools = false, lastHost = null;
  function applyHost(hm, live) {
    if (!hm) return;
    lastHost = hm;
    for (const k in hm) if (k in M && typeof hm[k] !== "object") M[k] = hm[k];
    const clean = a => a.map(x => { const q = Object.assign({}, x); if (!q.outline || !q.outline.length) delete q.outline; return q; });
    if (Array.isArray(hm.punches) && hm.punches.length) { M.punches = clean(hm.punches); hostTools = true; }
    if (Array.isArray(hm.dies) && hm.dies.length) { M.dies = clean(hm.dies); hostTools = true; }
    if (Array.isArray(hm.materials) && hm.materials.length) M.materials = hm.materials;
    // chương trình trong thư viện dùng dao / cối đã xoá hoặc đổi tên: chuyển sang tự chọn
    for (const g of lib) {
      const p = g.part;
      if (!p.punchAuto && !M.punches.some(x => x.name === p.punch)) p.punchAuto = true;
      if (!p.dieAuto && !M.dies.some(x => x.name === p.die)) p.dieAuto = true;
      if (!M.materials.some(x => x.name === p.material)) p.material = M.materials[0].name;
    }
    if (live) {
      if (cur) recalc(false);
      V3.builtFor = null;
      go(screen);
    }
  }
  if (HOST && window.MACHTECH_HOST) applyHost(window.MACHTECH_HOST.machine, false);
  if (HOST) HOST.addEventListener("message", e => { const d = e.data; if (d && d.type === "host" && d.machine) applyHost(d.machine, true); });
  function hostSend(kind, lines, name, extra) {
    if (!HOST) return;
    HOST.postMessage(Object.assign({ type: kind, name: name || (cur && cur.name) || "", gcode: lines }, extra || {}));
  }
  cur = lib[1] || lib[0]; recalc(false);
  go("lib");
})();
