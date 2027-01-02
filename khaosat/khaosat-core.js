/* MachTech Khảo sát – phần lõi (không phụ thuộc giao diện)
 * - dựng hình đúng kích thước từ nét vẽ trên ảnh + số đo (bình phương tối thiểu)
 * - xuất DXF (AutoCAD R12, mm)
 * - giải mã gói tin thước laser Bluetooth (Bosch, Leica, Mileseey, Stanley, dạng chữ, chế độ học)
 */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ hình học
  const DEG = Math.PI / 180;

  // hướng của đoạn trên ảnh (y ảnh hướng xuống -> đổi sang y lên)
  function photoDir(a, b) {
    const dx = b.x - a.x, dy = -(b.y - a.y);
    const len = Math.hypot(dx, dy);
    return { len, ang: Math.atan2(dy, dx) };
  }

  // bắt hướng về bội số 90° (hoặc 45°) nếu lệch ít hơn tol độ
  function snapAngle(ang, tol, step45) {
    const steps = step45 ? [45, 90] : [90];
    for (const st of steps) {
      const k = Math.round(ang / (st * DEG));
      const s = k * st * DEG;
      if (Math.abs(ang - s) <= tol * DEG) return { ang: s, snapped: true };
    }
    return { ang, snapped: false };
  }

  function median(a) { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

  // giải hệ tuyến tính đặc A x = b (Gauss, chọn trụ)
  function solveDense(A, b) {
    const n = b.length;
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-15) continue;
      if (p !== c) { [A[p], A[c]] = [A[c], A[p]];[b[p], b[c]] = [b[c], b[p]]; }
      for (let r = c + 1; r < n; r++) {
        const f = A[r][c] / A[c][c]; if (!f) continue;
        for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let s = b[r];
      for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
      x[r] = Math.abs(A[r][r]) < 1e-15 ? 0 : s / A[r][r];
    }
    return x;
  }

  /**
   * Dựng hình thật (mm, y hướng lên) từ một trang vẽ.
   * page = { pts:[{id,x,y}], segs:[{id,a,b,type:'net'|'dim',val:mm|null, free?:bool}] }
   * opts = { tol: độ bắt góc (8), step45: bắt cả 45° (true) }
   * Trả về { pos:{id:{x,y}}, scale (mm/px), segs:[{id, len, val, dir, snapped, resid}], warn:[...] }
   */
  function solvePage(page, opts) {
    opts = Object.assign({ tol: 7, step45: false }, opts || {});
    const pts = page.pts || [], segs = (page.segs || []).filter(s => s.a !== s.b);
    const idx = {}; pts.forEach((p, i) => { idx[p.id] = i; });
    const P = {}; pts.forEach(p => { P[p.id] = p; });
    const warn = [];
    const ratios = [];
    const info = segs.map(s => {
      const a = P[s.a], b = P[s.b];
      if (!a || !b) return null;
      const d = photoDir(a, b);
      const sn = s.free ? { ang: d.ang, snapped: false } : snapAngle(d.ang, opts.tol, opts.step45);
      const val = (typeof s.val === 'number' && s.val > 0) ? s.val : null;
      if (val && d.len > 0) ratios.push(val / d.len);
      return { s, d, sn, val };
    }).filter(Boolean);
    let scale = median(ratios);
    if (!(scale > 0)) { scale = 1; if (segs.length) warn.push('Chưa có số đo nào: bản vẽ đang theo tỉ lệ ảnh (1 điểm ảnh = 1 mm).'); }

    const n = pts.length;
    const pos = {};
    if (!n) return { pos, scale, segs: [], warn };
    // ẩn: x0,y0,x1,y1,... ; mỗi đoạn cho 2 phương trình: dọc hướng u (= chiều dài) và vuông góc (= 0)
    const N2 = 2 * n;
    const par = pts.map((_, i) => i);
    const find = i => (par[i] === i ? i : (par[i] = find(par[i])));
    for (const it of info) par[find(idx[it.s.a])] = find(idx[it.s.b]);
    // điểm nằm trên một nét (bắt vào nét khi vẽ): giữ nằm trên đường thẳng của nét đó
    const infoById = {}; info.forEach(it => { infoById[it.s.id] = it; });
    const onLine = pts.map((p, k) => (p.on && infoById[p.on] && infoById[p.on].s.a !== p.id && infoById[p.on].s.b !== p.id) ? [k, infoById[p.on]] : null).filter(Boolean);
    onLine.forEach(([k, it]) => { par[find(k)] = find(idx[it.s.a]); });
    let cur = null;
    for (let iter = 0; iter < 8; iter++) {
      const A = [], B = new Array(N2).fill(0);
      for (let i = 0; i < N2; i++) A.push(new Array(N2).fill(0));
      // phương trình c·(p_j - p_i) = r, trọng số w
      const eq = (i, j, cx, cy, r, w) => {
        const ix = 2 * i, iy = ix + 1, jx = 2 * j, jy = jx + 1;
        const k = [[jx, cx], [jy, cy], [ix, -cx], [iy, -cy]];
        for (const [p, cp] of k) { B[p] += w * cp * r; for (const [q, cq] of k) A[p][q] += w * cp * cq; }
      };
      for (const it of info) {
        const i = idx[it.s.a], j = idx[it.s.b];
        const L = it.val || it.d.len * scale; it.L = L;
        let ang = it.sn.ang, wAlong, wPerp;
        if (it.sn.snapped) { wAlong = it.val ? 1 : 1e-5; wPerp = 1000; }
        else if (it.val) {
          // đoạn chéo có số đo: chỉ ràng buộc chiều dài (tuyến tính hoá quanh nghiệm hiện tại)
          if (cur) { const dx = cur[2 * j] - cur[2 * i], dy = cur[2 * j + 1] - cur[2 * i + 1]; if (Math.hypot(dx, dy) > 1e-6) ang = Math.atan2(dy, dx); }
          wAlong = cur ? 1 : 0.01; wPerp = cur ? 0 : 0.01;
        } else { wAlong = 1e-5; wPerp = 1e-5; }
        const ux = Math.cos(ang), uy = Math.sin(ang);
        eq(i, j, ux, uy, L, wAlong);
        if (wPerp) eq(i, j, -uy, ux, 0, wPerp);
        if (!it.sn.snapped && it.val) it.sn = { ang, snapped: false };
      }
      for (const [k, it] of onLine) {
        const i = idx[it.s.a]; let ang = it.sn.ang;
        if (cur && !it.sn.snapped) { const j = idx[it.s.b], dx = cur[2 * j] - cur[2 * i], dy = cur[2 * j + 1] - cur[2 * i + 1]; if (Math.hypot(dx, dy) > 1e-6) ang = Math.atan2(dy, dx); }
        eq(i, k, -Math.sin(ang), Math.cos(ang), 0, it.sn.snapped ? 1000 : 1);
      }
      // neo điểm đầu mỗi cụm nét liền nhau về vị trí trên ảnh (các cụm rời giữ chỗ) + neo rất nhẹ mọi điểm
      const anchored = {};
      pts.forEach((p, i) => {
        const r = find(i), w = anchored[r] ? 1e-9 : 1; anchored[r] = 1;
        A[2 * i][2 * i] += w; B[2 * i] += w * p.x * scale; A[2 * i + 1][2 * i + 1] += w; B[2 * i + 1] += w * (-p.y) * scale;
      });
      const X = solveDense(A, B);
      const moved = cur ? Math.max(...X.map((v, k) => Math.abs(v - cur[k]))) : Infinity;
      cur = X;
      if (!info.some(it => it.val && !it.sn.snapped) && !onLine.some(o => !o[1].sn.snapped) || moved < 0.01) break;
    }
    pts.forEach((p, i) => { pos[p.id] = { x: cur[2 * i], y: cur[2 * i + 1] }; });

    const out = info.map(it => {
      const a = pos[it.s.a], b = pos[it.s.b];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const resid = it.val ? len - it.val : 0;
      if (it.val && Math.abs(resid) > Math.max(5, it.val * 0.005))
        warn.push('Đoạn ' + (it.s.name || it.s.id) + ': đo ' + fmt(it.val) + ' nhưng dựng ra ' + fmt(len) + ' (lệch ' + fmt(resid) + ' mm) – kiểm tra số đo hoặc nét vẽ.');
      return { id: it.s.id, len, val: it.val, ang: it.sn.ang, snapped: it.sn.snapped, resid, type: it.s.type };
    });
    return { pos, scale, segs: out, warn, areas: findAreas(page, pos) };
  }

  // vòng nét khép kín (mỗi điểm nối đúng 2 nét) -> diện tích (mm²) và trọng tâm
  function findAreas(page, pos) {
    const adj = {};
    for (const s of (page.segs || [])) {
      if (s.type === 'dim' || s.a === s.b || !pos[s.a] || !pos[s.b]) continue;
      (adj[s.a] = adj[s.a] || []).push(s.b); (adj[s.b] = adj[s.b] || []).push(s.a);
    }
    const seen = {}, out = [];
    for (const st in adj) {
      if (seen[st]) continue;
      // gom cụm
      const comp = [], stack = [st]; seen[st] = 1;
      while (stack.length) { const v = stack.pop(); comp.push(v); for (const w of adj[v]) if (!seen[w]) { seen[w] = 1; stack.push(w); } }
      if (comp.length < 3 || comp.some(v => adj[v].length !== 2)) continue;
      const ring = [st]; let prev = null, v = st;
      for (let n = 0; n < comp.length; n++) { const nx = adj[v][0] !== prev ? adj[v][0] : adj[v][1]; if (nx === st) break; ring.push(nx); prev = v; v = nx; }
      if (ring.length !== comp.length) continue;
      let A = 0, cx = 0, cy = 0;
      for (let i = 0; i < ring.length; i++) {
        const p = pos[ring[i]], q = pos[ring[(i + 1) % ring.length]], c = p.x * q.y - q.x * p.y;
        A += c; cx += (p.x + q.x) * c; cy += (p.y + q.y) * c;
      }
      if (Math.abs(A) < 1e-6) continue;
      out.push({ ids: ring, area: Math.abs(A) / 2, cx: cx / (3 * A), cy: cy / (3 * A) });
    }
    return out;
  }

  function fmt(v) { return (Math.round(v * 10) / 10).toString(); }

  // khớp affine (ảnh -> bản vẽ) từ các điểm đã giải, để đặt chữ ghi chú
  function fitAffine(pts, pos, scale) {
    const pr = pts.filter(p => pos[p.id]);
    if (pr.length < 3) return p => ({ x: p.x * scale, y: -p.y * scale });
    // [x y 1] * M = X
    const N = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bx = [0, 0, 0], by = [0, 0, 0];
    for (const p of pr) {
      const r = [p.x, p.y, 1], q = pos[p.id];
      for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) N[i][j] += r[i] * r[j]; bx[i] += r[i] * q.x; by[i] += r[i] * q.y; }
    }
    for (let i = 0; i < 3; i++) N[i][i] += 1e-9;
    const mx = solveDense(N.map(r => r.slice()), bx), my = solveDense(N.map(r => r.slice()), by);
    if (![...mx, ...my].every(Number.isFinite)) return p => ({ x: p.x * scale, y: -p.y * scale });
    return p => ({ x: mx[0] * p.x + mx[1] * p.y + mx[2], y: my[0] * p.x + my[1] * p.y + my[2] });
  }

  // ------------------------------------------------------------------ DXF
  // Bản vẽ trung gian: {lines:[{x1,y1,x2,y2,layer}], texts:[{x,y,h,s,rot,layer,align}], solids:[{pts,layer}]}
  function drawingFromPages(pages, opts) {
    opts = Object.assign({ gap: 2000 }, opts || {});
    const D = { lines: [], texts: [], solids: [], arcs: [] };
    let ox = 0;
    for (const pg of pages) {
      if (pg.kind === 'mb') { // mặt bằng
        const P = planDrawing(pg.rooms || [], { day: pg.day || 100, title: pg.name, phuDe: opts.phuDe, noiThat: pg.noiThat });
        const b = boxOf(P); mergeShift(D, P, ox - b.x0, -b.y0); ox += (b.x1 - b.x0) + opts.gap; continue;
      }
      const bg = pg.cad && opts.bg && opts.bg[pg.id];
      const sol = pg.cad ? cadSolve(pg) : solvePage(pg, opts);
      const ids = Object.keys(sol.pos);
      let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
      ids.forEach(k => { const p = sol.pos[k]; minx = Math.min(minx, p.x); miny = Math.min(miny, p.y); maxx = Math.max(maxx, p.x); maxy = Math.max(maxy, p.y); });
      if (bg) { minx = Math.min(minx, bg.box.x0); miny = Math.min(miny, bg.box.y0); maxx = Math.max(maxx, bg.box.x1); maxy = Math.max(maxy, bg.box.y1); }
      if (!ids.length && !bg) { minx = miny = 0; maxx = maxy = 1000; }
      const size = Math.max(maxx - minx, maxy - miny, 500);
      const th = niceH(size / 45);
      const dx = ox - minx, dy = -miny;
      const T = p => ({ x: p.x + dx, y: p.y + dy });
      if (bg) mergeShift(D, bg, dx, dy);
      const segById = {}; (pg.segs || []).forEach(s => { segById[s.id] = s; });
      // trọng tâm các điểm: ghi kích thước ra phía ngoài hình
      const cx = ids.reduce((t, k) => t + sol.pos[k].x, 0) / (ids.length || 1) + dx, cy = ids.reduce((t, k) => t + sol.pos[k].y, 0) / (ids.length || 1) + dy;
      for (const r of sol.segs) {
        const s = segById[r.id];
        const a = T(sol.pos[s.a]), b = T(sol.pos[s.b]);
        if (s.type !== 'dim') D.lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, layer: 'NET' });
        if (s.type === 'dim' || r.val) {
          const lech = pg.cad && r.val ? r.val - r.len : 0;
          const label = r.val ? fmtMM(r.val) + (pg.cad && Math.abs(lech) >= 1 ? ' (TK ' + fmtMM(r.len) + ')' : '') : '';
          const layDim = pg.cad && r.val && Math.abs(lech) > (opts.dungSai == null ? 10 : opts.dungSai) ? 'LECH' : 'KICH_THUOC';
          const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
          const out = ((a.x + b.x) / 2 - cx) * nx + ((a.y + b.y) / 2 - cy) * ny >= 0 ? 1 : -1;
          if (label || s.type === 'dim') addDim(D, a, b, label || fmtMM(r.len), th, out * (s.side || 1), s.type === 'dim' ? 0.5 : 2.8, layDim);
        }
      }
      for (const ar of sol.areas) {
        const c = T({ x: ar.cx, y: ar.cy });
        D.texts.push({ x: c.x, y: c.y, h: th * 1.2, s: 'S = ' + (ar.area / 1e6).toFixed(2) + ' m2', rot: 0, layer: 'DIEN_TICH', align: 1 });
      }
      const aff = fitAffine(pg.pts || [], sol.pos, sol.scale);
      for (const t of (pg.texts || [])) {
        const q = T(aff(t)); D.texts.push({ x: q.x, y: q.y, h: th, s: t.s, rot: 0, layer: 'GHI_CHU', align: 0 });
      }
      D.texts.push({ x: ox, y: -th * 6, h: th * 1.6, s: pg.name || 'Trang', rot: 0, layer: 'TIEU_DE', align: 0 });
      if (opts.phuDe) D.texts.push({ x: ox, y: -th * 8.5, h: th, s: opts.phuDe, rot: 0, layer: 'TIEU_DE', align: 0 });
      ox += (maxx - minx) + Math.max(opts.gap, size * 0.3);
    }
    return D;
  }

  // trang nền AutoCAD: toạ độ thật, không cần dựng; pg.cad = {k (điểm/mm), x0, y1}
  function cadSolve(pg) {
    const c = pg.cad, pos = {};
    (pg.pts || []).forEach(p => { pos[p.id] = { x: p.x / c.k + c.x0, y: c.y1 - p.y / c.k }; });
    const segs = (pg.segs || []).filter(s => pos[s.a] && pos[s.b] && s.a !== s.b).map(s => {
      const a = pos[s.a], b = pos[s.b], len = Math.hypot(b.x - a.x, b.y - a.y), val = (typeof s.val === 'number' && s.val > 0) ? s.val : null;
      return { id: s.id, len, val, resid: val ? len - val : 0, type: s.type };
    });
    return { pos, scale: 1 / c.k, segs, warn: [], areas: findAreas(pg, pos) };
  }
  function boxOf(P) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const e = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    P.lines.forEach(l => { e(l.x1, l.y1); e(l.x2, l.y2); }); (P.arcs || []).forEach(a => { e(a.x - a.r, a.y - a.r); e(a.x + a.r, a.y + a.r); }); P.texts.forEach(t => e(t.x, t.y));
    if (!Number.isFinite(x0)) return { x0: 0, y0: 0, x1: 1000, y1: 1000 };
    return { x0, y0, x1, y1 };
  }
  function mergeShift(D, P, dx, dy) {
    P.lines.forEach(l => D.lines.push(Object.assign({}, l, { x1: l.x1 + dx, y1: l.y1 + dy, x2: l.x2 + dx, y2: l.y2 + dy })));
    (P.arcs || []).forEach(a => D.arcs.push(Object.assign({}, a, { x: a.x + dx, y: a.y + dy })));
    P.texts.forEach(t => D.texts.push(Object.assign({}, t, { x: t.x + dx, y: t.y + dy })));
  }
  function niceH(h) { const c = [25, 35, 50, 70, 100, 150, 200, 250, 350, 500, 700, 1000]; for (const v of c) if (h <= v) return v; return 1000; }
  function fmtMM(v) { const r = Math.round(v); return String(r); }

  // kích thước kiểu kiến trúc: đường gióng, đường kích thước, gạch chéo 2 đầu, chữ phía trên
  function addDim(D, a, b, label, th, side, offK, lay) {
    lay = lay || 'KICH_THUOC';
    const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-6) return;
    const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
    // pháp tuyến bên trái (side=1) hoặc phải (-1)
    const nx = -uy * side, ny = ux * side;
    const off = th * (offK == null ? 1.6 : offK) + th;
    const ext = th * 0.6, gap = th * 0.3;
    const A = { x: a.x + nx * off, y: a.y + ny * off }, B = { x: b.x + nx * off, y: b.y + ny * off };
    if (offK > 0.6) {
      D.lines.push({ x1: a.x + nx * gap, y1: a.y + ny * gap, x2: A.x + nx * ext, y2: A.y + ny * ext, layer: lay });
      D.lines.push({ x1: b.x + nx * gap, y1: b.y + ny * gap, x2: B.x + nx * ext, y2: B.y + ny * ext, layer: lay });
    }
    D.lines.push({ x1: A.x - ux * ext * 0.5, y1: A.y - uy * ext * 0.5, x2: B.x + ux * ext * 0.5, y2: B.y + uy * ext * 0.5, layer: lay });
    const tk = th * 0.5; // gạch chéo 45°
    const tx = (ux + nx) * 0.7071 * tk, ty = (uy + ny) * 0.7071 * tk;
    [A, B].forEach(p => D.lines.push({ x1: p.x - tx, y1: p.y - ty, x2: p.x + tx, y2: p.y + ty, layer: lay }));
    D.texts.push(Object.assign(dimTextPos(A, B, nx, ny, th), { h: th, s: label, layer: lay, align: 1 }));
  }

  // vị trí chữ kích thước: giữa đường kích thước, nằm phía ngoài (phía n), chữ không bao giờ lộn ngược
  function dimTextPos(A, B, nx, ny, th) {
    let rot = Math.atan2(B.y - A.y, B.x - A.x) / DEG;
    if (rot > 90.01) rot -= 180; else if (rot <= -89.99) rot += 180;
    const r = rot * DEG, upx = -Math.sin(r), upy = Math.cos(r);
    const k = (upx * nx + upy * ny) >= 0 ? th * 0.3 : th * 1.3;
    return { x: (A.x + B.x) / 2 + nx * k, y: (A.y + B.y) / 2 + ny * k, rot: Math.round(rot * 1000) / 1000 };
  }

  // tên lớp R12: chữ không dấu, số, $ - _
  function lname(n) { n = String(n || '0').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9$_\-]/g, '_').toUpperCase(); return n.slice(0, 31) || '0'; }
  function dxfNum(v) { const r = Math.round(v * 1000) / 1000; return (Object.is(r, -0) ? 0 : r).toString(); }

  // chữ tiếng Việt -> \U+XXXX (AutoCAD hiểu trong TEXT)
  function dxfStr(s) {
    let o = '';
    for (const ch of String(s)) {
      const c = ch.codePointAt(0);
      if (c < 128) o += (ch === '\n' || ch === '\r') ? ' ' : ch;
      else if (c <= 0xffff) o += '\\U+' + c.toString(16).toUpperCase().padStart(4, '0');
      else o += '?';
    }
    return o;
  }

  const LAYERS = [['NET', 7], ['KICH_THUOC', 3], ['GHI_CHU', 2], ['TIEU_DE', 4], ['DIEN_TICH', 6], ['TUONG', 7], ['CUA', 1], ['PHONG', 2], ['LECH', 1], ['TUONG_3D', 8], ['SAN_3D', 9], ['KINH_3D', 5], ['NOI_THAT', 30], ['NOI_THAT_3D', 30]];

  function toDxf(D) {
    const o = [];
    const g = (c, v) => { o.push(String(c)); o.push(String(v)); };
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    const ext = (x, y) => { minx = Math.min(minx, x); miny = Math.min(miny, y); maxx = Math.max(maxx, x); maxy = Math.max(maxy, y); };
    D.lines.forEach(l => { ext(l.x1, l.y1); ext(l.x2, l.y2); });
    D.texts.forEach(t => ext(t.x, t.y));
    (D.arcs || []).forEach(a => { ext(a.x - a.r, a.y - a.r); ext(a.x + a.r, a.y + a.r); });
    (D.faces || []).forEach(f => f.p.forEach(q => ext(q[0], q[1])));
    if (!Number.isFinite(minx)) { minx = miny = 0; maxx = maxy = 1000; }
    g(0, 'SECTION'); g(2, 'HEADER');
    g(9, '$ACADVER'); g(1, 'AC1009');
    g(9, '$INSBASE'); g(10, 0); g(20, 0); g(30, 0);
    g(9, '$EXTMIN'); g(10, dxfNum(minx)); g(20, dxfNum(miny)); g(30, 0);
    g(9, '$EXTMAX'); g(10, dxfNum(maxx)); g(20, dxfNum(maxy)); g(30, 0);
    g(9, '$LIMMIN'); g(10, dxfNum(minx)); g(20, dxfNum(miny));
    g(9, '$LIMMAX'); g(10, dxfNum(maxx)); g(20, dxfNum(maxy));
    g(9, '$LUNITS'); g(70, 2); g(9, '$LUPREC'); g(70, 0);
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'TABLES');
    g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1);
    g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0);
    g(0, 'ENDTAB');
    const lay = LAYERS.slice(), seen = new Set(lay.map(l => l[0]).concat(['0']));
    [...D.lines, ...D.texts, ...(D.arcs || []), ...(D.faces || [])].forEach(e => { const n = lname(e.layer); if (!seen.has(n)) { seen.add(n); lay.push([n, 8]); } });
    g(0, 'TABLE'); g(2, 'LAYER'); g(70, lay.length + 1);
    g(0, 'LAYER'); g(2, '0'); g(70, 0); g(62, 7); g(6, 'CONTINUOUS');
    lay.forEach(([n, c]) => { g(0, 'LAYER'); g(2, n); g(70, 0); g(62, c); g(6, 'CONTINUOUS'); });
    g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1);
    g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, 0); g(41, 1); g(50, 0); g(71, 0); g(42, 2.5); g(3, 'arial.ttf'); g(4, '');
    g(0, 'ENDTAB');
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'ENTITIES');
    for (const l of D.lines) {
      g(0, 'LINE'); g(8, lname(l.layer));
      g(10, dxfNum(l.x1)); g(20, dxfNum(l.y1)); g(30, 0); g(11, dxfNum(l.x2)); g(21, dxfNum(l.y2)); g(31, 0);
    }
    for (const f of (D.faces || [])) {
      g(0, '3DFACE'); g(8, lname(f.layer));
      for (let i = 0; i < 4; i++) { const q = f.p[Math.min(i, f.p.length - 1)]; g(10 + i, dxfNum(q[0])); g(20 + i, dxfNum(q[1])); g(30 + i, dxfNum(q[2])); }
    }
    for (const a of (D.arcs || [])) {
      g(0, 'ARC'); g(8, lname(a.layer)); g(10, dxfNum(a.x)); g(20, dxfNum(a.y)); g(30, 0); g(40, dxfNum(a.r)); g(50, dxfNum(a.a1)); g(51, dxfNum(a.a2));
    }
    for (const t of D.texts) {
      g(0, 'TEXT'); g(8, lname(t.layer));
      g(10, dxfNum(t.x)); g(20, dxfNum(t.y)); g(30, 0); g(40, dxfNum(t.h)); g(1, dxfStr(t.s));
      if (t.rot) g(50, dxfNum(t.rot));
      g(7, 'STANDARD');
      if (t.align) { g(72, t.align); g(11, dxfNum(t.x)); g(21, dxfNum(t.y)); g(31, 0); }
    }
    g(0, 'ENDSEC'); g(0, 'EOF');
    return o.join('\r\n') + '\r\n';
  }

  function pagesToDxf(pages, opts) { return toDxf(drawingFromPages(pages, opts)); }

  // ------------------------------------------------------------------ mặt bằng (kiểu MagicPlan)
  // phòng = { id, ten, x, y, rot (độ), cao (mm), walls:[{len (mm, đo lọt lòng), turn (độ, rẽ trái +)}], mo:[{wall, loai:'cua'|'cuaso'|'lo', cach, rong, cao, lat}] }
  // tường đi ngược chiều kim đồng hồ (rẽ trái 90°), phòng đo lọt lòng; tường dày ra phía ngoài
  function roomLocal(room) {
    const pts = [{ x: 0, y: 0 }]; let h = 0, x = 0, y = 0;
    const ws = room.walls || [];
    ws.forEach((w, i) => { x += w.len * Math.cos(h * DEG); y += w.len * Math.sin(h * DEG); if (i < ws.length - 1) pts.push({ x, y }); h += (w.turn == null ? 90 : w.turn); });
    return { pts, closeErr: Math.hypot(x, y) };
  }
  function roomWorld(room) {
    const L = roomLocal(room), r = (room.rot || 0) * DEG, c = Math.cos(r), s = Math.sin(r);
    return { pts: L.pts.map(p => ({ x: (room.x || 0) + p.x * c - p.y * s, y: (room.y || 0) + p.x * s + p.y * c })), closeErr: L.closeErr };
  }
  function polyArea(pts) { let a = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; a += p.x * q.y - q.x * p.y; } return a / 2; }
  function polyCentroid(pts) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], k = p.x * q.y - q.x * p.y; a += k; cx += (p.x + q.x) * k; cy += (p.y + q.y) * k; }
    if (Math.abs(a) < 1e-9) { const n = pts.length || 1; return { x: pts.reduce((t, p) => t + p.x, 0) / n, y: pts.reduce((t, p) => t + p.y, 0) / n }; }
    return { x: cx / (3 * a), y: cy / (3 * a) };
  }
  // dời đa giác ra ngoài d (đa giác ngược chiều kim đồng hồ)
  function offsetPoly(pts, d) {
    const n = pts.length, sgn = polyArea(pts) >= 0 ? 1 : -1, out = [];
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
      const n1 = nrm(p0, p1, sgn), n2 = nrm(p1, p2, sgn);
      const a = { x: p0.x + n1.x * d, y: p0.y + n1.y * d }, b = { x: p1.x + n1.x * d, y: p1.y + n1.y * d };
      const c = { x: p1.x + n2.x * d, y: p1.y + n2.y * d }, e = { x: p2.x + n2.x * d, y: p2.y + n2.y * d };
      out.push(intersect(a, b, c, e) || b);
    }
    return out;
  }
  function nrm(a, b, sgn) { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.y - a.y) / L * sgn, y: -(b.x - a.x) / L * sgn }; } // bên phải = ngoài với đa giác CCW
  function intersect(a, b, c, d) {
    const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y }, den = r.x * s.y - r.y * s.x;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / den;
    return { x: a.x + r.x * t, y: a.y + r.y * t };
  }
  function roomStats(room) {
    const W = roomWorld(room), A = Math.abs(polyArea(W.pts));
    const per = (room.walls || []).reduce((t, w) => t + (w.len || 0), 0);
    const cao = room.cao || 0;
    const mo = (room.mo || []).reduce((t, m) => t + (m.rong || 0) * (m.cao || 0), 0);
    return { dienTich: A / 1e6, chuVi: per / 1000, tuong: cao ? Math.max(0, per * cao - mo) / 1e6 : 0, theTich: cao ? A * cao / 1e9 : 0, closeErr: W.closeErr };
  }
  // đa giác vẽ tay (toạ độ thế giới) → phòng {x, y, rot, walls}; tự đổi sang ngược chiều kim đồng hồ
  function polyToRoom(pts) {
    let P = pts.map(p => ({ x: p.x, y: p.y })).filter((p, i, a) => i === 0 || Math.hypot(p.x - a[i - 1].x, p.y - a[i - 1].y) > 1);
    if (P.length > 2 && Math.hypot(P[0].x - P[P.length - 1].x, P[0].y - P[P.length - 1].y) < 1) P.pop();
    if (P.length < 3) return null;
    if (polyArea(P) < 0) P = [P[0]].concat(P.slice(1).reverse());
    const n = P.length, head = i => { const a = P[i], b = P[(i + 1) % n]; return Math.atan2(b.y - a.y, b.x - a.x) / DEG; };
    const walls = [];
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n]; let t = head((i + 1) % n) - head(i); t = ((t + 540) % 360) - 180;
      walls.push({ len: Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 10) / 10, turn: Math.round(t * 100) / 100 });
    }
    return { x: P[0].x, y: P[0].y, rot: Math.round(head(0) * 100) / 100, walls };
  }
  // khung chữ nhật / chữ L
  function roomRect(dai, rong) { return [{ len: dai, turn: 90 }, { len: rong, turn: 90 }, { len: dai, turn: 90 }, { len: rong, turn: 90 }]; }
  // chữ L: tổng dài A, tổng rộng B, khuyết a x b ở góc trên phải
  function roomL(A, B, a, b) { return [{ len: A, turn: 90 }, { len: B - b, turn: 90 }, { len: a, turn: -90 }, { len: b, turn: 90 }, { len: A - a, turn: 90 }, { len: B, turn: 90 }]; }
  // tính tường cuối để khép kín (độ dài + góc rẽ của tường trước nó)
  function closeRoom(walls) {
    const ws = walls.slice(0, -1).map(w => Object.assign({}, w));
    let h = 0, x = 0, y = 0;
    ws.forEach(w => { x += w.len * Math.cos(h * DEG); y += w.len * Math.sin(h * DEG); h += (w.turn == null ? 90 : w.turn); });
    const len = Math.hypot(x, y), dir = Math.atan2(-y, -x) / DEG;
    if (ws.length) { const prevH = h - ws[ws.length - 1].turn; let t = dir - prevH; t = ((t + 540) % 360) - 180; ws[ws.length - 1].turn = Math.round(t * 100) / 100; h = prevH + t; }
    let last = 0 - (h + 0); last = ((last + 540) % 360) - 180; // rẽ về hướng ban đầu
    if (last <= -179.99) last = 180;
    ws.push({ len: Math.round(len * 10) / 10, turn: Math.round(last * 100) / 100 });
    return ws;
  }

  // ------------------------------------------------------------------ mô hình 3D mặt bằng (tường đùn cao, lỗ cửa, kính, sàn)
  // trả về { faces:[{p:[[x,y,z]…], k:'tuong'|'san'|'kinh'|'cat'}], labels:[{x,y,z,s}] } (mm, z lên)
  function plan3D(rooms, opts) {
    opts = Object.assign({ day: 100, cao: 3000, catCao: 0 }, opts || {});
    const F = [], labels = [];
    const Q = (k, ...p) => F.push({ k, p });
    for (const room of rooms) {
      const pin = roomWorld(room).pts, n = pin.length; if (n < 3) continue;
      let H = room.cao || opts.cao; const catH = opts.catCao > 0 && opts.catCao < H ? opts.catCao : 0; if (catH) H = catH;
      const pout = offsetPoly(pin, opts.day), sg = polyArea(pin) >= 0 ? 1 : -1;
      const cSan = room.san && SAN[room.san] ? SAN[room.san].c : null, cTuong = hexRgb(room.mauTuong);
      triangulate(pin).forEach(t => { Q('san', ...t.map(q => [q.x, q.y, 0])); if (cSan) F[F.length - 1].c = cSan; });
      const c = polyCentroid(pin); labels.push({ x: c.x, y: c.y, z: 10, s: (room.ten || '') + ' ' + (Math.abs(polyArea(pin)) / 1e6).toFixed(1) + ' m²' });
      for (let i = 0; i < n; i++) {
        const a = pin[i], b = pin[(i + 1) % n], A = pout[i], B = pout[(i + 1) % n];
        const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-6) continue;
        const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, ox = uy * opts.day * sg, oy = -ux * opts.day * sg;
        const ta = (A.x - a.x) * ux + (A.y - a.y) * uy, tb = (B.x - a.x) * ux + (B.y - a.y) * uy;
        const inn = t => [a.x + ux * t, a.y + uy * t], out = t => [a.x + ux * t + ox, a.y + uy * t + oy];
        const khoi = (s, e, z0, z1, kTop) => { // lăng trụ tường từ s..e (theo mép trong), cao z0..z1
          if (e - s < 0.5 || z1 - z0 < 0.5) return;
          const so = s <= 1e-6 ? ta : s, eo = e >= L - 1e-6 ? tb : e;
          const i0 = inn(s), i1 = inn(e), o0 = out(so), o1 = out(eo);
          const P = (q, z) => [q[0], q[1], z];
          Q('tuong', P(i0, z0), P(i1, z0), P(i1, z1), P(i0, z1)); if (cTuong) F[F.length - 1].c = cTuong;
          Q('tuong', P(o0, z0), P(o1, z0), P(o1, z1), P(o0, z1));
          Q(kTop ? 'cat' : 'tuong', P(i0, z1), P(i1, z1), P(o1, z1), P(o0, z1));
          if (z0 > 0) Q('tuong', P(i0, z0), P(i1, z0), P(o1, z0), P(o0, z0));
          Q('tuong', P(i0, z0), P(o0, z0), P(o0, z1), P(i0, z1));
          Q('tuong', P(i1, z0), P(o1, z0), P(o1, z1), P(i1, z1));
        };
        const gaps = (room.mo || []).filter(m => m.wall === i).map(m => {
          const s = Math.max(0, m.cach || 0), e = Math.min(L, (m.cach || 0) + (m.rong || 0));
          const z0 = m.loai === 'cuaso' ? (m.ngach == null ? 900 : m.ngach) : 0, z1 = z0 + (m.cao || (m.loai === 'cuaso' ? 1200 : 2100));
          return { s, e, z0, z1, m };
        }).filter(g => g.e > g.s).sort((p, q) => p.s - q.s);
        let t0 = 0;
        for (const g of gaps) {
          khoi(t0, g.s, 0, H, catH);
          khoi(g.s, g.e, 0, Math.min(g.z0, H), false);
          khoi(g.s, g.e, Math.min(g.z1, H), H, catH);
          if (g.m.loai === 'cuaso' && g.z0 < H) { const k = 0.5, z1 = Math.min(g.z1, H); Q('kinh', [a.x + ux * g.s + ox * k, a.y + uy * g.s + oy * k, g.z0], [a.x + ux * g.e + ox * k, a.y + uy * g.e + oy * k, g.z0], [a.x + ux * g.e + ox * k, a.y + uy * g.e + oy * k, z1], [a.x + ux * g.s + ox * k, a.y + uy * g.s + oy * k, z1]); }
          t0 = Math.max(t0, g.e);
        }
        khoi(t0, L, 0, H, catH);
      }
    }
    for (const it of opts.noiThat || []) {
      const T = ntXform(it);
      for (const [x0, y0, z0, x1, y1, z1, c] of ntBoxes(it)) {
        const p = [T(x0, y0), T(x1, y0), T(x1, y1), T(x0, y1)], P = (q, z) => [q.x, q.y, z];
        const add = (...q) => F.push({ k: 'nt', c, p: q });
        add(P(p[0], z1), P(p[1], z1), P(p[2], z1), P(p[3], z1));
        if (z0 > 1) add(P(p[0], z0), P(p[1], z0), P(p[2], z0), P(p[3], z0));
        for (let i = 0; i < 4; i++) { const a = p[i], b = p[(i + 1) % 4]; add(P(a, z0), P(b, z0), P(b, z1), P(a, z1)); }
      }
    }
    return { faces: F, labels };
  }
  // chia đa giác đơn thành tam giác (cắt tai)
  function triangulate(pts) {
    const P = pts.slice(); if (polyArea(P) < 0) P.reverse();
    const out = []; let guard = 0;
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    while (P.length > 3 && guard++ < 1000) {
      let cut = false;
      for (let i = 0; i < P.length; i++) {
        const a = P[(i - 1 + P.length) % P.length], b = P[i], c = P[(i + 1) % P.length];
        if (cross(a, b, c) <= 1e-9) continue;
        if (P.some(q => q !== a && q !== b && q !== c && cross(a, b, q) > 0 && cross(b, c, q) > 0 && cross(c, a, q) > 0)) continue;
        out.push([a, b, c]); P.splice(i, 1); cut = true; break;
      }
      if (!cut) break;
    }
    if (P.length >= 3) for (let i = 1; i < P.length - 1; i++) out.push([P[0], P[i], P[i + 1]]);
    return out;
  }
  // DXF 3D (3DFACE) từ mô hình 3D
  function plan3DDxf(rooms, opts) {
    const M = plan3D(rooms, opts), lay = { tuong: 'TUONG_3D', cat: 'TUONG_3D', san: 'SAN_3D', kinh: 'KINH_3D', nt: 'NOI_THAT_3D' };
    const faces = [];
    M.faces.forEach(f => { (f.p.length <= 4 ? [f.p] : triangulate(f.p.map(q => ({ x: q[0], y: q[1], z: q[2] }))).map(t => t.map(q => [q.x, q.y, q.z]))).forEach(p => faces.push({ p, layer: lay[f.k] })); });
    return toDxf({ lines: [], arcs: [], texts: M.labels.map(l => ({ x: l.x, y: l.y, h: 200, s: l.s, rot: 0, layer: 'PHONG', align: 1 })), faces });
  }

  // ------------------------------------------------------------------ số từ thước kiểu "bàn phím Bluetooth" (Reekon T1, …)
  // "1234", "1234 mm", "123.4cm", "1.234 m", "4' 3 1/2\"", "51 1/2\"", "51.5 in", "4.25 ft", "5 3/8" → mm (macDinh = đơn vị khi không ghi)
  function parseKeyed(str, macDinh) {
    let s = String(str || '').trim().toLowerCase().replace(/,/g, '.').replace(/[″“”]/g, '"').replace(/[′‘’]/g, "'").replace(/\s+/g, ' ');
    if (!s) return null;
    const frac = t => { t = t.trim(); if (!t) return 0; let v = 0; for (const w of t.split(' ')) { if (!w) continue; const m = w.match(/^(\d+)\/(\d+)$/); if (m) { if (+m[2] === 0) return NaN; v += m[1] / m[2]; } else if (/^-?\d*\.?\d+$/.test(w)) v += parseFloat(w); else return NaN; } return v; };
    let m = s.match(/^(-?[\d.]+)\s*'\s*-?\s*([\d./ ]*)\s*(?:"|in)?$/); // feet + inch
    if (m) { const ft = parseFloat(m[1]), inch = frac(m[2] || ''); return Number.isFinite(ft) && Number.isFinite(inch) ? (ft * 12 + inch) * 25.4 : null; }
    m = s.match(/^([\d./ -]+?)\s*(mm|cm|dm|m|in|inch|"|ft|')?$/);
    if (!m) return null;
    const v = frac(m[1].replace(/-/g, ' ')); if (!Number.isFinite(v)) return null;
    const u = m[2] || (/\//.test(m[1]) ? 'in' : (macDinh || 'mm'));
    const k = { mm: 1, cm: 10, dm: 100, m: 1000, in: 25.4, inch: 25.4, '"': 25.4, ft: 304.8, "'": 304.8 }[u];
    return v * k;
  }


  // ------------------------------------------------------------------ nội thất (đồ đặt trên mặt bằng)
  // món đồ: { id, loai, ten, x, y (tâm, mm), rot (độ), w (ngang), d (sâu), h (cao) } — lưng ở phía -d/2 (sát tường)
  const NOI_THAT = [
    { nhom: 'Phòng ngủ', ds: [['giuong_doi', 'Giường đôi', 1600, 2000, 450], ['giuong_don', 'Giường đơn', 1200, 2000, 450], ['tu_ao', 'Tủ quần áo', 1800, 600, 2200], ['giuong_tang', 'Giường tầng', 1200, 2000, 1700], ['tab', 'Tab đầu giường', 450, 400, 500], ['ban_phan', 'Bàn phấn', 1000, 450, 750]] },
    { nhom: 'Phòng khách', ds: [['sofa3', 'Sofa 3 chỗ', 2100, 900, 850], ['sofa_l', 'Sofa góc L', 2600, 1700, 850], ['ghe_don', 'Ghế bành', 850, 850, 850], ['ban_tra', 'Bàn trà', 1100, 600, 420], ['ke_tv', 'Kệ TV', 1800, 400, 500], ['tu_giay', 'Tủ giày', 1000, 350, 1000], ['tu_trung_bay', 'Tủ trưng bày', 1200, 400, 1800], ['tham', 'Thảm', 2000, 1400, 10]] },
    { nhom: 'Bếp & ăn', ds: [['tu_bep', 'Tủ bếp dưới', 2400, 600, 850], ['tu_bep_tren', 'Tủ bếp trên', 2400, 350, 700], ['tu_lanh', 'Tủ lạnh', 700, 700, 1800], ['ban_an4', 'Bàn ăn 4 ghế', 1400, 800, 750], ['ban_an6', 'Bàn ăn 6 ghế', 1800, 900, 750], ['ban_tron', 'Bàn tròn', 1000, 1000, 750], ['ghe_an', 'Ghế ăn', 450, 480, 900]] },
    { nhom: 'Vệ sinh', ds: [['bon_cau', 'Bồn cầu', 400, 700, 750], ['lavabo', 'Lavabo', 600, 450, 850], ['tam_dung', 'Tắm đứng', 900, 900, 2000], ['bon_tam', 'Bồn tắm', 1600, 750, 550], ['may_giat', 'Máy giặt', 600, 600, 850]] },
    { nhom: 'Làm việc & khác', ds: [['ban_lv', 'Bàn làm việc', 1200, 600, 750], ['ghe', 'Ghế', 450, 450, 850], ['ke_sach', 'Kệ sách', 900, 350, 1800], ['cay', 'Chậu cây', 500, 500, 1200], ['dieu_hoa', 'Điều hòa', 900, 250, 300]] },
  ];
  const NT = {}; NOI_THAT.forEach(g => g.ds.forEach(([loai, ten, w, d, h]) => { NT[loai] = { loai, ten, w, d, h, nhom: g.nhom }; }));
  function ntNew(loai, x, y, rot) { const m = NT[loai] || { loai, ten: loai, w: 600, d: 600, h: 750 }; return { id: 'n' + Math.random().toString(36).slice(2, 8), loai: m.loai, ten: m.ten, x: x || 0, y: y || 0, rot: rot || 0, w: m.w, d: m.d, h: m.h }; }
  function hexRgb(h) { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  const SAN = { go: { ten: 'Sàn gỗ', c: [181, 135, 88] }, gach: { ten: 'Gạch men', c: [222, 216, 204] }, da: { ten: 'Đá', c: [196, 198, 204] }, xm: { ten: 'Xi măng', c: [150, 150, 148] }, tham: { ten: 'Thảm', c: [128, 104, 92] } };
  function ntXform(it) { const r = (it.rot || 0) * DEG, c = Math.cos(r), s = Math.sin(r); return (lx, ly) => ({ x: it.x + lx * c - ly * s, y: it.y + lx * s + ly * c }); }
  function ntCorners(it) { const T = ntXform(it), w = it.w / 2, d = it.d / 2; return [T(-w, -d), T(w, -d), T(w, d), T(-w, d)]; }
  // ký hiệu 2D (toạ độ cục bộ): đoạn thẳng + vòng tròn
  function ntSymbol(it) {
    const w = it.w / 2, d = it.d / 2, L = [], C = [];
    const R = (x0, y0, x1, y1) => { L.push([x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]); };
    const ln = (a, b, c, e) => L.push([a, b, c, e]);
    switch (it.loai) {
      case 'giuong_doi': case 'giuong_don': {
        R(-w, -d, w, d); const pw = it.loai === 'giuong_doi' ? (it.w - 300) / 2 : it.w - 300;
        R(-w, -d, w, -d + 60); // đầu giường
        if (it.loai === 'giuong_doi') { R(-w + 100, -d + 110, -w + 100 + pw, -d + 450); R(w - 100 - pw, -d + 110, w - 100, -d + 450); } else R(-w + 150, -d + 110, w - 150, -d + 450);
        ln(-w, -d + it.d * 0.35, w, -d + it.d * 0.35); ln(-w, -d + it.d * 0.35, -w + 250, -d + it.d * 0.35 + 250); break;
      }
      case 'sofa3': case 'ghe_don': {
        R(-w, -d, w, d); const a = Math.min(180, it.w * 0.12), b = Math.min(220, it.d * 0.25);
        R(-w, -d, w, -d + b); R(-w, -d + b, -w + a, d); R(w - a, -d + b, w, d);
        if (it.loai === 'sofa3') { const k = (it.w - 2 * a) / 3; ln(-w + a + k, -d + b, -w + a + k, d); ln(-w + a + 2 * k, -d + b, -w + a + 2 * k, d); }
        break;
      }
      case 'sofa_l': { const b = 220, s = 900; L.push([-w, -d, w, -d], [w, -d, w, -d + s], [w, -d + s, -w + s, -d + s], [-w + s, -d + s, -w + s, d], [-w + s, d, -w, d], [-w, d, -w, -d]); L.push([-w, -d + b, w, -d + b], [-w + b, -d + b, -w + b, d]); break; }
      case 'ban_an4': case 'ban_an6': {
        R(-w, -d, w, d); const n = it.loai === 'ban_an6' ? 3 : 2, cw = 420, cd = 400, gap = it.w / n;
        for (let i = 0; i < n; i++) { const cx = -w + gap * (i + 0.5); R(cx - cw / 2, -d - cd - 50, cx + cw / 2, -d - 50); R(cx - cw / 2, d + 50, cx + cw / 2, d + cd + 50); }
        break;
      }
      case 'ban_tron': C.push([0, 0, Math.min(w, d)]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, r = Math.min(w, d) + 250; C.push([Math.cos(a) * r, Math.sin(a) * r, 210]); } break;
      case 'tu_ao': case 'ke_sach': R(-w, -d, w, d); ln(-w, d, w, -d); if (it.loai === 'tu_ao') ln(0, -d, 0, d); break;
      case 'tu_lanh': case 'may_giat': R(-w, -d, w, d); if (it.loai === 'tu_lanh') { ln(-w, -d, w, d); ln(-w, d, w, -d); } else C.push([0, 40, Math.min(w, d) * 0.65]); break;
      case 'tu_bep': { R(-w, -d, w, d); ln(-w, d - 40, w, d - 40); const k = Math.min(260, it.w / 6); if (it.w >= 1800) { [[-w + 500, -60], [-w + 500 + 2 * k, -60]].forEach(([cx, cy]) => { C.push([cx, cy, 90]); }); R(w - 1000, -d + 80, w - 200, d - 120); } break; }
      case 'tu_bep_tren': case 'dieu_hoa': R(-w, -d, w, d); L.push([-w, -d, w, d]); break;
      case 'bon_cau': R(-w, -d, w, -d + 200); C.push([0, -d + 200 + (it.d - 200) / 2, Math.min(w * 0.9, (it.d - 200) / 2)]); break;
      case 'lavabo': R(-w, -d, w, d); C.push([0, 20, Math.min(w, d) * 0.6]); break;
      case 'tam_dung': R(-w, -d, w, d); ln(-w, -d, w, d); C.push([0, 0, 40]); break;
      case 'bon_tam': R(-w, -d, w, d); R(-w + 80, -d + 80, w - 80, d - 80); C.push([w - 250, 0, 35]); break;
      case 'cay': C.push([0, 0, Math.min(w, d)]); C.push([0, 0, Math.min(w, d) * 0.45]); break;
      case 'ghe': case 'ghe_an': R(-w, -d, w, d); R(-w, -d, w, -d + 80); break;
      case 'giuong_tang': R(-w, -d, w, d); R(-w + 80, -d + 100, w - 80, -d + 400); ln(-w, -d, w, d); break;
      case 'tu_giay': case 'tu_trung_bay': R(-w, -d, w, d); ln(-w, d, w, -d); break;
      case 'ke_tv': R(-w, -d, w, d); ln(-w * 0.8, -d + 40, w * 0.8, -d + 40); break;
      default: R(-w, -d, w, d);
    }
    return { L, C };
  }
  // khối 3D cục bộ [x0,y0,z0,x1,y1,z1, màu]
  function ntBoxes(it) {
    const w = it.w / 2, d = it.d / 2, h = it.h || 750, B = [];
    const go = [168, 124, 82], trang = [235, 235, 232], vai = [120, 128, 150], ga = [226, 222, 214], ti = [90, 92, 98], xanh = [96, 150, 90];
    const b = (x0, y0, z0, x1, y1, z1, c) => B.push([x0, y0, z0, x1, y1, z1, c]);
    const chan4 = (x0, y0, x1, y1, z1, t, c) => { b(x0, y0, 0, x0 + t, y0 + t, z1, c); b(x1 - t, y0, 0, x1, y0 + t, z1, c); b(x0, y1 - t, 0, x0 + t, y1, z1, c); b(x1 - t, y1 - t, 0, x1, y1, z1, c); };
    switch (it.loai) {
      case 'giuong_doi': case 'giuong_don': b(-w, -d, 0, w, d, 300, go); b(-w + 20, -d + 60, 300, w - 20, d - 20, h, ga); b(-w, -d, 0, w, -d + 60, 1000, go);
        if (it.loai === 'giuong_doi') { const pw = (it.w - 300) / 2; b(-w + 100, -d + 110, h, -w + 100 + pw, -d + 450, h + 120, trang); b(w - 100 - pw, -d + 110, h, w - 100, -d + 450, h + 120, trang); } else b(-w + 150, -d + 110, h, w - 150, -d + 450, h + 120, trang);
        b(-w + 10, -d + it.d * 0.35, h, w - 10, d - 10, h + 40, [150, 170, 200]); break;
      case 'sofa3': case 'ghe_don': { const a = Math.min(180, it.w * 0.12), bb = Math.min(220, it.d * 0.25); b(-w, -d, 0, w, d, 420, vai); b(-w, -d, 420, w, -d + bb, h, vai); b(-w, -d + bb, 420, -w + a, d, 600, vai); b(w - a, -d + bb, 420, w, d, 600, vai); break; }
      case 'sofa_l': { const s = 900; b(-w, -d, 0, w, -d + s, 420, vai); b(-w, -d + s, 0, -w + s, d, 420, vai); b(-w, -d, 420, w, -d + 220, h, vai); b(-w, -d + 220, 420, -w + 220, d, h, vai); break; }
      case 'ban_an4': case 'ban_an6': case 'ban_lv': case 'ban_tra': case 'ban_phan': {
        b(-w, -d, h - 30, w, d, h, go); chan4(-w + 30, -d + 30, w - 30, d - 30, h - 30, 50, go);
        if (it.loai === 'ban_an4' || it.loai === 'ban_an6') { const n = it.loai === 'ban_an6' ? 3 : 2, gap = it.w / n; for (let i = 0; i < n; i++) { const cx = -w + gap * (i + 0.5); [[-d - 450, -d - 50, -d - 450], [d + 50, d + 450, d + 410]].forEach(([y0, y1, yb]) => { b(cx - 210, y0, 0, cx + 210, y1, 450, vai); b(cx - 210, yb, 450, cx + 210, yb + 40, 900, vai); }); } }
        break;
      }
      case 'ban_tron': { const r = Math.min(w, d) * 0.7; b(-r, -r, h - 30, r, r, h, go); b(-40, -40, 0, 40, 40, h - 30, go); break; }
      case 'tu_bep': b(-w, -d, 0, w, d, h - 30, trang); b(-w, -d, h - 30, w, d + 20, h, ti); break;
      case 'tu_bep_tren': b(-w, -d, 1500, w, d, 1500 + h, trang); break;
      case 'dieu_hoa': b(-w, -d, 2200, w, d, 2200 + h, trang); break;
      case 'tu_lanh': case 'may_giat': case 'lavabo': b(-w, -d, 0, w, d, h, it.loai === 'tu_lanh' ? [200, 204, 210] : trang); break;
      case 'bon_cau': b(-w, -d, 0, w, -d + 200, h, trang); b(-w + 20, -d + 200, 0, w - 20, d, 400, trang); break;
      case 'tam_dung': b(-w, -d, 0, w, d, 60, trang); b(-w, d - 10, 60, w, d, h, [170, 210, 235]); b(w - 10, -d, 60, w, d, h, [170, 210, 235]); break;
      case 'bon_tam': b(-w, -d, 0, w, d, h, trang); break;
      case 'tham': b(-w, -d, 0, w, d, Math.max(5, h), [178, 90, 70]); break;
      case 'cay': { const r = Math.min(w, d); b(-r * 0.5, -r * 0.5, 0, r * 0.5, r * 0.5, 350, [140, 90, 60]); b(-r, -r, 350, r, r, h, xanh); break; }
      case 'ghe': case 'ghe_an': b(-w, -d, 0, w, d, 450, it.loai === 'ghe_an' ? go : vai); b(-w, -d, 450, w, -d + 60, h, it.loai === 'ghe_an' ? go : vai); break;
      case 'giuong_tang': b(-w, -d, 0, w, d, 350, go); b(-w + 20, -d + 20, 350, w - 20, d - 20, 500, ga); b(-w, -d, 1250, w, d, 1400, go); b(-w + 20, -d + 20, 1400, w - 20, d - 20, 1550, ga); chan4(-w, -d, w, d, h, 70, go); break;
      case 'tu_trung_bay': b(-w, -d, 0, w, d, 800, go); b(-w, -d, 800, w, -d + 40, h, go); b(-w, -d, h - 40, w, d, h, go); b(-w + 20, -d + 40, 800, w - 20, d, h - 40, [190, 220, 235]); break;
      case 'tu_ao': case 'ke_sach': case 'ke_tv': case 'tab': b(-w, -d, 0, w, d, h, go); break;
      default: b(-w, -d, 0, w, d, h, go);
    }
    const m = hexRgb(it.mau);
    if (m && B.length) { const goc = B[0][6]; B.forEach(x => { if (x[6] === goc) x[6] = m; }); }
    return B;
  }
  // tự áp sát tường: lưng đồ (phía -d/2) dựa vào tường gần nhất trong khoảng tol (mm)
  function ntSnapWall(it, rooms, tol) {
    let best = null;
    for (const room of rooms) {
      const pin = roomWorld(room).pts, n = pin.length, sg = polyArea(pin) >= 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = pin[i], b = pin[(i + 1) % n], L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1) continue;
        const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy * sg, ny = ux * sg; // pháp tuyến vào trong phòng
        const t = (it.x - a.x) * ux + (it.y - a.y) * uy, dist = (it.x - a.x) * nx + (it.y - a.y) * ny;
        if (t < -it.w / 2 || t > L + it.w / 2) continue;
        // quay đồ: trục +y cục bộ trùng pháp tuyến vào phòng
        const rot = Math.atan2(ny, nx) / DEG - 90;
        const err = Math.abs(dist - it.d / 2);
        if (err < tol && (!best || err < best.err)) best = { err, rot, x: a.x + ux * t + nx * it.d / 2, y: a.y + uy * t + ny * it.d / 2, wall: i, room: room.id, t, L, ux, uy };
      }
    }
    if (!best) return null;
    // không cho thò ra ngoài hai đầu tường
    let t = best.t; t = Math.max(it.w / 2, Math.min(best.L - it.w / 2, t));
    const dt = t - best.t;
    return { rot: Math.round(((best.rot % 360) + 360) % 360 * 100) / 100, x: best.x + best.ux * dt, y: best.y + best.uy * dt, room: best.room, wall: best.wall };
  }
  // hai hình chữ nhật xoay có chồng lên nhau không (trục tách)
  function ntOverlap(a, b, gap) {
    const A = ntCorners(a), B = ntCorners(b), g = gap || 0;
    for (const P of [A, B]) for (let i = 0; i < 4; i++) {
      const p = P[i], q = P[(i + 1) % 4], nx = -(q.y - p.y), ny = q.x - p.x, L = Math.hypot(nx, ny) || 1;
      const pr = Z => Z.map(c => (c.x * nx + c.y * ny) / L);
      const a1 = pr(A), b1 = pr(B);
      if (Math.max(...a1) + g <= Math.min(...b1) || Math.max(...b1) + g <= Math.min(...a1)) return false;
    }
    return true;
  }
  // tìm chỗ trống sát tường trong phòng cho món đồ (tường dài trước, gần giữa tường trước)
  const NT_GIUA = ['ban_tra', 'ban_an4', 'ban_an6', 'ban_tron', 'tham'];
  function ntAutoPlace(it, room, others) {
    const pin = roomWorld(room).pts, n = pin.length, sg = polyArea(pin) >= 0 ? 1 : -1;
    // vùng cấm: cánh cửa đi quét, trước cửa sổ (với đồ cao hơn bậu cửa)
    const cam = [];
    (room.mo || []).forEach(m => {
      const a = pin[m.wall], b = pin[(m.wall + 1) % n]; if (!a || !b) return;
      const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy * sg, ny = ux * sg;
      const t = (m.cach || 0) + (m.rong || 0) / 2, dd = m.loai === 'cuaso' ? 300 : (m.rong || 900);
      cam.push({ x: a.x + ux * t + nx * dd / 2, y: a.y + uy * t + ny * dd / 2, w: (m.rong || 900) + (m.loai === 'cuaso' ? 0 : 100), d: dd, rot: Math.atan2(uy, ux) / DEG, cs: m.loai === 'cuaso' ? (m.ngach == null ? 900 : m.ngach) : -1 });
    });
    const ok = cand => ntCorners(cand).every(c => pointInPoly(c, pin, 2)) && !(others || []).some(o => o.loai !== 'tham' && cand.loai !== 'tham' && ntOverlap(cand, o, 1))
      && !(cand.loai !== 'tham' && cam.some(z => (z.cs < 0 || (cand.h || 0) > z.cs) && ntOverlap(cand, z, 1)));
    if (NT_GIUA.includes(it.loai)) {
      const c = polyCentroid(pin);
      for (let r = 0; r < 4000; r += 200) for (let k = 0; k < (r ? 8 : 1); k++) { const a = k * Math.PI / 4, cand = Object.assign({}, it, { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r, rot: room.rot || 0 }); if (ok(cand)) return cand; }
      return Object.assign({}, it, { x: c.x, y: c.y });
    }
    const walls = [];
    for (let i = 0; i < n; i++) { const a = pin[i], b = pin[(i + 1) % n], L = Math.hypot(b.x - a.x, b.y - a.y); if (L >= it.w) walls.push({ a, b, L }); }
    walls.sort((p, q) => q.L - p.L);
    for (const { a, b, L } of walls) {
      const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy * sg, ny = ux * sg, rot = ((Math.atan2(ny, nx) / DEG - 90) % 360 + 360) % 360;
      const ts = []; for (let t = it.w / 2; t <= L - it.w / 2 + 1e-6; t += 50) ts.push(t);
      ts.sort((p, q) => Math.abs(p - L / 2) - Math.abs(q - L / 2));
      for (const t of ts) { const cand = Object.assign({}, it, { rot: Math.round(rot * 100) / 100, x: a.x + ux * t + nx * it.d / 2, y: a.y + uy * t + ny * it.d / 2 }); if (ok(cand)) return cand; }
    }
    const c = polyCentroid(pin); return Object.assign({}, it, { x: c.x, y: c.y });
  }
  function pointInPoly(p, pts, tol) {
    let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; }
    if (c) return true;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / L2)); if (Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y)) <= (tol || 0)) return true; }
    return false;
  }
  function ntDrawing(items, D, th) {
    for (const it of items || []) {
      const T = ntXform(it), S = ntSymbol(it);
      S.L.forEach(([x1, y1, x2, y2]) => { const a = T(x1, y1), b = T(x2, y2); D.lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, layer: 'NOI_THAT' }); });
      S.C.forEach(([x, y, r]) => { const c = T(x, y); D.arcs.push({ x: c.x, y: c.y, r, a1: 0, a2: 360, layer: 'NOI_THAT' }); });
    }
  }

  // bản vẽ mặt bằng: tường 2 nét có độ dày, cửa đi (cánh + cung), cửa sổ, tên + diện tích phòng, kích thước lọt lòng
  function planDrawing(rooms, opts) {
    opts = Object.assign({ day: 100, kichThuoc: true, title: '' }, opts || {});
    const D = { lines: [], texts: [], arcs: [], solids: [] };
    let all = [];
    rooms.forEach(r => { all = all.concat(roomWorld(r).pts); });
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    all.forEach(p => { minx = Math.min(minx, p.x); miny = Math.min(miny, p.y); maxx = Math.max(maxx, p.x); maxy = Math.max(maxy, p.y); });
    if (!all.length) { minx = miny = 0; maxx = maxy = 3000; }
    const th = niceH(Math.max(maxx - minx, maxy - miny, 2000) / 60);
    for (const room of rooms) {
      const W = roomWorld(room), pin = W.pts, n = pin.length; if (n < 3) continue;
      const pout = offsetPoly(pin, opts.day), sg = polyArea(pin) >= 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = pin[i], b = pin[(i + 1) % n], A = pout[i], B = pout[(i + 1) % n];
        const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-6) continue;
        const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
        // khoảng trống do cửa trên tường i (theo chiều dài lọt lòng)
        const gaps = (room.mo || []).filter(m => m.wall === i).map(m => [Math.max(0, m.cach), Math.min(L, m.cach + m.rong), m]).sort((p, q) => p[0] - q[0]);
        const pieces = []; let t0 = 0;
        gaps.forEach(([s, e]) => { if (s > t0) pieces.push([t0, s]); t0 = Math.max(t0, e); });
        if (t0 < L) pieces.push([t0, L]);
        // nét trong
        pieces.forEach(([s, e]) => D.lines.push({ x1: a.x + ux * s, y1: a.y + uy * s, x2: a.x + ux * e, y2: a.y + uy * e, layer: 'TUONG' }));
        // nét ngoài: chiếu khoảng trống sang nét ngoài (cùng hướng, lệch theo pháp tuyến)
        const nx = uy, ny = -ux; // phải = ngoài (CCW)
        const ox = nx * opts.day * sg, oy = ny * opts.day * sg;
        const outPieces = [];
        let o0 = -1e9;
        gaps.forEach(([s, e]) => { outPieces.push([o0, s]); o0 = e; }); outPieces.push([o0, 1e9]);
        // giới hạn theo nét ngoài A-B (tham số theo trục u từ a)
        const ta = (A.x - a.x) * ux + (A.y - a.y) * uy, tb = (B.x - a.x) * ux + (B.y - a.y) * uy;
        outPieces.forEach(([s, e]) => { s = Math.max(s, ta); e = Math.min(e, tb); if (e - s > 1e-6) D.lines.push({ x1: a.x + ux * s + ox, y1: a.y + uy * s + oy, x2: a.x + ux * e + ox, y2: a.y + uy * e + oy, layer: 'TUONG' }); });
        gaps.forEach(([s, e, m]) => {
          // mép tường hai bên lỗ
          [s, e].forEach(t => D.lines.push({ x1: a.x + ux * t, y1: a.y + uy * t, x2: a.x + ux * t + ox, y2: a.y + uy * t + oy, layer: 'TUONG' }));
          if (m.loai === 'cuaso') {
            [0.33, 0.67].forEach(k => D.lines.push({ x1: a.x + ux * s + ox * k, y1: a.y + uy * s + oy * k, x2: a.x + ux * e + ox * k, y2: a.y + uy * e + oy * k, layer: 'CUA' }));
          } else if (m.loai === 'cua') {
            // cánh mở vào trong phòng, bản lề ở đầu s (hoặc e nếu lat)
            const w = e - s, hinge = m.lat ? e : s, dirU = m.lat ? -1 : 1;
            const hx = a.x + ux * hinge, hy = a.y + uy * hinge;
            const inx = -ox / opts.day, iny = -oy / opts.day;
            D.lines.push({ x1: hx, y1: hy, x2: hx + inx * w, y2: hy + iny * w, layer: 'CUA' });
            const angLeaf = Math.atan2(iny, inx) / DEG, angWall = Math.atan2(uy * dirU, ux * dirU) / DEG;
            let s1 = angWall, s2 = angLeaf; // cung nhỏ giữa hai hướng
            let d = ((s2 - s1) % 360 + 360) % 360; if (d > 180) { const t = s1; s1 = s2; s2 = t; }
            D.arcs.push({ x: hx, y: hy, r: w, a1: ((s1 % 360) + 360) % 360, a2: ((s2 % 360) + 360) % 360, layer: 'CUA' });
          }
        });
        if (opts.kichThuoc) addDim(D, a, b, fmtMM(room.walls[i] ? room.walls[i].len : L), th, sg, 0.3); // kích thước lọt lòng, ghi bên trong phòng sát tường
      }
      const c = polyCentroid(pin), st = roomStats(room);
      D.texts.push({ x: c.x, y: c.y + th * 0.4, h: th * 1.3, s: room.ten || 'Phòng', rot: 0, layer: 'PHONG', align: 1 });
      D.texts.push({ x: c.x, y: c.y - th * 1.4, h: th, s: st.dienTich.toFixed(2) + ' m2', rot: 0, layer: 'PHONG', align: 1 });
    }
    ntDrawing(opts.noiThat, D, th);
    if (opts.title) D.texts.push({ x: minx, y: miny - th * 7, h: th * 1.6, s: opts.title, rot: 0, layer: 'TIEU_DE', align: 0 });
    if (opts.phuDe) D.texts.push({ x: minx, y: miny - th * 9.5, h: th, s: opts.phuDe, rot: 0, layer: 'TIEU_DE', align: 0 });
    return D;
  }

  // ------------------------------------------------------------------ đọc file DXF (AutoCAD) để làm nền đo
  // Trả về {lines:[{x1,y1,x2,y2,layer}], arcs:[{x,y,r,a1,a2,layer}], texts:[{x,y,h,s,rot,layer,align}], units, mmK, box}
  function parseDxf(text) {
    const raw = String(text).split(/\r\n|\r|\n/);
    const pairs = [];
    for (let i = 0; i + 1 < raw.length; i += 2) pairs.push([parseInt(raw[i].trim(), 10), raw[i + 1]]);
    // tách thành các đối tượng (bắt đầu bằng mã 0)
    const objs = []; let cur = null, sec = null;
    for (const [c, v] of pairs) {
      if (c === 0) {
        const t = v.trim();
        if (t === 'SECTION') { cur = null; continue; }
        if (t === 'ENDSEC') { sec = null; cur = null; continue; }
        cur = { t, g: [], sec }; objs.push(cur); continue;
      }
      if (c === 2 && !sec && cur === null) { sec = v.trim(); continue; }
      if (cur) cur.g.push([c, v]); else if (c === 2) sec = v.trim();
    }
    // header: $INSUNITS
    let units = 0;
    for (let i = 0; i < pairs.length - 2; i++) if (pairs[i][0] === 9 && pairs[i][1].trim() === '$INSUNITS') { units = parseInt(pairs[i + 1][1], 10) || 0; break; }
    const mmK = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000 }[units] || 1;
    // khối (BLOCKS)
    const blocks = {}; let blk = null;
    const ents = [];
    for (const o of objs) {
      if (o.sec === 'BLOCKS') {
        if (o.t === 'BLOCK') { blk = { name: gv(o, 2), bx: gf(o, 10), by: gf(o, 20), ents: [] }; blocks[blk.name] = blk; }
        else if (o.t === 'ENDBLK') blk = null;
        else if (blk) blk.ents.push(o);
      } else if (o.sec === 'ENTITIES') ents.push(o);
    }
    // gộp VERTEX vào POLYLINE
    const fold = list => { const out = []; let pl = null; for (const o of list) { if (o.t === 'POLYLINE') { pl = o; pl.v = []; out.push(o); } else if (o.t === 'VERTEX' && pl) pl.v.push(o); else if (o.t === 'SEQEND') pl = null; else out.push(o); } return out; };
    Object.values(blocks).forEach(b => { b.ents = fold(b.ents); });
    const D = { lines: [], arcs: [], texts: [], units, mmK };
    const emit = (list, M, depth, layerIn) => {
      for (const o of list) {
        let layer = gv(o, 8) || '0'; if (layer === '0' && layerIn) layer = layerIn;
        const P = (x, y) => ({ x: M[0] * x + M[1] * y + M[2], y: M[3] * x + M[4] * y + M[5] });
        const sc = Math.sqrt(Math.abs(M[0] * M[4] - M[1] * M[3])) || 1;
        const rotM = Math.atan2(M[3], M[0]) / DEG;
        const mir = (M[0] * M[4] - M[1] * M[3]) < 0;
        const line = (a, b) => D.lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, layer });
        const arc = (cx, cy, r, a1, a2) => {
          if (mir || Math.abs(Math.hypot(M[0], M[3]) - Math.hypot(M[1], M[4])) > 1e-6 * sc) { // biến dạng: chia đoạn thẳng
            let s = a1, e = a2; if (e <= s) e += 360; const n = Math.max(8, Math.ceil((e - s) / 10)); let prev = null;
            for (let k = 0; k <= n; k++) { const t = (s + (e - s) * k / n) * DEG, p = P(cx + r * Math.cos(t), cy + r * Math.sin(t)); if (prev) line(prev, p); prev = p; }
          } else { const c = P(cx, cy); D.arcs.push({ x: c.x, y: c.y, r: r * sc, a1: norm(a1 + rotM), a2: norm(a2 + rotM), layer }); }
        };
        const bulgeSeg = (a, b, bulge) => {
          if (!bulge) { line(P(a.x, a.y), P(b.x, b.y)); return; }
          const th = 4 * Math.atan(bulge), L = Math.hypot(b.x - a.x, b.y - a.y), r = L / (2 * Math.sin(th / 2));
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, d = r * Math.cos(th / 2);
          const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
          const cx = mx - uy * d, cy = my + ux * d;
          let a1 = Math.atan2(a.y - cy, a.x - cx) / DEG, a2 = Math.atan2(b.y - cy, b.x - cx) / DEG;
          if (bulge < 0) { const t = a1; a1 = a2; a2 = t; }
          arc(cx, cy, Math.abs(r), a1, a2);
        };
        switch (o.t) {
          case 'LINE': line(P(gf(o, 10), gf(o, 20)), P(gf(o, 11), gf(o, 21))); break;
          case 'CIRCLE': arc(gf(o, 10), gf(o, 20), gf(o, 40), 0, 360); break;
          case 'ARC': arc(gf(o, 10), gf(o, 20), gf(o, 40), gf(o, 50), gf(o, 51)); break;
          case 'LWPOLYLINE': {
            const vs = []; let v = null;
            for (const [c, val] of o.g) { if (c === 10) { v = { x: +val, y: 0, b: 0 }; vs.push(v); } else if (c === 20 && v) v.y = +val; else if (c === 42 && v) v.b = +val; }
            const closed = (gi(o, 70) & 1) === 1;
            for (let k = 0; k < vs.length - 1 + (closed ? 1 : 0); k++) bulgeSeg(vs[k], vs[(k + 1) % vs.length], vs[k].b);
            break;
          }
          case 'POLYLINE': {
            const vs = (o.v || []).map(x => ({ x: gf(x, 10), y: gf(x, 20), b: gf(x, 42) }));
            const closed = (gi(o, 70) & 1) === 1;
            for (let k = 0; k < vs.length - 1 + (closed ? 1 : 0); k++) bulgeSeg(vs[k], vs[(k + 1) % vs.length], vs[k].b);
            break;
          }
          case 'ELLIPSE': {
            const cx = gf(o, 10), cy = gf(o, 20), mx = gf(o, 11), my = gf(o, 21), ra = gf(o, 40) || 1;
            let s = gf(o, 41), e = gf(o, 42); if (!e && !s) e = Math.PI * 2; if (e <= s) e += Math.PI * 2;
            const n = 48; let prev = null;
            for (let k = 0; k <= n; k++) { const t = s + (e - s) * k / n, x = Math.cos(t), y = Math.sin(t) * ra; const p = P(cx + mx * x - my * y, cy + my * x + mx * y); if (prev) line(prev, p); prev = p; }
            break;
          }
          case 'SPLINE': { // nối các điểm khống chế / điểm khớp
            const fit = [], ctl = []; let v = null, w = null;
            for (const [c, val] of o.g) { if (c === 10) { v = { x: +val, y: 0 }; ctl.push(v); } else if (c === 20 && v) v.y = +val; else if (c === 11) { w = { x: +val, y: 0 }; fit.push(w); } else if (c === 21 && w) w.y = +val; }
            const ps = fit.length > 1 ? fit : ctl; for (let k = 0; k < ps.length - 1; k++) line(P(ps[k].x, ps[k].y), P(ps[k + 1].x, ps[k + 1].y));
            break;
          }
          case 'TEXT': case 'MTEXT': case 'ATTRIB': {
            let s = o.t === 'MTEXT' ? o.g.filter(([c]) => c === 3 || c === 1).map(([, x]) => x).join('') : gv(o, 1);
            s = cleanText(s); if (!s) break;
            const hasAlign = o.t !== 'MTEXT' && (gi(o, 72) || gi(o, 73)) && o.g.some(([c]) => c === 11);
            const p = hasAlign ? P(gf(o, 11), gf(o, 21)) : P(gf(o, 10), gf(o, 20));
            let rot = gf(o, 50); if (o.t === 'MTEXT') { const dx = gf(o, 11), dy = gf(o, 21); if (dx || dy) rot = Math.atan2(dy, dx) / DEG; }
            const ap = o.t === 'MTEXT' ? gi(o, 71) : 0;
            D.texts.push({ x: p.x, y: p.y, h: (gf(o, 40) || 2.5) * sc, s, rot: norm180(rot + rotM), layer, align: hasAlign ? 1 : (o.t === 'MTEXT' && [2, 5, 8].includes(ap) ? 1 : 0), top: o.t === 'MTEXT' && ap <= 3 });
            break;
          }
          case 'INSERT': case 'DIMENSION': {
            const b = blocks[gv(o, 2)]; if (!b || depth > 6) break;
            if (o.t === 'DIMENSION') { emit(b.ents, M, depth + 1, layer); break; }
            const ix = gf(o, 10), iy = gf(o, 20), sx = o.g.some(([c]) => c === 41) ? gf(o, 41) : 1, sy = o.g.some(([c]) => c === 42) ? gf(o, 42) : 1, r = gf(o, 50) * DEG;
            const cols = Math.max(1, gi(o, 70)), rows = Math.max(1, gi(o, 71)), cs = gf(o, 44), rs = gf(o, 45);
            for (let ci = 0; ci < cols; ci++) for (let ri = 0; ri < rows; ri++) {
              const ox = ci * cs, oy = ri * rs;
              // ma trận khối: dời gốc khối, co giãn, xoay, đặt vào điểm chèn (+ mảng)
              const c = Math.cos(r), s2 = Math.sin(r);
              const L = [c * sx, -s2 * sy, 0, s2 * sx, c * sy, 0];
              L[2] = ix + c * ox - s2 * oy - (L[0] * b.bx + L[1] * b.by); L[5] = iy + s2 * ox + c * oy - (L[3] * b.bx + L[4] * b.by);
              const N = [M[0] * L[0] + M[1] * L[3], M[0] * L[1] + M[1] * L[4], M[0] * L[2] + M[1] * L[5] + M[2], M[3] * L[0] + M[4] * L[3], M[3] * L[1] + M[4] * L[4], M[3] * L[2] + M[4] * L[5] + M[5]];
              emit(b.ents, N, depth + 1, layer);
            }
            break;
          }
        }
      }
    };
    emit(fold(ents), [mmK, 0, 0, 0, mmK, 0], 0, null);
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const ex = (x, y) => { if (!Number.isFinite(x) || !Number.isFinite(y)) return; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    D.lines.forEach(l => { ex(l.x1, l.y1); ex(l.x2, l.y2); });
    D.arcs.forEach(a => { ex(a.x - a.r, a.y - a.r); ex(a.x + a.r, a.y + a.r); });
    D.texts.forEach(t => ex(t.x, t.y));
    if (!Number.isFinite(x0)) { x0 = y0 = 0; x1 = y1 = 1000; }
    D.box = { x0, y0, x1, y1 };
    return D;
  }
  function gv(o, c) { const f = o.g.find(p => p[0] === c); return f ? f[1].trim() : ''; }
  function gf(o, c) { const f = o.g.find(p => p[0] === c); return f ? parseFloat(f[1]) || 0 : 0; }
  function gi(o, c) { const f = o.g.find(p => p[0] === c); return f ? parseInt(f[1], 10) || 0 : 0; }
  function norm(a) { return ((a % 360) + 360) % 360; }
  function norm180(a) { a = norm(a); return a > 180 ? a - 360 : a; }
  function cleanText(s) {
    s = String(s || '');
    s = s.replace(/\\U\+([0-9A-Fa-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
    s = s.replace(/\\P/g, ' ').replace(/\\[ACcFfHhQqTtWw][^;]*;/g, '').replace(/\\[LlOoKk]/g, '').replace(/[{}]/g, '').replace(/\\S([^;]*);/g, (_, x) => x.replace(/[\^#\/]/, '/'));
    s = s.replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±').replace(/%%[uUoO]/g, '');
    return s.replace(/\\\\/g, '\\').trim();
  }

  // ------------------------------------------------------------------ thước laser
  const UU = s => '0000' + s.toLowerCase() + '-0000-1000-8000-00805f9b34fb';
  function fullUuid(u) {
    u = String(u || '').toLowerCase();
    if (/^[0-9a-f]{4}$/.test(u)) return UU(u);
    if (/^[0-9a-f]{8}$/.test(u)) return u + '-0000-1000-8000-00805f9b34fb';
    return u;
  }

  // Các hãng có giao thức đã biết. rx = kênh nhận số đo; init = lệnh gửi sau khi kết nối; trigger = lệnh bấm đo từ xa
  const BOSCH_SVC = '02a6c0d0-0451-4000-b000-fb3210111989', BOSCH_CHR = '02a6c0d1-0451-4000-b000-fb3210111989';
  const LEICA_SVC = '3ab10100-f831-4395-b29d-570977d5bf94';
  const LEICA_DIST = '3ab10101-f831-4395-b29d-570977d5bf94', LEICA_CMD = '3ab10109-f831-4395-b29d-570977d5bf94';
  const PROFILES = [
    { id: 'bosch', ten: 'Bosch GLM / PLR (50C, 50-27C, 100C, 120C…)', svc: BOSCH_SVC, rx: [BOSCH_CHR], tx: BOSCH_CHR, init: [[0xC0, 0x55, 0x02, 0x01, 0x00, 0x1A]], trigger: [0xC0, 0x40, 0x00, 0xEE], ten_may: /^(GLM|PLR|Bosch|PLM|Zamo)/i },
    { id: 'leica', ten: 'Leica DISTO (D1, D2, D110, D510, D810, X3, X4, X6…)', svc: LEICA_SVC, rx: [LEICA_DIST], tx: LEICA_CMD, trigger: 'g', ten_may: /^DISTO/i },
    { id: 'mileseey', ten: 'Mileseey / Hersch / Suaoki (P7, T7, D5T, M120…)', svc: UU('ffb0'), rx: [UU('ffb2')], tx: UU('ffb1'), ten_may: /(Mileseey|Laser Distance Meter|Suaoki|^M120)/i },
    { id: 'stanley', ten: 'Stanley TLM99s', svc: UU('fff0'), rx: [UU('fff1')], ten_may: /^(tlm99s|SUB0001)/i },
  ];
  // các service hay gặp ở thước Trung Quốc (Xiaomi/DUKA/Hoto/Uni-T…), phải khai báo trước thì trình duyệt mới cho đọc
  const EXTRA_SVCS = ['ffe0', 'fff0', 'ffb0', 'ffd0', 'ffc0', 'ff00', 'fee0', 'fee7', 'fe95', 'fce7', 'ae00', 'ae30', 'af30', '18f0', 'ffa0', 'ffe5', '1800', '180a', '180f', '6001', 'fd00']
    .map(UU).concat(['6e400001-b5a3-f393-e0a9-e50e24dcca9e', '0000fd00-0000-1000-8000-00805f9b34fb', '49535343-fe7d-4ae5-8fa9-9fafd205e455', 'e7810a71-73ae-499d-8c15-faa9aef0c3f2']);
  const ALL_SVCS = [...new Set(PROFILES.map(p => p.svc).concat(EXTRA_SVCS))];

  function hex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(' ').toUpperCase(); }

  function f32(bytes, off, le) {
    if (off + 4 > bytes.length) return NaN;
    const dv = new DataView(new Uint8Array(bytes.slice(off, off + 4)).buffer);
    return dv.getFloat32(0, le);
  }
  function uint(bytes, off, n, le) {
    if (off + n > bytes.length) return NaN;
    let v = 0;
    for (let i = 0; i < n; i++) v = v * 256 + bytes[le ? off + n - 1 - i : off + i];
    return v;
  }

  // chữ kiểu "12.345m", "1234 mm", "[1001000239300A]"...
  function parseAscii(str) {
    const s = String(str).replace(/\0/g, '').trim();
    if (!s) return null;
    const m = s.match(/(-?\d+(?:[.,]\d+)?)\s*(mm|cm|m|ft|in|"|')?/i);
    if (!m) return null;
    const v = parseFloat(m[1].replace(',', '.'));
    if (!Number.isFinite(v)) return null;
    const u = (m[2] || '').toLowerCase();
    let mm;
    if (u === 'mm') mm = v; else if (u === 'cm') mm = v * 10; else if (u === 'm') mm = v * 1000;
    else if (u === 'ft' || u === "'") mm = v * 304.8; else if (u === 'in' || u === '"') mm = v * 25.4;
    else mm = /[.,]/.test(m[1]) && v < 300 ? v * 1000 : v; // không đơn vị: có dấu thập phân = mét, số nguyên = mm
    return mm;
  }

  function printable(bytes) { return bytes.length > 0 && Array.from(bytes).every(b => (b >= 32 && b < 127) || b === 10 || b === 13 || b === 0); }

  /**
   * Giải mã một gói tin. ctx = {profile, chr (uuid kênh), rule (luật đã học)}
   * Trả về {mm, how} hoặc null.
   */
  function decodePacket(bytes, ctx) {
    bytes = Array.from(bytes || []);
    ctx = ctx || {};
    const chr = fullUuid(ctx.chr || '');
    if (ctx.rule && ctx.rule.len === bytes.length && (!ctx.rule.chr || ctx.rule.chr === chr)) {
      const v = applyRule(bytes, ctx.rule);
      if (Number.isFinite(v) && v >= 0) return { mm: v, how: 'đã học' };
    }
    // Bosch: C0 55 10 xx ... float32 LE (mét) tại byte 7
    if (bytes.length >= 11 && bytes[0] === 0xC0 && bytes[1] === 0x55 && bytes[2] === 0x10) {
      const v = f32(bytes, 7, true);
      if (Number.isFinite(v) && v >= 0 && v < 500) return { mm: v * 1000, how: 'Bosch' };
    }
    // Bosch trả lời lệnh đo từ xa: 00 xx [u32 LE x 0.05 mm] ...
    if (ctx.profile === 'bosch' && bytes.length === 7 && bytes[0] === 0x00) {
      const v = uint(bytes, 2, 4, true);
      if (Number.isFinite(v) && v > 0) return { mm: v * 0.05, how: 'Bosch đo từ xa' };
    }
    // Leica: kênh khoảng cách = float32 LE (mét)
    if (chr === LEICA_DIST || (ctx.profile === 'leica' && bytes.length === 4)) {
      const v = f32(bytes, 0, true);
      if (Number.isFinite(v) && v >= 0 && v < 500) return { mm: v * 1000, how: 'Leica' };
      return null;
    }
    // Stanley: chữ "10010002" + 2 byte hex LE (mm) + ...
    if (printable(bytes)) {
      let s = String.fromCharCode(...bytes).replace(/\0/g, '').trim();
      const st = s.replace(/^\[/, '').replace(/\]$/, '');
      if (/^10010002[0-9A-Fa-f]{6}$/.test(st)) {
        const h = st.substr(8, 4);
        return { mm: parseInt(h.substr(2, 2) + h.substr(0, 2), 16), how: 'Stanley' };
      }
      const v = parseAscii(s);
      if (v != null && v >= 0 && v < 500000) return { mm: v, how: 'chữ' };
    }
    return null;
  }

  // ---- chế độ học: biết số trên màn hình thước, tìm vị trí + kiểu số trong gói tin
  const FORMATS = [];
  [true, false].forEach(le => {
    FORMATS.push({ t: 'f32', le, k: 1000 }); // mét
    FORMATS.push({ t: 'f32', le, k: 1 }); // mm
    FORMATS.push({ t: 'f32', le, k: 10 }); // cm
    [2, 3, 4].forEach(n => [1, 0.1, 0.05, 0.01, 10].forEach(k => FORMATS.push({ t: 'u', n, le, k })));
  });
  FORMATS.push({ t: 'bcd', n: 3, k: 1 }); FORMATS.push({ t: 'bcd', n: 3, k: 0.1 }); FORMATS.push({ t: 'bcd', n: 4, k: 0.1 }); FORMATS.push({ t: 'bcd', n: 4, k: 0.01 });

  function bcd(bytes, off, n) {
    if (off + n > bytes.length) return NaN;
    let v = 0;
    for (let i = 0; i < n; i++) { const b = bytes[off + i], hi = b >> 4, lo = b & 15; if (hi > 9 || lo > 9) return NaN; v = v * 100 + hi * 10 + lo; }
    return v;
  }
  function readFmt(bytes, off, f) {
    if (f.t === 'f32') return f32(bytes, off, f.le) * f.k;
    if (f.t === 'u') return uint(bytes, off, f.n, f.le) * f.k;
    if (f.t === 'bcd') return bcd(bytes, off, f.n) * f.k;
    return NaN;
  }
  function applyRule(bytes, r) { return readFmt(bytes, r.off, r.f); }

  // samples = [{bytes, mm}] (cùng độ dài gói). Trả về các luật khớp tất cả mẫu.
  function learnRule(samples, chr) {
    if (!samples.length) return [];
    const len = samples[0].bytes.length;
    if (samples.some(s => s.bytes.length !== len)) samples = samples.filter(s => s.bytes.length === len);
    const out = [];
    for (let off = 0; off < len; off++) {
      for (const f of FORMATS) {
        const ok = samples.every(s => {
          const v = readFmt(s.bytes, off, f);
          return Number.isFinite(v) && Math.abs(v - s.mm) <= Math.max(1.5, s.mm * 0.003);
        });
        if (ok) out.push({ off, f, len, chr: chr ? fullUuid(chr) : '' });
      }
    }
    // ưu tiên: float, rồi số nguyên LE, độ dài lớn
    const rank = r => (r.f.t === 'f32' ? 0 : r.f.t === 'u' ? 1 : 2) * 10 + (r.f.le ? 0 : 1) + (r.f.k === 1 || r.f.k === 1000 ? 0 : 0.5);
    out.sort((a, b) => rank(a) - rank(b));
    return out;
  }
  function ruleText(r) {
    const f = r.f;
    const t = f.t === 'f32' ? 'float32' : f.t === 'u' ? 'uint' + f.n * 8 : 'BCD' + f.n;
    return 'byte ' + r.off + ', ' + t + (f.t !== 'bcd' ? (f.le ? ' LE' : ' BE') : '') + ' × ' + f.k + ' mm';
  }

  function profileFor(name, svcUuids) {
    const svcs = (svcUuids || []).map(fullUuid);
    return PROFILES.find(p => svcs.includes(p.svc)) || PROFILES.find(p => p.ten_may && p.ten_may.test(name || '')) || null;
  }

  // ------------------------------------------------------------------ kết nối Web Bluetooth
  class LaserBle {
    constructor(log) { this.log = log || (() => {}); this.dev = null; this.onMeasure = null; this.onRaw = null; this.onState = null; this.chars = []; this.profile = null; this.rule = null; }
    get connected() { return !!(this.dev && this.dev.gatt && this.dev.gatt.connected); }
    name() { return this.dev ? (this.dev.name || 'Thước laser') : ''; }
    async connect(dev) {
      const nav = root.navigator;
      if (!nav || !nav.bluetooth) throw new Error('Trình duyệt này không có Bluetooth. Trên iPhone hãy mở bằng app Bluefy; Android/máy tính dùng Chrome.');
      const L = this.log;
      if (!dev) {
        try { dev = await nav.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: ALL_SVCS }); }
        catch (e) { throw new Error('Chưa chọn thước: ' + errText(e)); }
      }
      this.dev = dev;
      L('Thiết bị: ' + (dev.name || '(không tên)'));
      dev.addEventListener('gattserverdisconnected', () => { L('Mất kết nối'); this.onState && this.onState(false); });
      const server = await withTimeout(dev.gatt.connect(), 15000, 'kết nối');
      let svcs = [];
      try { svcs = await withTimeout(server.getPrimaryServices(), 8000, 'liệt kê service'); } catch (e) { L('Không liệt kê được service: ' + errText(e)); }
      if (!svcs.length) for (const u of ALL_SVCS) { try { svcs.push(await server.getPrimaryService(u)); } catch (e) { } }
      L('Service: ' + svcs.map(s => short(s.uuid)).join(', '));
      this.profile = profileFor(dev.name, svcs.map(s => s.uuid));
      L(this.profile ? 'Nhận ra: ' + this.profile.ten : 'Hãng chưa biết: nghe mọi kênh, dùng chế độ học nếu cần');
      this.chars = []; this.tx = null;
      for (const s of svcs) {
        let cs = [];
        try { cs = await withTimeout(s.getCharacteristics(), 6000, 'kênh'); } catch (e) { L('Service ' + short(s.uuid) + ': ' + errText(e)); continue; }
        L(' ' + short(s.uuid) + ': ' + cs.map(c => short(c.uuid) + '[' + props(c) + ']').join(' '));
        for (const c of cs) {
          const u = fullUuid(c.uuid);
          if (this.profile && this.profile.tx && u === fullUuid(this.profile.tx)) this.tx = c;
          const want = this.profile ? this.profile.rx.map(fullUuid).includes(u) : true;
          if ((c.properties.notify || c.properties.indicate) && (want || !this.profile)) {
            try {
              await withTimeout(c.startNotifications(), 6000, 'bật nhận');
              c.addEventListener('characteristicvaluechanged', ev => this._data(c, ev.target.value));
              this.chars.push(c); L('  nghe ' + short(c.uuid));
            } catch (e) { L('  không nghe được ' + short(c.uuid) + ': ' + errText(e)); }
          }
        }
      }
      // hãng đã biết nhưng không mở được kênh chuẩn -> nghe tất cả
      if (this.profile && !this.chars.length) L('Không mở được kênh chuẩn của hãng');
      if (this.profile && this.profile.init && this.tx) {
        for (const cmd of this.profile.init) { try { await this.write(cmd); L('Gửi ' + hex(cmd)); } catch (e) { L('Gửi lệnh khởi động lỗi: ' + errText(e)); } }
      }
      this.onState && this.onState(true);
    }
    _data(c, dv) {
      const bytes = Array.from(new Uint8Array(dv.buffer, dv.byteOffset, dv.byteLength));
      const chr = fullUuid(c.uuid);
      this.last = { bytes, chr, t: Date.now() };
      const r = decodePacket(bytes, { profile: this.profile && this.profile.id, chr, rule: this.rule });
      this.onRaw && this.onRaw(bytes, chr, r);
      if (r && this.onMeasure) this.onMeasure(r.mm, r.how);
    }
    canTrigger() { return !!(this.profile && this.profile.trigger && this.tx); }
    async trigger() { if (!this.canTrigger()) throw new Error('Thước này chưa hỗ trợ đo từ xa, hãy bấm nút đo trên thước'); await this.write(this.profile.trigger); }
    async write(data) {
      const b = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
      const c = this.tx;
      if (c.properties.write && c.writeValueWithResponse) return c.writeValueWithResponse(b);
      if (c.properties.writeWithoutResponse && c.writeValueWithoutResponse) return c.writeValueWithoutResponse(b);
      return c.writeValue(b);
    }
    async close() { try { if (this.connected) this.dev.gatt.disconnect(); } catch (e) { } }
  }
  function props(c) { const p = c.properties; return (p.read ? 'r' : '') + (p.write ? 'w' : '') + (p.writeWithoutResponse ? 'W' : '') + (p.notify ? 'n' : '') + (p.indicate ? 'i' : ''); }
  function short(u) { u = fullUuid(u); return /^0000[0-9a-f]{4}-0000-1000-8000-00805f9b34fb$/.test(u) ? u.substr(4, 4).toUpperCase() : u.substr(0, 8); }
  function errText(e) { if (!e) return 'lỗi'; return (e.message || e.name || String(e)); }
  function withTimeout(p, ms, what) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('Quá thời gian: ' + what)), ms))]); }

  const api = { SAN, hexRgb, polyToRoom, ntOverlap, ntAutoPlace, NOI_THAT, NT, ntNew, ntCorners, ntSymbol, ntBoxes, ntSnapWall, ntXform, plan3D, plan3DDxf, triangulate, parseKeyed, cadSolve, boxOf, parseDxf, cleanText, roomLocal, roomWorld, roomStats, roomRect, roomL, closeRoom, offsetPoly, polyArea, polyCentroid, planDrawing, findAreas, photoDir, snapAngle, solvePage, solveDense, fitAffine, drawingFromPages, toDxf, pagesToDxf, dxfStr,
    fullUuid, PROFILES, ALL_SVCS, hex, decodePacket, parseAscii, learnRule, applyRule, ruleText, profileFor, LaserBle, f32, uint };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.KS = api;
})(typeof window !== 'undefined' ? window : globalThis);
