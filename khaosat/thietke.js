// MachTech Khảo sát · phần Thiết kế (TK Cửa, TK Nội thất, TK Điện nước, Vật tư)
// Gắn vào màn công trình của app khảo sát, lấy ảnh và số đo từ các trang khảo sát. Không sửa phần khảo sát gốc.
(function () {
'use strict';
const { VANGO, KHE, kheCua, MAT, matKhoang, nkBays, calc, pack, project, labels, soTem, LIB, DEF, FIN, MEPI, MEPR, FIT, FITHE, HE, tenFit, tenTuyen, coTuyen, ongLuon, NHOM, kt, CAY, FACES, makeCam, homMat, tpl } = TKC;
const fmt = (x, d = 0) => (+x || 0).toLocaleString('vi-VN', { maximumFractionDigits: d });
const nhomMo = k => k === 'tilt' || k === 'pivot' ? 'swing' : k === 'hopper' ? 'awning' : k;
const kindOf = d => { const k = tpl(d.tpl).kind; return k === 'furn' ? 'nt' : k === 'mep' ? 'dn' : 'cua'; };
const KTEN = { cua: 'cửa', nt: 'nội thất', dn: 'điện nước' };
const defPts = () => [[.2, .15], [.8, .15], [.2, .9], [.8, .9]];
const toNum = v => { v = String(v ?? '').trim().replace(/\s/g, ''); if (/^\d{1,2}[.,]\d{3}$/.test(v)) v = v.replace(/[.,]/, ''); if (v === '') return ''; const n = +v.replace(',', '.'); return isFinite(n) ? n : ''; };
let TAB = 'ks', TABCT = null, D = null, IMGT = null, mTool = 'oc', mRoute = null, matF = 'Sắt hộp', kindF = 'all';

// ---------------------------------------------------------------- giao diện chung
const css = document.createElement('style');
css.textContent = `
.tkTabs{overflow-x:auto;margin-bottom:12px}.tkTabs button{flex:1 0 auto;white-space:nowrap;padding:8px 6px;font-size:13px}
.tkMini{background:#fff;display:grid;place-items:center}.tkMini svg{width:100%;height:100%}
#tkEd{position:fixed;inset:0;z-index:11;background:var(--bg);display:none;flex-direction:column}#tkEd.on{display:flex}
#tkEd header{position:static}#tkBody{flex:1;overflow:auto;padding:0 0 calc(env(safe-area-inset-bottom) + 20px)}
#tkStage{background:#000;display:grid;place-items:center;position:relative}#tkCv{display:block;touch-action:none;max-width:100%}
#tkPanel{padding:12px;max-width:900px;margin:0 auto}
.tkChips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.tkChips button{border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:16px;padding:7px 12px;font-size:13px;cursor:pointer}
.tkChips button.act{background:var(--acc);color:#111;border-color:var(--acc)}
.tkLib{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:6px}.tkLib button{background:var(--card2);border:1px solid var(--line);color:var(--fg);border-radius:12px;padding:6px;font-size:12px;cursor:pointer;line-height:1.25}
.tkLib button.act{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)}.tkLib svg{width:100%;height:64px;background:#fff;border-radius:8px;display:block;margin-bottom:4px}
.tk2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px}
#tk3Lab{position:absolute;inset:0;pointer-events:none;overflow:hidden}#tk3Lab span{position:absolute;transform:translate(-50%,-50%);min-width:22px;height:22px;padding:0 4px;border-radius:11px;background:#ffd84d;color:#111;border:1.5px solid #222;font:700 11px/19px Arial;text-align:center}#tk3Lab span.k{background:#e0f2fb}
.tkElev{background:#fff;border-radius:12px;margin-top:10px}.tkKT{cursor:pointer}.tkElev svg{width:100%;max-height:420px;display:block}
.dnWrap{display:flex;gap:8px;align-items:stretch;margin-top:10px}.dnWrap .tkElev{flex:1;margin:0;min-width:0;display:flex;align-items:center}.dnWrap .tkElev svg{max-height:72vh}
.dnBar{width:46px;flex:none;display:flex;flex-direction:column;gap:5px;max-height:72vh;min-height:300px;overflow-y:auto;background:var(--card2);border-radius:12px;padding:5px}.dnBar button{width:36px;min-height:36px;border-radius:9px;border:1px solid var(--line);background:transparent;color:var(--ink,#fff);font-size:17px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px;flex:none}.dnBar button.act{background:var(--acc);border-color:var(--acc);color:#111}.dnBar hr{border:0;border-top:1px solid var(--line);margin:2px 0;width:100%}.dnBar .dot{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;color:#fff;font:700 9px Arial;font-style:normal}.dnBar .ln{display:block;width:24px;height:4px;border-radius:2px}.dnBar small{font-size:9px;line-height:1;margin-top:2px}
.tkBig{display:flex;flex-wrap:wrap;gap:14px}.tkBig div{font-size:12px;color:var(--muted)}.tkBig b{display:block;font-size:20px;color:var(--fg)}
.tkWarn{color:var(--warn);font-size:13px;margin-top:8px}
.tkBar{display:grid;grid-template-columns:56px minmax(0,1fr);gap:8px;align-items:center;margin:4px 0;font-size:12px}
.tkBar .t{display:flex;height:26px;background:var(--card2);border-radius:6px;overflow:hidden}.tkBar .t i{display:grid;place-items:center;font-style:normal;background:#0b5a4d;color:#fff;border-right:3px solid var(--acc);font-size:11px;white-space:nowrap;overflow:hidden}
.tkBar .t i.nep{background:#2c6f8a}.tkBar .t i.nan{background:#8a5a2c}
.tkTbl{width:100%;border-collapse:collapse;font-size:13px}.tkTbl td,.tkTbl th{padding:7px 5px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.tkTbl th{color:var(--muted);font-weight:500}.tkTbl .n{text-align:right;white-space:nowrap}
.tkTbl input{width:76px;padding:6px;text-align:right;font-size:15px}
.tkCards{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:10px}.tkCards div{flex:1 1 140px;background:var(--card2);border-radius:12px;padding:10px 12px;border-top:3px solid var(--acc)}.tkCards b{display:block;font-size:24px}.tkCards span{font-size:12px;color:var(--muted)}
#tk3{position:fixed;inset:0;z-index:20;background:linear-gradient(#f7fafb,#dfe7ea);display:none}#tk3.on{display:block}#tk3 canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#tk3 .bar{position:absolute;left:0;right:0;top:0;padding:calc(env(safe-area-inset-top) + 8px) 10px 8px;display:flex;gap:6px;flex-wrap:wrap;background:linear-gradient(#000a,#0000);z-index:2}#tk3 .bar .btn{padding:7px 10px;font-size:13px}#tk3 .bar .btn.act{background:var(--acc);color:#111}
#tk3 .leg{position:absolute;left:10px;right:10px;bottom:calc(env(safe-area-inset-bottom) + 10px);font-size:12px;color:#2a3238;display:flex;flex-wrap:wrap;gap:4px 12px;z-index:2}#tk3 .leg i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px}
#tkSheet{position:fixed;left:-10000px;top:0;width:794px;background:#fff;color:#111;font:13px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-user-select:text}
#tkSheet .pg{width:794px;height:1123px;padding:40px 44px;overflow:hidden;position:relative;background:#fff;border:0;border-radius:0;cursor:default}#tkSheet .auto{width:794px;padding:40px 44px;background:#fff}
#tkSheet h1{font-size:22px;margin:0 0 4px}#tkSheet h2{font-size:16px;margin:12px 0 6px}#tkSheet table{width:100%;border-collapse:collapse;font-size:12px}#tkSheet th,#tkSheet td{border-bottom:1px solid #ccc;padding:4px 6px;text-align:left;color:#111}
#tkSheet img{max-width:100%;display:block;margin:0 auto}#tkSheet .ft{position:absolute;bottom:24px;left:44px;right:44px;font-size:11px;color:#555;display:flex;justify-content:space-between}`;
document.head.appendChild(css);
document.body.insertAdjacentHTML('beforeend', `
<div id="tkEd"><header><button class="ib" onclick="TK.dong()">‹</button><div class="title" id="tkTtl">Thiết kế</div><button class="btn sm pri" onclick="TK.luu()">Lưu</button><button class="ib" onclick="TK.menu()">⋯</button></header>
 <div id="tkBody"><div id="tkStage"><canvas id="tkCv"></canvas></div><div id="tkPanel"></div></div></div>
<div id="tk3"><div class="bar"><button class="btn" onclick="TK.dong3D()">✕</button><span style="flex:1"></span><button class="btn act" id="tk3A" onclick="TK.no3D(0)">Lắp</button><button class="btn" id="tk3X" onclick="TK.no3D(1)">Tách rời</button><button class="btn" id="tk3N" onclick="TK.nhan3D()">🏷</button><button class="btn" onclick="TK.goc3D()">⤢</button><button class="btn" onclick="TK.anh3D()">🖼</button><button class="btn pri" id="tk3V" style="display:none" onclick="TK.quayPC()">🎬 Quay video</button></div><div id="tk3Box" style="position:absolute;inset:0"></div><div id="tk3Lab"></div><div class="leg" id="tk3Leg"></div></div>
<div id="tkSheet" aria-hidden="true"></div><input type="file" id="tkFile" accept="image/*" hidden>`);

// ---------------------------------------------------------------- gắn vào màn công trình
const _moCT = window.moCT;
window.moCT = function (id) {
  if (TABCT !== id) { TAB = 'ks'; TABCT = id; }
  _moCT(id);
  if (!CT) return;
  if (TAB === 'ks') $('home').insertAdjacentHTML('afterbegin', thanhTab() + '<div class="row" style="margin:-4px 0 12px;gap:8px"><button class="btn" style="flex:1" onclick="TK.video(1)">🎥 Quay video công trình</button><button class="btn" style="flex:1" onclick="TK.video(0)">🎞 Lấy ảnh từ video có sẵn</button></div>');
  else $('home').innerHTML = thanhTab() + (TAB === 'vt' ? vatTuHtml() : dsHtml(TAB));
};
function thanhTab() {
  return '<div class="seg tkTabs">' + [['ks', '📷 Khảo sát'], ['cua', '🚪 Cửa'], ['nt', '🛋 Nội thất'], ['dn', '💡 Điện nước'], ['vt', '📦 Vật tư']].map(([k, l]) => `<button class="${TAB === k ? 'act' : ''}" onclick="TK.tab('${k}')">${l}</button>`).join('') + '</div>' + ((CT && (CT.tk || []).length) ? '<div class="row" style="margin:-4px 0 12px"><button class="btn" style="flex:1" onclick="TK.moPC(1)">🎬 Phối cảnh 3D + quay video cả công trình</button></div>' : '');
}
function dsHtml(k) {
  const L = (CT.tk || []).filter(d => kindOf(d) === k);
  let h = `<div class="row" style="margin-bottom:12px"><button class="btn pri" onclick="TK.moi('${k}')">＋ Thiết kế ${KTEN[k]}</button></div>`;
  if (!L.length) h += `<div class="empty">Chưa có thiết kế ${KTEN[k]}.<br>Bấm <b>＋</b>, chọn một trang khảo sát: ảnh, rộng × cao và 4 góc được lấy sang từ các nét đo.</div>`;
  h += '<div class="pages">' + L.map(d => { const c = calc(d); return `<div class="pg" onclick="TK.mo('${d.id}')"><div class="im tkMini">${c.ok ? elevSvg(d, c, { mini: 1, ink: '#1d2b28' }) : ''}</div><div class="nm">${esc(d.code || '?')} · ${esc(c.t.name)}<small>${esc(d.loc || '')} · ${fmt(d.W)} × ${fmt(d.H)}${+d.sets > 1 ? ' · ' + d.sets + ' bộ' : ''}${k === 'nt' && c.ok ? '<br>' + tomVan(d) : ''}</small></div></div>`; }).join('') + '</div>';
  return h;
}

// ---------------------------------------------------------------- lấy dữ liệu từ trang khảo sát
function trangCua(d) { return d && d.sv ? (CT.trang || []).find(p => p.id === d.sv) : null; }
function soDoTrang(pg) { // các nét đã có số đo, kèm hướng
  if (!pg || !pg.segs) return [];
  const P = id => pg.pts.find(p => p.id === id);
  return pg.segs.filter(s => s.val > 0).map(s => { const a = P(s.a), b = P(s.b); if (!a || !b) return null; const dx = b.x - a.x, dy = b.y - a.y; return { s, a, b, len: Math.hypot(dx, dy), ngang: Math.abs(dy) < Math.abs(dx) * .6, doc: Math.abs(dx) < Math.abs(dy) * .6 }; }).filter(Boolean);
}
function layTuTrang(d, pg) {
  d.sv = pg.id; if (!d.loc) d.loc = pg.ten;
  const L = soDoTrang(pg), ng = L.filter(x => x.ngang).sort((a, b) => b.len - a.len)[0], dc = L.filter(x => x.doc).sort((a, b) => b.len - a.len)[0];
  if (ng) d.W = Math.round(ng.s.val); if (dc) d.H = Math.round(dc.s.val);
  d.pts = defPts();
  if (ng && dc && pg.w && pg.h) {
    const [Lp, Rp] = [ng.a, ng.b].sort((a, b) => a.x - b.x), [Tp, Bp] = [dc.a, dc.b].sort((a, b) => a.y - b.y);
    const day = (Lp.y + Rp.y) / 2 > (Tp.y + Bp.y) / 2, trai = (Tp.x + Bp.x) / 2 < (Lp.x + Rp.x) / 2;
    const c = {}; const put = (k, p) => { c[k] = c[k] ? [(c[k][0] + p.x) / 2, (c[k][1] + p.y) / 2] : [p.x, p.y]; };
    if (day) { put('bl', Lp); put('br', Rp); } else { put('tl', Lp); put('tr', Rp); }
    if (trai) { put('tl', Tp); put('bl', Bp); } else { put('tr', Tp); put('br', Bp); }
    const add = (a, b, e) => [a[0] + b[0] - e[0], a[1] + b[1] - e[1]];
    if (!c.tl && c.tr && c.bl && c.br) c.tl = add(c.tr, c.bl, c.br); if (!c.tr && c.tl && c.br && c.bl) c.tr = add(c.tl, c.br, c.bl);
    if (!c.bl && c.tl && c.br && c.tr) c.bl = add(c.tl, c.br, c.tr); if (!c.br && c.tr && c.bl && c.tl) c.br = add(c.tr, c.bl, c.tl);
    if (c.tl && c.tr && c.bl && c.br) d.pts = [c.tl, c.tr, c.bl, c.br].map(p => [Math.min(1, Math.max(0, p[0] / pg.w)), Math.min(1, Math.max(0, p[1] / pg.h))]);
  }
  if (pg.tkGoc) d.pts = pg.tkGoc.map(p => [p[0], p[1]]);
  return { ng, dc };
}
async function taiAnhTK(d) {
  const pg = trangCua(d); if (IMGT) { URL.revokeObjectURL(IMGT.src); IMGT = null; }
  if (pg && pg.anh) { try { const b = await anhDoc(pg.anh); if (b) IMGT = await taiAnh(URL.createObjectURL(b)); } catch (e) { toast('Không mở được ảnh trang'); } }
}

// ---------------------------------------------------------------- mặt đứng (SVG)
const FILL = { glass: ['#8fc9e8', .4], pano: ['#9aa5a1', .55], open: ['#ffffff', 0] };
function elevSvg(d, c, o = {}) {
  if (!c.ok) return '';
  if (c.furn) return furnSvg(d, c, o); if (c.mep) return mepSvg(d, c, o);
  const W = c.W, H = c.H, M = Math.max(W, H), pad = o.mini ? 40 : M * .1, sw = o.mini ? 16 : M / 420, ink = o.ink || '#1d2b28';
  let s = `<svg viewBox="${-pad} ${-pad} ${W + pad * 2.2} ${H + pad * 2.3}" xmlns="http://www.w3.org/2000/svg">`;
  for (const f of c.fills) { const [col, op] = FILL[f.k] || FILL.glass; s += `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="${col}" fill-opacity="${op}"/>`; }
  for (const b of c.bars) { const fc = b.kind === 'frame' ? '#cfd8d5' : b.kind === 'leaf' ? '#e7ece9' : b.kind === 'bead' ? '#b9d3df' : '#d9c3a5'; s += `<polygon points="${daGiacThanh(b, c).map(p => p.join(',')).join(' ')}" fill="${fc}" stroke="${ink}" stroke-width="${b.kind === 'frame' ? sw * 1.2 : sw * .7}" stroke-linejoin="miter"/>`; }
  if (c.sides === 3) s += `<line x1="${-pad * .35}" y1="${H}" x2="${W + pad * .35}" y2="${H}" stroke="${ink}" stroke-width="${sw}" stroke-dasharray="${sw * 5} ${sw * 3}"/>`;
  if (c.combo) { const cb = c.combo, R = d.p?.doorSide === 'R'; s += `<rect x="${R ? 0 : cb.mx + c.p.frameFace}" y="${cb.Hw}" width="${R ? cb.mx : W - cb.mx - c.p.frameFace}" height="${cb.sill}" fill="#c9b9a6" fill-opacity=".45" stroke="${ink}" stroke-width="${sw * .5}" stroke-dasharray="${sw * 3} ${sw * 3}"/>`; }
  for (const L of c.leaves) {
    if (L.kind === 'swing') { const hg = L.hinge, xh = hg === 'L' ? L.x : L.x + L.w, xo = hg === 'L' ? L.x + L.w : L.x; s += `<polyline points="${xo},${L.y} ${xh},${L.y + L.h / 2} ${xo},${L.y + L.h}" fill="none" stroke="#ff6f59" stroke-width="${sw * 1.2}" ${(d.p?.swing || 'in') === 'in' ? `stroke-dasharray="${sw * 6} ${sw * 4}"` : ''}/>`;
      const hx = hg === 'L' ? L.x + L.w - c.p.leafFace / 2 : L.x + c.p.leafFace / 2; s += `<rect x="${hx - sw * 3}" y="${L.y + L.h * .48}" width="${sw * 6}" height="${L.h * .07}" rx="${sw * 2}" fill="#ff6f59"/>`; }
    if (L.kind === 'fold' || L.kind === 'tilt') { const hg = L.hinge, xh = hg === 'L' ? L.x : L.x + L.w, xo = hg === 'L' ? L.x + L.w : L.x; s += `<polyline points="${xo},${L.y} ${xh},${L.y + L.h / 2} ${xo},${L.y + L.h}" fill="none" stroke="#ff6f59" stroke-width="${sw * 1.2}" ${(d.p?.swing || 'in') === 'in' && L.kind === 'tilt' ? `stroke-dasharray="${sw * 6} ${sw * 4}"` : ''}/>`; }
    if (L.kind === 'tilt') s += `<polyline points="${L.x},${L.y} ${L.x + L.w / 2},${L.y + L.h} ${L.x + L.w},${L.y}" fill="none" stroke="#ff6f59" stroke-width="${sw}" stroke-dasharray="${sw * 6} ${sw * 4}"/>`;
    if (L.kind === 'tilt' || L.kind === 'hopper') { const hx = L.kind === 'hopper' ? L.x + L.w / 2 : (L.hinge === 'L' ? L.x + L.w - c.p.leafFace / 2 : L.x + c.p.leafFace / 2); s += L.kind === 'hopper' ? `<rect x="${hx - L.w * .06}" y="${L.y + c.p.leafFace / 2 - sw * 3}" width="${L.w * .12}" height="${sw * 6}" rx="${sw * 2}" fill="#ff6f59"/>` : `<rect x="${hx - sw * 3}" y="${L.y + L.h * .48}" width="${sw * 6}" height="${L.h * .07}" rx="${sw * 2}" fill="#ff6f59"/>`; }
    if (L.kind === 'hopper') s += `<polyline points="${L.x},${L.y} ${L.x + L.w / 2},${L.y + L.h} ${L.x + L.w},${L.y}" fill="none" stroke="#ff6f59" stroke-width="${sw * 1.2}" stroke-dasharray="${sw * 6} ${sw * 4}"/>`;
    if (L.kind === 'pivot') { const ax = L.hinge === 'L' ? L.x + L.pivot : L.x + L.w - L.pivot; s += `<line x1="${ax}" y1="${L.y - sw * 8}" x2="${ax}" y2="${L.y + L.h + sw * 8}" stroke="#ff6f59" stroke-width="${sw}" stroke-dasharray="${sw * 10} ${sw * 3} ${sw * 2} ${sw * 3}"/><polyline points="${L.x},${L.y} ${ax},${L.y + L.h / 2} ${L.x},${L.y + L.h}" fill="none" stroke="#ff6f59" stroke-width="${sw * 1.2}"/><polyline points="${L.x + L.w},${L.y} ${ax},${L.y + L.h / 2} ${L.x + L.w},${L.y + L.h}" fill="none" stroke="#ff6f59" stroke-width="${sw * 1.2}" stroke-dasharray="${sw * 6} ${sw * 4}"/>`; }
    if (L.kind === 'fold' && L.stack) { const cy = L.y + L.h * .9, a = Math.min(L.w * .25, M * .05), cx = L.x + L.w / 2, dir = L.stack === 'L' ? -1 : 1; s += `<path d="M${cx - a} ${cy}H${cx + a}M${cx + dir * a - dir * a * .4} ${cy - a * .32}L${cx + dir * a} ${cy}L${cx + dir * a - dir * a * .4} ${cy + a * .32}" stroke="#ff6f59" stroke-width="${sw * 1.3}" fill="none"/>`; }
    if (L.kind === 'awning') { s += `<polyline points="${L.x},${L.y + L.h} ${L.x + L.w / 2},${L.y} ${L.x + L.w},${L.y + L.h}" fill="none" stroke="#ff6f59" stroke-width="${sw * 1.2}"/>`;
      s += `<rect x="${L.x + L.w / 2 - L.w * .06}" y="${L.y + L.h - c.p.leafFace / 2 - sw * 3}" width="${L.w * .12}" height="${sw * 6}" rx="${sw * 2}" fill="#ff6f59"/>`; }
    if (L.kind === 'slide') { const cy = L.y + L.h * .56, a = Math.min(L.w * .2, M * .06), cx = L.x + L.w / 2, dir = L.dir === 'L' ? -1 : 1; s += `<path d="M${cx - a} ${cy}H${cx + a}M${cx + dir * a - dir * a * .4} ${cy - a * .32}L${cx + dir * a} ${cy}L${cx + dir * a - dir * a * .4} ${cy + a * .32}" stroke="#ff6f59" stroke-width="${sw * 1.3}" fill="none"/>`; }
    if (!o.mini) s += `<text x="${L.x + L.w / 2}" y="${L.y + L.h * .2}" font-size="${M / 40}" font-family="Arial" text-anchor="middle" fill="${ink}">${L.no}</text>`;
  }
  if (!o.mini) s += kichThuoc(W, H, pad, sw, ink, M) + c.leaves.map(L => `<text x="${L.x + L.w / 2}" y="${-pad * .35}" font-size="${M / 31}" font-family="Arial" text-anchor="middle" fill="${ink}">${fmt(L.w, 1)}</text>`).join('');
  return s + '</svg>';
}
function kichThuoc(W, H, pad, sw, ink, M, F) {
  const fs = M / 27, y1 = H + pad * .75, x1 = W + pad * .7, X = F ? F.X : 0, FW = F ? F.W : W, y0 = F ? H - F.Y - F.H : 0, FH = F ? F.H : H;
  return `<g font-family="Arial" font-size="${fs}" fill="${ink}" text-anchor="middle"><line x1="${X}" y1="${y1}" x2="${X + FW}" y2="${y1}" stroke="${ink}" stroke-width="${sw * .6}"/><text x="${X + FW / 2}" y="${y1 + fs * 1.2}">${fmt(FW)}</text><line x1="${x1}" y1="${y0}" x2="${x1}" y2="${y0 + FH}" stroke="${ink}" stroke-width="${sw * .6}"/><text transform="translate(${x1 + fs * 1.1} ${y0 + FH / 2}) rotate(-90)">${fmt(FH)}</text></g>`;
}
const boxCol = (b, col) => b.role === 'counter' ? '#b9b4ab' : b.role === 'kick' ? '#3b3a38' : col;
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k)))); return `rgb(${c})`; };
function furnSvg(d, c, o = {}) {
  const W = c.W, H = c.H, M = Math.max(W, H), pad = o.mini ? 40 : M * .1, sw = o.mini ? 14 : M / 450, ink = o.ink || '#1d2b28', col = FIN[c.p.fin] || FIN['Gỗ sồi'], Y = (y, h) => H - y - h;
  let s = `<svg viewBox="${-pad} ${-pad} ${W + pad * 2.2} ${H + pad * 2.3}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="${ink}" stroke-opacity=".5" stroke-width="${sw}" stroke-dasharray="${sw * 6} ${sw * 4}"/><line x1="${-pad * .3}" y1="${H}" x2="${W + pad * .3}" y2="${H}" stroke="${ink}" stroke-width="${sw * 1.4}"/>`;
  for (const b of [...c.boxes].sort((a, b) => a.z + a.d - (b.z + b.d))) {
    s += `<rect x="${b.x}" y="${Y(b.y, b.h)}" width="${b.w}" height="${b.h}" fill="${boxCol(b, col)}" stroke="${ink}" stroke-width="${sw}"/>`;
    for (const f of b.fronts) { const v = sw * .45, g = Math.max(3, sw * .8), L = f.lw != null, x = L ? f.lx + v : f.x + g, y = L ? Y(f.ly, f.lh) + v : Y(f.y, f.h) + g, w = L ? f.lw - 2 * v : f.w - 2 * g, h = L ? f.lh - 2 * v : f.h - 2 * g;
      if (f.type === 'open') { s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000" fill-opacity=".28"/>`; continue; }
      if (f.type === 'cnc') { const hs = f.hole || 80, st = hs * 1.7; let q = ''; for (let yy = y + st / 2; yy < y + h - hs / 2; yy += st) for (let xx = x + st / 2; xx < x + w - hs / 2; xx += st) q += `M${xx} ${yy - hs / 2}L${xx + hs / 2} ${yy}L${xx} ${yy + hs / 2}L${xx - hs / 2} ${yy}Z`; s += `<path d="${q}" fill="#000" fill-opacity=".55"/>`; continue; }
      if (f.type === 'rail') { s += `<line x1="${f.x + 40}" y1="${Y(f.y, 0)}" x2="${f.x + f.w - 40}" y2="${Y(f.y, 0)}" stroke="${ink}" stroke-opacity=".45" stroke-width="${sw * 1.2}" stroke-dasharray="${sw * 3} ${sw * 3}"/>`; continue; }
      if (f.type === 'hoodin') { s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c9ccd1" stroke="${ink}" stroke-width="${sw * .6}"/><rect x="${x + w * .1}" y="${y + h * .55}" width="${w * .8}" height="${h * .18}" rx="${h * .08}" fill="#6b7280"/><text x="${x + w / 2}" y="${y + h * .42}" font-family="Arial" font-size="${Math.min(h * .4, M / 50)}" text-anchor="middle" fill="${ink}">Hút mùi âm</text>`; continue; }
      if (f.type === 'hood') { s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/><path d="M${x + w * .3} ${y}H${x + w * .7}V${y + h * .55}L${x + w * .95} ${y + h}H${x + w * .05}L${x + w * .3} ${y + h * .55}Z" fill="#c9ccd1" stroke="${ink}" stroke-width="${sw * .7}"/><text x="${x + w / 2}" y="${y + h * .85}" font-family="Arial" font-size="${Math.min(w / 7, M / 45)}" text-anchor="middle" fill="${ink}">Hút mùi</text>`; continue; }
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f.mirror ? '#dfe7ec' : f.glass ? '#cfe6f2' : col}" stroke="${ink}" stroke-width="${sw * .7}"/>`;
      if (f.glass) { const k = Math.min(w, h) * .12; s += `<rect x="${x + k * .5}" y="${y + k * .5}" width="${w - k}" height="${h - k}" fill="none" stroke="${ink}" stroke-opacity=".5" stroke-width="${sw * .5}"/><path d="M${x + w * .2} ${y + h * .35}L${x + w * .45} ${y + h * .15}M${x + w * .2} ${y + h * .55}L${x + w * .65} ${y + h * .2}" stroke="#fff" stroke-width="${sw * 1.2}"/>`; }
      if (f.type === 'door' && f.hinge === 'T') { s += `<polyline points="${x},${y + h} ${x + w / 2},${y} ${x + w},${y + h}" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="${sw * .6}" stroke-dasharray="${sw * 5} ${sw * 4}"/><rect x="${x + w * .4}" y="${y + h - Math.min(50, h * .2)}" width="${w * .2}" height="${sw * 3}" fill="#333"/>`; continue; }
      if (f.type === 'door' && f.hinge) { const xh = f.hinge === 'L' ? x : x + w, xo = f.hinge === 'L' ? x + w : x; s += `<polyline points="${xo},${y} ${xh},${y + h / 2} ${xo},${y + h}" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="${sw * .6}" stroke-dasharray="${sw * 5} ${sw * 4}"/>`; const hx = f.hinge === 'L' ? x + w - Math.min(60, w * .12) : x + Math.min(60, w * .12) - sw * 3; s += `<rect x="${hx}" y="${y + h * .45}" width="${sw * 3}" height="${Math.min(220, h * .12)}" fill="#333"/>`; }
      if (f.type === 'drawer') s += `<rect x="${x + w * .35}" y="${y + Math.min(40, h * .2)}" width="${w * .3}" height="${sw * 3}" fill="#333"/>`;
      if (f.type === 'slide') s += `<path d="M${x + w / 2 - Math.min(w * .18, M * .05)} ${y + h / 2}H${x + w / 2 + Math.min(w * .18, M * .05)}" stroke="#ff6f59" stroke-width="${sw * 1.3}"/>`;
    }
  }
  if (!o.mini) { for (const b of c.boxes) if (b.role === 'body' && b.ws && b.fk) { let x = b.x; b.ws.forEach((w, i) => { s += `<rect class="tkKT" onclick="TK.suaKT('${b.bk}',${i},'${b.fk}')" x="${x}" y="${Y(b.y, b.h)}" width="${w}" height="${b.h}" fill="#000" fill-opacity="0"/>`; x += w; }); }
    for (const b of c.boxes) if (b.role === 'body' && b.ws && b.fk) { const kh = ((c.p.kh || {})[b.fk]) || []; let x = b.x; b.ws.forEach((w, i) => { const t = kh[i]; if (t) { const fz = Math.min(M / 34, w / Math.max(3, t.length * .62)), tw = t.length * fz * .62 + fz; s += `<g pointer-events="none"><rect x="${x + w / 2 - tw / 2}" y="${Y(b.y + b.h / 2, 0) - fz * .9}" width="${tw}" height="${fz * 1.4}" rx="${fz * .3}" fill="#fff" fill-opacity=".9" stroke="#2563eb" stroke-width="${sw * .5}"/><text x="${x + w / 2}" y="${Y(b.y + b.h / 2, 0) + fz * .2}" font-family="Arial" font-weight="700" font-size="${fz}" text-anchor="middle" fill="#2563eb">${esc(t)}</text></g>`; } x += w; }); }
    for (const d of c.dev || []) { const cx = d.x + d.w / 2, yb = Y(d.y, 0);
      if (d.t === 'chau') s += `<path d="M${cx - 30} ${yb}V${yb - 130}Q${cx - 30} ${yb - 170} ${cx + 20} ${yb - 170}H${cx + 80}V${yb - 135}" fill="none" stroke="#6b7280" stroke-width="${sw * 3}" stroke-linecap="round"/><rect x="${d.x + d.w * .15}" y="${yb - 14}" width="${d.w * .7}" height="14" fill="#9aa3ad"/>`;
      else s += `<rect x="${d.x + d.w * .12}" y="${yb - 22}" width="${d.w * .76}" height="22" rx="6" fill="#222"/>`; } }
  if (!o.mini) { const fs = M / 32, gap = fs * 1.6;
    for (const b of c.boxes) { if (b.role !== 'body' || !b.ws || b.ws.length < 2 || c.boxes.some(q => q !== b && q.role === 'body' && Math.abs(q.y - (b.y + b.h)) < 1 && q.x < b.x + b.w && q.x + q.w > b.x)) continue;
      const duoi = c.boxes.some(q => q.role === 'counter' && Math.abs(q.y - (b.y + b.h)) < 1), yl = duoi ? H + gap * 1.1 : Y(b.y + b.h, 0) - gap * .5; let x = b.x;
      s += `<g font-family="Arial" font-size="${fs}" fill="#d9534f" text-anchor="middle"><line x1="${b.x}" y1="${yl}" x2="${b.x + b.w}" y2="${yl}" stroke="#d9534f" stroke-width="${sw * .6}"/>`;
      b.ws.forEach((w, i) => { s += `<line x1="${x}" y1="${yl - fs * .4}" x2="${x}" y2="${yl + fs * .4}" stroke="#d9534f" stroke-width="${sw * .6}"/><g class="tkKT" onclick="TK.suaKT('${b.bk}',${i},'${b.fk || ''}')"><rect x="${x + w / 2 - Math.min(fs * 2.4, w / 2 - fs * .15)}" y="${yl - fs * 1.35}" width="${Math.min(fs * 4.8, w - fs * .3)}" height="${fs * 1.5}" rx="${fs * .3}" fill="#fdecea" stroke="#d9534f" stroke-width="${sw * .4}"/><text x="${x + w / 2}" y="${yl - fs * .3}">${fmt(w)}</text></g>`; x += w; });
      s += `<line x1="${x}" y1="${yl - fs * .4}" x2="${x}" y2="${yl + fs * .4}" stroke="#d9534f" stroke-width="${sw * .6}"/></g>`; } }
  if (!o.mini && c.F) { s += kichThuoc(W, H, pad, sw, ink, M, c.F); const fs = M / 27, y1 = H + pad * .75;
    s += `<rect class="tkKT" onclick="TK.suaKT('fW')" x="${c.F.X + c.F.W / 2 - fs * 2.2}" y="${y1 + fs * .1}" width="${fs * 4.4}" height="${fs * 1.4}" fill="#d9534f" fill-opacity=".12" stroke="#d9534f" stroke-width="${sw * .4}" rx="${fs * .3}"/>`;
    if (c.t.sub !== 'bep') s += `<rect class="tkKT" onclick="TK.suaKT('fH')" x="${W + pad * .7 + fs * .2}" y="${H - c.F.Y - c.F.H / 2 - fs * 2.2}" width="${fs * 1.4}" height="${fs * 4.4}" fill="#d9534f" fill-opacity=".12" stroke="#d9534f" stroke-width="${sw * .4}" rx="${fs * .3}"/>`;
 }
  return s + '</svg>';
}
function mepSvg(d, c, o = {}) {
  const W = c.W, H = c.H, M = Math.max(W, H), pad = o.mini ? 40 : M * .1, sw = o.mini ? 14 : M / 450, ink = o.ink || '#1d2b28', r = o.mini ? M / 22 : M / 38;
  let s = `<svg viewBox="${-pad} ${-pad} ${W + pad * 2.2} ${H + pad * 2.3}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${W}" height="${H}" fill="#e9e5dd" stroke="${ink}" stroke-width="${sw}"/><line x1="${-pad * .3}" y1="${H}" x2="${W + pad * .3}" y2="${H}" stroke="${ink}" stroke-width="${sw * 1.4}"/>`;
  if (o.grid && !o.mini) { const g = o.grid; let gl = ''; for (let x = g; x < W; x += g) gl += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${x % 500 ? '#d9d3c8' : '#c4bcae'}" stroke-width="${sw * (x % 500 ? .35 : .6)}"/>`; for (let y = g; y < H; y += g) gl += `<line x1="0" y1="${H - y}" x2="${W}" y2="${H - y}" stroke="${y % 500 ? '#d9d3c8' : '#c4bcae'}" stroke-width="${sw * (y % 500 ? .35 : .6)}"/>`; s += gl; }
  for (const rt of c.routes.filter(x => MEPR[x.t].k === 'gv' || MEPR[x.t].k === 'gt')) { const w = MEPR[rt.t].k === 'gv' ? kt(rt.d).w : rt.d, pp = rt.pts.map(p => p[0] + ',' + (H - p[1])).join(' '), jn = MEPR[rt.t].k === 'gt' ? 'round' : 'miter';
    s += `<polyline points="${pp}" fill="none" stroke="#3f6f80" stroke-width="${w + sw * 2.4}" stroke-linejoin="${jn}"/><polyline points="${pp}" fill="none" stroke="${MEPR[rt.t].k === 'gt' ? '#d6e7ed' : '#cfdfe6'}" stroke-width="${w}" stroke-linejoin="${jn}"/><polyline points="${pp}" fill="none" stroke="#3f6f80" stroke-width="${sw * .7}" stroke-dasharray="${sw * 10} ${sw * 4} ${sw * 2} ${sw * 4}"/>`;
    if (!o.mini) { const a = rt.pts[0], b = rt.pts[1], mx = (a[0] + b[0]) / 2, my = H - (a[1] + b[1]) / 2, ng = Math.abs(a[1] - b[1]) < 1; s += ng ? `<text x="${mx}" y="${my + w / 2 + r * 1.1}" font-size="${r * .8}" font-family="Arial" text-anchor="middle" fill="#2d5563">${esc(nhanCo(rt.t, rt.d))}</text>` : `<text x="${mx + w / 2 + r * .9}" y="${my}" font-size="${r * .8}" font-family="Arial" text-anchor="middle" fill="#2d5563" transform="rotate(-90 ${mx + w / 2 + r * .9} ${my})">${esc(nhanCo(rt.t, rt.d))}</text>`; } }
  for (const rt of c.routes.filter(x => MEPR[x.t].k !== 'gv' && MEPR[x.t].k !== 'gt')) s += `<polyline points="${rt.pts.map(p => p[0] + ',' + (H - p[1])).join(' ')}" fill="none" stroke="${MEPR[rt.t].col}" stroke-width="${sw * (MEPR[rt.t].k === 'pvc' ? 1.6 + (rt.d || 60) / 40 : MEPR[rt.t].k === 'ppr' ? 1.6 + (rt.d || 20) / 20 : 2.2)}" stroke-linejoin="round" ${rt.t.startsWith('d') || rt.t === 'lan' ? `stroke-dasharray="${sw * 8} ${sw * 5}"` : ''}/>`;
  if (mRoute && d === D && mRoute.pts.length === 1) s += `<circle cx="${mRoute.pts[0][0]}" cy="${H - mRoute.pts[0][1]}" r="${r * .5}" fill="${MEPR[mRoute.t].col}"/>`;
  if (!o.mini) for (const j of (c.joints || [])) { if (j.fit === 'none') continue; const q = r * .62; s += `<rect x="${j.x - q}" y="${H - j.y - q}" width="${q * 2}" height="${q * 2}" rx="${q * .3}" fill="#fff" stroke="${MEPR[j.t].col}" stroke-width="${sw * 1.4}"/><text x="${j.x}" y="${H - j.y + q * .45}" font-size="${q * 1.25}" font-family="Arial" font-weight="700" text-anchor="middle" fill="${MEPR[j.t].col}">${FIT[j.fit].s}</text>`; }
  for (const i of c.items.filter(x => MEPI[x.t].gio)) { const z = kt(i.s), x0 = i.x - z.w / 2, y0 = H - i.y - z.h / 2; let sl = ''; for (let k = 1; k < 6; k++) sl += `<line x1="${x0 + 25}" y1="${y0 + z.h * k / 6}" x2="${x0 + z.w - 25}" y2="${y0 + z.h * k / 6}" stroke="#5f7f8c" stroke-width="${sw * .8}"/>`;
    s += `<rect x="${x0}" y="${y0}" width="${z.w}" height="${z.h}" fill="#eef3f5" stroke="${MEPI[i.t].col}" stroke-width="${sw * 2}"/>${sl}`; }
  for (const i of c.items) { const it = MEPI[i.t]; s += `<circle cx="${i.x}" cy="${H - i.y}" r="${r}" fill="${it.col}" stroke="#fff" stroke-width="${sw}"/><text x="${i.x}" y="${H - i.y + r * .35}" font-size="${r * .9}" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff">${it.s}</text>`; if (!o.mini) s += `<text x="${i.x + r * 1.3}" y="${H - i.y - r * .9}" font-size="${r * .75}" font-family="Arial" fill="${ink}">${i.no}</text>`; }
  if (!o.mini) s += kichThuoc(W, H, pad, sw, ink, M);
  return s + '</svg>';
}

// ---------------------------------------------------------------- ghép lên ảnh
function homo(q) { const [x0, y0] = q[0], [x1, y1] = q[1], [x2, y2] = q[2], [x3, y3] = q[3]; const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3; let g = 0, h = 0;
  if (Math.abs(sx) > 1e-9 || Math.abs(sy) > 1e-9) { const Dd = dx1 * dy2 - dx2 * dy1; g = (sx * dy2 - dx2 * sy) / Dd; h = (dx1 * sy - sx * dy1) / Dd; }
  const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, cc = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0; return (u, v) => { const w = g * u + h * v + 1; return [(a * u + b * v + cc) / w, (d * u + e * v + f) / w]; }; }
function veGhep(ctx, d, c, pts, Wp, Hp, sc = 1) {
  if (!c.ok || !pts) return; if (c.furn) return veGhepNT(ctx, d, c, pts, Wp, Hp, sc);
  const P = pts.map(p => [p[0] * Wp, p[1] * Hp]), m = homo([P[0], P[1], P[3], P[2]]);
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
  if (c.mep) { const q = (x, y) => m(x / c.W, (c.H - y) / c.H);
    for (const r of c.routes) { ctx.beginPath(); r.pts.forEach((p, i) => { const [a, b] = q(...p); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 7 * sc; ctx.stroke(); ctx.strokeStyle = MEPR[r.t].col; ctx.lineWidth = 4 * sc; ctx.setLineDash(r.t.startsWith('d') || r.t === 'lan' ? [10 * sc, 6 * sc] : []); ctx.stroke(); ctx.setLineDash([]); }
    if (mRoute && d === D && mRoute.pts.length === 1) { const [a, b] = q(...mRoute.pts[0]); ctx.beginPath(); ctx.arc(a, b, 6 * sc, 0, 7); ctx.fillStyle = MEPR[mRoute.t].col; ctx.fill(); }
    for (const i of c.items) { const [a, b] = q(i.x, i.y), it = MEPI[i.t], r = 11 * sc; ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fillStyle = it.col; ctx.fill(); ctx.lineWidth = 2 * sc; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `700 ${r * .85}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.s, a, b + 1); }
    ctx.restore(); return; }
  const poly = (x, y, w, h) => { const q = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => m(a / c.W, b / c.H)); ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
  for (const f of c.fills) { if (f.k === 'open') continue; poly(f.x, f.y, f.w, f.h); ctx.fillStyle = f.k === 'pano' ? 'rgba(150,160,156,.75)' : 'rgba(143,201,232,.4)'; ctx.fill(); }
  for (const b of c.bars) { const q = daGiacThanh(b, c).map(([a, bb]) => m(a / c.W, bb / c.H)); ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = b.kind === 'frame' ? '#e8ecea' : b.kind === 'bead' ? '#c4d8e2' : '#f4f6f5'; ctx.fill(); ctx.strokeStyle = '#1d2b28'; ctx.lineWidth = 1.2 * sc; ctx.stroke(); }
  for (const L of c.leaves) { if (L.kind === 'awning') { const A = m(L.x / c.W, (L.y + L.h) / c.H), B = m((L.x + L.w / 2) / c.W, L.y / c.H), C = m((L.x + L.w) / c.W, (L.y + L.h) / c.H); ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.strokeStyle = '#ff6f59'; ctx.lineWidth = 3 * sc; ctx.stroke(); continue; }
    if (L.kind === 'hopper') { const A = m(L.x / c.W, L.y / c.H), B = m((L.x + L.w / 2) / c.W, (L.y + L.h) / c.H), C = m((L.x + L.w) / c.W, L.y / c.H); ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.strokeStyle = '#ff6f59'; ctx.lineWidth = 3 * sc; ctx.setLineDash([12 * sc, 8 * sc]); ctx.stroke(); ctx.setLineDash([]); continue; }
    if (L.kind !== 'swing' && L.kind !== 'fold' && L.kind !== 'tilt' && L.kind !== 'pivot') continue; const xh = L.hinge === 'L' ? L.x : L.x + L.w, xo = L.hinge === 'L' ? L.x + L.w : L.x, A = m(xo / c.W, L.y / c.H), B = m(xh / c.W, (L.y + L.h / 2) / c.H), C = m(xo / c.W, (L.y + L.h) / c.H);
    ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.lineTo(...C); ctx.strokeStyle = '#ff6f59'; ctx.lineWidth = 3 * sc; ctx.setLineDash((d.p?.swing || 'in') === 'in' ? [12 * sc, 8 * sc] : []); ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
}
function veGhepNT(ctx, d, c, pts, Wp, Hp, sc) {
  const cam = makeCam(pts, Wp, Hp, c.W, c.H); if (!cam) return;
  const col = FIN[c.p.fin] || FIN['Gỗ sồi'], H = c.H, C = cam.C, Cy = H - C[1], P = (x, y, z) => cam.proj(x, H - y, z), faces = [];
  for (const b of c.boxes) { const x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h, z0 = b.z, z1 = b.z + b.d, bc = boxCol(b, col);
    const F = (q, n, ctr, k, front) => { if ((n[0] * (C[0] - ctr[0]) + n[1] * (Cy - ctr[1]) + n[2] * (C[2] - ctr[2])) <= 0) return; const pp = q.map(v => P(...v)); if (pp.some(p => p[2] <= 1)) return; faces.push({ pp, dep: Math.hypot(C[0] - ctr[0], Cy - ctr[1], C[2] - ctr[2]), fill: shade(bc, k), b, front }); };
    F([[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], [0, 0, 1], [(x0 + x1) / 2, (y0 + y1) / 2, z1], 1, true);
    F([[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], [-1, 0, 0], [x0, (y0 + y1) / 2, (z0 + z1) / 2], .78);
    F([[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], [1, 0, 0], [x1, (y0 + y1) / 2, (z0 + z1) / 2], .78);
    F([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0], [(x0 + x1) / 2, y1, (z0 + z1) / 2], 1.12);
    F([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], [0, -1, 0], [(x0 + x1) / 2, y0, (z0 + z1) / 2], .55); }
  faces.sort((a, b) => b.dep - a.dep); ctx.save(); ctx.lineJoin = 'round';
  const poly = pp => { ctx.beginPath(); pp.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
  for (const b of c.boxes) { if (b.y > 5) continue; poly([[b.x - 30, 0, b.z], [b.x + b.w + 30, 0, b.z], [b.x + b.w + 30, 0, b.z + b.d + 60], [b.x - 30, 0, b.z + b.d + 60]].map(v => P(...v))); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fill(); }
  for (const f of faces) { poly(f.pp); ctx.fillStyle = f.fill; ctx.fill(); ctx.strokeStyle = 'rgba(20,20,20,.55)'; ctx.lineWidth = sc; ctx.stroke(); if (!f.front) continue;
    const b = f.b, z = b.z + b.d + .5;
    for (const fr of b.fronts) { const g = 4, x0 = fr.x + g, x1 = fr.x + fr.w - g, y0 = fr.y + g, y1 = fr.y + fr.h - g, q = (a, bb) => P(a, bb, z);
      if (fr.type === 'cnc') { const hs = fr.hole || 80, st = hs * 1.7; ctx.fillStyle = 'rgba(0,0,0,.55)'; for (let yy = y0 + st / 2; yy < y1 - hs / 2; yy += st) for (let xx = x0 + st / 2; xx < x1 - hs / 2; xx += st) { poly([q(xx, yy + hs / 2), q(xx + hs / 2, yy), q(xx, yy - hs / 2), q(xx - hs / 2, yy)]); ctx.fill(); } continue; }
      poly([q(x0, y1), q(x1, y1), q(x1, y0), q(x0, y0)]); if (fr.type === 'open') { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); continue; }
      ctx.strokeStyle = 'rgba(20,20,20,.7)'; ctx.lineWidth = 1.2 * sc; ctx.stroke(); ctx.fillStyle = '#2a2a2a';
      if (fr.type === 'door' && fr.hinge) { const hx = fr.hinge === 'L' ? x1 - 45 : x0 + 30, hy = y0 + (y1 - y0) * .45, hh = Math.min(200, (y1 - y0) * .12); poly([q(hx, hy + hh), q(hx + 15, hy + hh), q(hx + 15, hy), q(hx, hy)]); ctx.fill(); }
      if (fr.type === 'drawer') { const hy = y1 - Math.min(45, (y1 - y0) * .25), xa = x0 + (x1 - x0) * .35, xb = x0 + (x1 - x0) * .65; poly([q(xa, hy), q(xb, hy), q(xb, hy - 14), q(xa, hy - 14)]); ctx.fill(); } } }
  ctx.restore();
}

// ---------------------------------------------------------------- trình thiết kế
const cvT = $('tkCv'), gT = cvT.getContext('2d'); let keo = -1;
function veStage() {
  if (!D) return; const st = $('tkStage');
  if (!IMGT) { st.style.display = 'none'; return; } st.style.display = '';
  const maxW = st.clientWidth || innerWidth, maxH = innerHeight * .55, k = Math.min(maxW / IMGT.naturalWidth, maxH / IMGT.naturalHeight), w = IMGT.naturalWidth * k, h = IMGT.naturalHeight * k, r = devicePixelRatio || 1;
  cvT.width = w * r; cvT.height = h * r; cvT.style.width = w + 'px'; cvT.style.height = h + 'px'; gT.setTransform(r, 0, 0, r, 0, 0); gT.drawImage(IMGT, 0, 0, w, h);
  if (D.sv) for (const o of (CT.tk || [])) { if (o.id === D.id || o.sv !== D.sv || kindOf(o) !== kindOf(D)) continue; try { const co = calc(o); if (co.ok) { gT.save(); gT.globalAlpha = .45; veGhep(gT, o, co, o.pts, w, h, 1); gT.restore(); } } catch (e) {} }
  const c = calc(D);
  if (c.ok) veGhep(gT, D, c, D.pts, w, h, 1);
  else { const P = D.pts.map(p => [p[0] * w, p[1] * h]); gT.beginPath(); [P[0], P[1], P[3], P[2]].forEach((p, i) => i ? gT.lineTo(...p) : gT.moveTo(...p)); gT.closePath(); gT.setLineDash([8, 6]); gT.strokeStyle = '#ffd400'; gT.lineWidth = 2; gT.stroke(); gT.setLineDash([]); }
  D.pts.forEach((p, i) => { const x = p[0] * w, y = p[1] * h; gT.beginPath(); gT.arc(x, y, 13, 0, 7); gT.fillStyle = '#ffd400'; gT.fill(); gT.lineWidth = 2; gT.strokeStyle = '#1d2b28'; gT.stroke(); gT.fillStyle = '#1d2b28'; gT.font = '700 13px Arial'; gT.textAlign = 'center'; gT.textBaseline = 'middle'; gT.fillText(i + 1, x, y + 1); });
}
const ev = e => { const b = cvT.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height, b]; };
cvT.addEventListener('pointerdown', e => { if (!D) return; const [u, v, b] = ev(e); let best = -1, bd = 34; D.pts.forEach((p, i) => { const dd = Math.hypot((p[0] - u) * b.width, (p[1] - v) * b.height); if (dd < bd) { bd = dd; best = i; } });
  if (best >= 0) { keo = best; cvT.setPointerCapture(e.pointerId); e.preventDefault(); } else if (kindOf(D) === 'dn') { const p = anhSangMM(u, v); if (p) datDN(...p); } });
cvT.addEventListener('pointermove', e => { if (keo < 0) return; const [u, v] = ev(e); D.pts[keo] = [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))]; veStage(); });
['pointerup', 'pointercancel'].forEach(t => cvT.addEventListener(t, () => { keo = -1; }));
addEventListener('resize', () => { if ($('tkEd').classList.contains('on')) veStage(); });
function anhSangMM(u, v) { const c = calc(D); if (!c.ok) return null; const P = D.pts, Hm = homMat([P[0], P[1], P[2], P[3]], [[0, 0], [c.W, 0], [0, c.H], [c.W, c.H]]); if (!Hm) return null; const w = Hm[2][0] * u + Hm[2][1] * v + 1; return [(Hm[0][0] * u + Hm[0][1] * v + Hm[0][2]) / w, c.H - (Hm[1][0] * u + Hm[1][1] * v + Hm[1][2]) / w]; }

async function moTK(d) {
  D = JSON.parse(JSON.stringify(d)); if (!D.p) D.p = {}; if (!D.pts) D.pts = defPts(); mRoute = null;
  if (kindOf(D) === 'cua') matF = D.p.material || 'Sắt hộp';
  $('tkEd').classList.add('on'); $('hdr').style.display = 'none'; $('home').style.display = 'none';
  $('tkTtl').innerHTML = esc((D.id ? D.code : 'Thiết kế ' + KTEN[kindOf(D)] + ' mới')) + '<small>' + esc(trangCua(D)?.ten || 'Không dùng ảnh') + '</small>';
  await taiAnhTK(D); veBang(); $('tkBody').scrollTop = 0;
}
function dongTK() {
  $('tkEd').classList.remove('on'); $('hdr').style.display = ''; $('home').style.display = '';
  if (IMGT) { URL.revokeObjectURL(IMGT.src); IMGT = null; } D = null; moCT(CT.id);
}
function the(t, h) { return `<div class="card"><h2>${t}</h2>${h}</div>`; }
// Danh sách rộng khoang hiện tại dạng chữ ('600' hoặc '*'), đủ số khoang đang vẽ
function khoangArr(key, n) { const c = calc(D), b = c.boxes.find(q => q.bk === key); n = n || (b ? b.ws.length : 1);
  let src = String(D.p[key] || '').trim(); if (!src && key === 'upBayW') src = String(D.p.bayW || '').trim();
  let a = src ? src.split(/[\s,;x×+]+/).filter(Boolean) : []; a = a.slice(0, n); while (a.length < n) a.push('*');
  return a.map(x => (+x > 0 ? String(Math.round(+x)) : '*')); }
function veBang() {
  const k = kindOf(D), pg = trangCua(D), L = soDoTrang(pg);
  let h = '';
  if (IMGT) h += '<div class="muted" style="margin-bottom:10px">Kéo 4 điểm vàng tới 4 góc ô: 1 trên trái, 2 trên phải, 3 dưới trái, 4 dưới phải.' + (k === 'dn' ? ' Chạm chỗ khác trên ảnh để đặt thiết bị.' : '') + '</div>';
  let so = `<div class="tk2"><div><label class="f">Rộng ô (mm)</label><input type="number" inputmode="numeric" id="tk_W" value="${D.W || ''}"></div><div><label class="f">Cao ô (mm)</label><input type="number" inputmode="numeric" id="tk_H" value="${D.H || ''}"></div>
   <div><label class="f">Mã</label><input type="text" id="tk_code" value="${esc(D.code || '')}" placeholder="${k === 'cua' ? 'D01' : k === 'nt' ? 'T01' : 'DN01'}"></div><div><label class="f">${k === 'dn' ? 'Hao hụt (%)' : 'Số bộ'}</label><input type="number" inputmode="numeric" id="tk_${k === 'dn' ? 'waste' : 'sets'}" value="${k === 'dn' ? (D.p.waste ?? 10) : (D.sets || 1)}"></div></div>
   <label class="f">Vị trí</label><input type="text" id="tk_loc" value="${esc(D.loc || '')}">`;
  if (L.length) so += '<label class="f">Lấy từ số đo của trang “' + esc(pg.ten) + '”</label>' + L.map((x, i) => `<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span>${esc(x.s.name || '')} <b>${fmt(x.s.val)}</b> <span class="muted">${x.ngang ? 'ngang' : x.doc ? 'đứng' : 'xiên'}</span></span><span class="row"><button class="btn sm" onclick="TK.gan('W',${x.s.val})">Rộng</button><button class="btn sm" onclick="TK.gan('H',${x.s.val})">Cao</button>${D.tpl && tpl(D.tpl).kind === 'combo' ? `<button class="btn sm" onclick="TK.ganP('doorW',${x.s.val})">Ô đi</button><button class="btn sm" onclick="TK.ganP('winH',${x.s.val})">Cao ô bên</button>` : ''}</span></div>`).join('') + '<button class="btn sm" style="margin-top:8px" onclick="TK.layLai()">↺ Lấy lại rộng, cao và 4 góc từ trang</button>';
  else if (pg) so += '<div class="muted" style="margin-top:8px">Trang này chưa có nét kích thước nào có số đo. Nhập tay, hoặc quay lại trang khảo sát để đo.</div>';
  h += the('📏 Số đo', so);
  if (k === 'dn') h += bangDN(); else h += bangMau() + `<div class="card"><h2>📐 Kết quả</h2><div class="tkBig" id="tkQuick"></div><div class="tkWarn" id="tkWarn"></div><div class="tkElev" id="tkElev"></div></div>` + (k === 'nt' ? '<div class="card"><h2>🪵 Ván · nẹp chỉ · phụ kiện</h2><div id="tkVan"></div></div>' : '');
  h += `<div class="row"><button class="btn pri" onclick="TK.luu()">💾 Lưu</button><button class="btn" onclick="TK.pdf()">📄 Bản vẽ PDF</button><button class="btn" onclick="TK.mo3D()">🧊 3D</button>${k === 'cua' ? '<button class="btn" onclick="TK.tem(0)">🏷 Tem</button>' : ''}</div>`;
  $('tkPanel').innerHTML = h; ganNhap(); veKQ();
}
function bangMau() {
  const k = kindOf(D), t = tpl(D.tpl), p = { ...DEF, ...D.p };
  const chip = (key, v, l) => `<button class="${String(p[key]) === String(v) ? 'act' : ''}" onclick="TK.datP('${key}','${v}')">${l}</button>`;
  let h = '';
  if (k === 'cua') {
    h += '<div class="tkChips">' + ['Sắt hộp', 'Nhôm', 'Gỗ'].map(m => `<button class="${matF === m ? 'act' : ''}" onclick="TK.datP('material','${m}')">${m}</button>`).join('') + '</div>';
    h += '<div class="tkChips">' + [['all', 'Tất cả'], ['swing', 'Mở quay'], ['awning', 'Hất, lật'], ['slide', 'Lùa'], ['fold', 'Lùa xếp'], ['fix', 'Fix'], ['combo', 'Khung chung']].map(([x, l]) => `<button class="${kindF === x ? 'act' : ''}" onclick="TK.loc('${x}')">${l}</button>`).join('') + '</div>';
    h += '<div class="tkChips">' + FACES.map(([x, l]) => chip('face', x, l)).join('') + '</div>';
  } else h += '<div class="tkChips">' + Object.keys(FIN).map(x => `<button class="${p.fin === x ? 'act' : ''}" onclick="TK.datP('fin','${x}')"><i style="display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;background:${FIN[x]}"></i>${x}</button>`).join('') + '</div>'
    + (k === 'nt' ? '<div class="tkChips">' + ['MDF chống ẩm phủ melamine', 'MFC phủ melamine', 'Plywood phủ laminate', 'Gỗ tự nhiên', 'Nhựa PVC Picomat', 'Nhựa Ecoplast'].map(x => chip('vanLoai', x, x)).join('') + '</div><div class="tkChips">' + [15, 17, 18, 25].map(x => chip('vanDay', x, 'Ván ' + x + ' mm')).join('') + [3, 5, 8].map(x => chip('vanHau', x, 'Hậu ' + x)).join('') + '</div>' + '<div class="tkChips"><span class="muted" style="align-self:center;width:62px">Vân gỗ</span>' + [['', 'Tự động'], ['co', 'Giữ chiều vân'], ['khong', 'Không vân']].map(([v, l]) => chip('vanGo', v, l)).join('') + '</div>' : '');
  h += '<div class="tkLib">' + LIB.filter(x => k === 'nt' ? x.kind === 'furn' : x.kind !== 'furn' && x.kind !== 'mep' && (kindF === 'all' || nhomMo(x.kind) === kindF)).map(x => {
    const dd = { W: x.kind === 'slide' ? (x.n >= 4 ? 3000 : x.n === 3 ? 2400 : 1800) : x.kind === 'combo' ? 2640 : x.kind === 'furn' ? 2600 : x.kind === 'awning' || x.kind === 'hopper' ? (x.n === 2 ? 1600 : 900) : x.kind === 'fold' ? (x.n >= 5 ? 3600 : x.n === 4 ? 3000 : 2400) : x.kind === 'tilt' ? (x.n === 2 ? 1400 : 700) : x.kind === 'pivot' ? 1200 : (x.n === 4 ? 2600 : x.n === 2 ? 1600 : 900), H: x.kind === 'combo' ? 2400 : x.kind === 'furn' ? 2600 : x.kind === 'awning' ? (x.fix ? 1600 : 800) : x.kind === 'hopper' ? 600 : x.kind === 'tilt' ? 1400 : x.kind === 'pivot' ? 2400 : 2100, tpl: x.id, p: { ...D.p, frameSides: ['swing', 'fix', 'awning', 'tilt', 'hopper'].includes(x.kind) ? 4 : 3, fW: 0, fH: 0, fX: 0, fY: -1, fZ: 0 } };
    return `<button class="${D.tpl === x.id ? 'act' : ''}" onclick="TK.mau('${x.id}')">${elevSvg(dd, calc(dd), { mini: 1 })}${x.name}</button>`; }).join('') + '</div>';
  let dir = '';
  if (t.kind === 'swing' || t.kind === 'combo') { dir += `<label class="f">Hướng mở${t.kind === 'combo' ? ' cửa đi' : ''} · đứng ngoài nhìn vào</label>`; if (t.kind === 'combo' || t.n === 1) dir += `<div class="tkChips"><span class="muted" style="align-self:center;width:62px">Bản lề</span>${chip('hinge', 'L', 'Trái')}${chip('hinge', 'R', 'Phải')}</div>`; else dir += '<div class="muted">Bản lề hai bên.</div>'; dir += `<div class="tkChips"><span class="muted" style="align-self:center;width:62px">Chiều mở</span>${chip('swing', 'in', 'Vào trong')}${chip('swing', 'out', 'Ra ngoài')}</div>`; }
  if (t.kind === 'tilt' || t.kind === 'pivot' || t.lech) dir += `<label class="f">${t.kind === 'pivot' ? 'Trục xoay lệch về' : t.lech ? 'Cánh mẹ ở' : 'Bản lề quay ở'} · đứng ngoài nhìn vào</label><div class="tkChips">${chip('hinge', 'L', 'Trái')}${chip('hinge', 'R', 'Phải')}</div>` + (t.kind === 'tilt' ? '<div class="muted" style="margin:6px 0">Cánh quay lật: xoay tay nắm ngang để mở quay, xoay lên để lật vào trong (bản lề dưới). Ký hiệu: chữ V đỉnh ở cạnh bản lề là quay, chữ V đỉnh ở cạnh dưới là lật; nét đứt là mở vào trong.</div>' : '');
  if (t.kind === 'fold' && !t.meet) dir += `<label class="f">Xếp cánh về</label><div class="tkChips">${chip('foldSide', 'L', 'Bên trái')}${chip('foldSide', 'R', 'Bên phải')}</div>`;
  if (t.kind === 'fold') dir += '<div class="muted" style="margin:6px 0">Mũi tên dưới mỗi cánh chỉ hướng xếp. Cánh treo trên ray, có dẫn hướng dưới.</div>';
  if (t.kind === 'hopper') dir += '<div class="muted" style="margin:6px 0">Mở lật vào trong: bản lề cạnh dưới, tay nắm cạnh trên, có tay chống giới hạn góc lật.</div>';
  if (t.kind === 'awning') dir += `<div class="muted" style="margin:6px 0">Mở hất ra ngoài, bản lề chữ A hai cạnh đứng, tay nắm ở cạnh dưới. Ký hiệu chữ V ngược: đỉnh ở cạnh có bản lề (trên).</div>`;
  if (t.kind === 'slide' && !t.meet) dir += `<label class="f">Hướng lùa</label><div class="tkChips">${chip('slideDir', 'L', 'Về trái')}${chip('slideDir', 'R', 'Về phải')}</div>`;
  if (t.kind === 'combo') dir += `<label class="f">Khung chung</label><div class="tkChips"><span class="muted" style="align-self:center;width:62px">Cửa đi</span>${chip('doorSide', 'L', 'Bên trái')}${chip('doorSide', 'R', 'Bên phải')}</div>${t.part === 'win2' ? `<div class="tkChips"><span class="muted" style="align-self:center;width:62px">Sổ lùa</span>${chip('slideDir', 'L', 'Về trái')}${chip('slideDir', 'R', 'Về phải')}</div>` : ''}
   <div class="tk2"><div><label class="f">Rộng ô đi</label><input type="number" id="tp_doorW" value="${p.doorW}"></div><div><label class="f">Cao ô ${t.part === 'fix' ? 'fix' : 'cửa sổ'}</label><input type="number" id="tp_winH" value="${p.winH}"></div></div><label class="chk"><input type="checkbox" id="tp_mullionIncl" ${+p.mullionIncl ? 'checked' : ''}> Rộng ô đi đã gồm trụ chung</label>`;
  if (t.kind === 'furn') { const inp = (key, l, ph) => `<div><label class="f">${l}</label><input type="number" id="tp_${key}" value="${(key === 'fY' || key === 'topH') ? (+p[key] >= 0 ? p[key] : '') : (+p[key] ? p[key] : '')}" placeholder="${ph}"></div>`;
    dir += '<label class="f">Bố trí trong ô</label><div class="tk2">' + inp('fW', 'Rộng đồ', '= rộng ô') + (t.sub === 'bep' ? '' : inp('fH', t.sub === 'lavabo' ? 'Cao tủ lavabo' : 'Cao đồ', t.sub === 'ketv' ? '450' : t.sub === 'lavabo' ? '500' : '= cao ô')) + inp('fD', t.sub.startsWith('vach') ? 'Dày' : 'Sâu', { tuao: '600', bep: '580', lavabo: '480', ketv: '400', kesach: '300', vachlam: '40', vachcnc: '18' }[t.sub]) + inp('fX', 'Cách mép trái', '0') + (t.sub === 'bep' ? '' : inp('fY', 'Cách sàn', t.sub === 'ketv' ? '200' : t.sub === 'lavabo' ? '350' : '0')) + inp('fZ', 'Nhô ra (+) / lùi (−)', '0');
    const inpT = (key, l, ph) => `<div style="grid-column:1/-1"><label class="f">${l}</label><input type="text" inputmode="text" id="tp_${key}" value="${esc(p[key] || '')}" placeholder="${ph}"></div>`;
    if (t.sub === 'tuao') dir += inp('bays', 'Số khoang', 'tự chia') + inp('topH', 'Tủ trên cao', 'tự tính') + inp('drawers', 'Ngăn kéo', '2') + inpT('bayW', 'Rộng từng khoang (mm, trái → phải)', 'VD: 900 600 * *   (* = tự chia, trống = chia đều)');
    if (t.sub === 'bep') dir += inp('bays', 'Số module', 'tự chia') + inp('drawers', 'Ngăn kéo', '2') + inp('lowH', 'Cao tủ dưới', '810') + inp('upY', 'Đáy tủ trên', '1450') + inp('upH', 'Cao tủ trên', '700') + inpT('bayW', 'Rộng từng khoang tủ dưới (mm, trái → phải)', 'VD: 450 900 600 * *   (* = tự chia, trống = chia đều)') + inpT('upBayW', 'Rộng từng khoang tủ trên', 'trống = giống tủ dưới');
    if (t.sub === 'lavabo') dir += inp('bays', 'Số khoang', 'tự chia') + inp('drawers', 'Ngăn kéo', '2') + inp('gH', 'Cao tủ gương (0 = không)', '700') + inp('gY', 'Đáy tủ gương cách sàn', '1150') + inpT('bayW', 'Rộng từng khoang tủ lavabo (mm, trái → phải)', 'VD: 400 * 400   (* = tự chia, trống = chia đều)') + inpT('upBayW', 'Rộng từng khoang tủ gương', 'trống = giống tủ dưới');
    if (t.sub === 'kesach') dir += inp('kRows', 'Số tầng', 'tự chia') + inp('kCols', 'Số cột', 'tự chia') + inp('doorRows', 'Tầng có cánh', '0');
    if (t.sub === 'vachlam') dir += inp('slatW', 'Bản lam', '40') + inp('slatGap', 'Khe lam', '40');
    if (t.sub === 'vachcnc') dir += inp('cncHole', 'Cỡ lỗ', '80');
    const c = calc(D); dir += `</div><div class="tkChips"><span class="muted" style="align-self:center;width:62px">Đặt</span><button class="${+p.fZ === 0 ? 'act' : ''}" onclick="TK.datZ(0)">Sát mặt ô</button><button class="${c.F && +p.fZ === -c.F.D ? 'act' : ''}" onclick="TK.datZ(1)">Âm vào trong ô</button></div>`;
    if (t.sub === 'tuao') dir += `<div class="tkChips"><span class="muted" style="align-self:center;width:62px">Cánh</span>${chip('doorType', 'mo', 'Mở quay')}${chip('doorType', 'lua', 'Lùa')}</div>`; }
  h = the(k === 'cua' ? '🚪 Mẫu cửa' : '🛋 Mẫu nội thất', h + dir);
  if (k === 'cua') h += `<div class="card"><details><summary style="font-weight:600;cursor:pointer">⚙ Thông số khung, khe, kính, nẹp</summary><div class="row" style="margin:8px 0"><button class="btn sm" onclick="TK.xoay('frame')">Xoay tiết diện khung bao</button><button class="btn sm" onclick="TK.xoay('leaf')">Xoay tiết diện cánh</button></div><div class="tk2">${thongSo()}</div></details></div>`;
  return h;
}
const PARAMS = [['color', 'Màu', ''], ['frameSides', 'Khung bao', [[3, '3 cạnh'], [4, '4 cạnh']], 'nocombo'], ['frameJoint', 'Góc khung bao', [[90, 'Thẳng 90°'], [45, 'Ghép 45°']], 'nocombo'], ['frameFace', 'Khung: mặt', 'n'], ['frameDepth', 'Khung: sâu', 'n'], ['leafFace', 'Cánh: mặt', 'n'], ['leafDepth', 'Cánh: sâu', 'n'], ['leafJoint', 'Góc cánh', [[45, 'Ghép 45°'], [90, 'Thẳng 90°']]],
  ['overlap', 'Chồng mí', 'n', 'slide'], ['hDeduct', 'Trừ cao theo ray', 'n', 'slide'], ['sideGap', 'Khe biên', 'n', 'slide'], ['midGap', 'Khe giữa', 'n', 'slide'], ['gapSide', 'Hở 2 bên', 'n', 'swing'], ['gapTop', 'Hở trên', 'n', 'swing'], ['gapBottom', 'Hở dưới', 'n', 'swing'], ['gapMid', 'Khe giữa cánh', 'n', 'swingMid'], ['hatH', 'Cao ô hất (đến đố ngang)', 'n', 'hatfix'], ['leafRatio', 'Cánh mẹ chiếm (%)', 'n', 'lech'], ['pivotOff', 'Trục xoay cách mép (mm)', 'n', 'pivot'],
  ['rows', 'Số hàng ô', 'n', 'chiao'], ['cols', 'Số cột ô', 'n', 'chiao'], ['divW', 'Thanh chia: mặt', 'n', 'chiao'], ['divD', 'Thanh chia: sâu', 'n', 'chiao'], ['nanW', 'Nan: mặt', 'n', 'nan'], ['nanD', 'Nan: sâu', 'n', 'nan'], ['nanGap', 'Khe nan tối đa', 'n', 'nan'], ['panoThk', 'Dày pano', 'n', 'pano'],
  ['glassType', 'Loại kính', ''], ['glassColor', 'Màu kính', ''], ['glassThk', 'Dày kính', 'n'], ['glassGap', 'Hở kính mỗi mép', 'n'], ['beadW', 'Nẹp: rộng', 'n'], ['beadD', 'Nẹp: sâu', 'n'], ['beadFaces', 'Số mặt nẹp', 'n'], ['beadJoint', 'Góc nẹp', [[45, 'Ghép 45°'], [90, 'Thẳng 90°']]]];
function thongSo() {
  const t = tpl(D.tpl), p = { ...DEF, ...D.p }, k = t.kind;
  const show = g => !g || (g === 'slide' ? (k === 'slide' || (k === 'combo' && t.part === 'win2')) : g === 'swing' ? (['swing', 'combo', 'awning', 'fold', 'tilt', 'hopper', 'pivot'].includes(k)) : g === 'swingMid' ? (['swing', 'combo', 'fold', 'tilt'].includes(k)) : g === 'lech' ? !!t.lech : g === 'pivot' ? k === 'pivot' : g === 'hatfix' ? (k === 'awning' && !!t.fix) : g === 'nocombo' ? k !== 'combo' : p.face === g);
  return PARAMS.filter(x => show(x[3])).map(([key, l, ty]) => Array.isArray(ty) ? `<div><label class="f">${l}</label><select id="tp_${key}">${ty.map(([v, n]) => `<option value="${v}" ${String(p[key]) === String(v) ? 'selected' : ''}>${n}</option>`).join('')}</select></div>` : `<div><label class="f">${l}</label><input type="${ty === 'n' ? 'number' : 'text'}" id="tp_${key}" value="${esc(p[key])}"></div>`).join('');
}
function ganNhap() {
  $('tkPanel').querySelectorAll('input,select').forEach(el => el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'input', () => {
    const id = el.id; if (!id) return;
    if (id === 'tk_W' || id === 'tk_H') D[id.slice(3)] = toNum(el.value);
    else if (id === 'tk_code' || id === 'tk_loc') D[id.slice(3)] = el.value.trim();
    else if (id === 'tk_sets') D.sets = Math.max(1, parseInt(el.value) || 1);
    else if (id === 'tk_waste') D.p.waste = el.value === '' ? 10 : Math.max(0, +el.value || 0);
    else if (id.startsWith('tp_')) { const key = id.slice(3), def = DEF[key]; let v = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value; if (el.type !== 'checkbox' && typeof def === 'number') { const n = toNum(v); v = n === '' ? def : n; } D.p = { ...D.p, [key]: v };
      if (key === 'bays' && +v > 0) ['bayW', 'upBayW'].forEach(kk => { if (String(D.p[kk] || '').trim()) { const a = khoangArr(kk, Math.round(+v)); if (!a.some(x => x === '*')) a[a.length - 1] = '*'; D.p[kk] = a.join(' '); const f = $('tp_' + kk); if (f) f.value = D.p[kk]; } }); }
    else return;
    veKQ();
  }));
}
function veKQ() {
  const c = calc(D), k = kindOf(D);
  if (k === 'dn') { veDN(); return; }
  const big = [];
  if (c.ok && c.furn) { c.dims.forEach(x => big.push([x.label, `${fmt(x.w)} × ${fmt(x.h)} × ${fmt(x.d)}`])); big.push(['Ghi chú', c.dims.map(x => x.note).join('; ')]); }
  else if (c.ok) { c.dims.forEach(x => big.push([(x.zone ? x.zone + ': ' : '') + (x.n > 1 ? x.n + ' cánh, mỗi cánh' : 'Cánh'), `${fmt(x.leafW, 1)} × ${fmt(x.leafH, 1)}`])); if (c.t.kind === 'fix') big.push(['Lọt lòng', `${fmt(c.IW, 1)} × ${fmt(c.IH, 1)}`]); big.push(['Chi tiết', c.count]);
    const g = {}; c.glass.forEach(x => { const q = fmt(x.w, 1) + ' × ' + fmt(x.h, 1); g[q] = (g[q] || 0) + 1; }); const gs = Object.entries(g); if (gs.length) big.push(['Kính', gs.map(([q, v]) => v + ' × ' + q).join(', ')]); }
  if (c.ok && c.furn) veVan();
  if ($('tkQuick')) $('tkQuick').innerHTML = big.map(([a, b]) => `<div>${esc(a)}<b>${esc(b)}</b></div>`).join('');
  const miss = []; if (!(D.W > 0)) miss.push('rộng'); if (!(D.H > 0)) miss.push('cao');
  const p = { ...DEF, ...D.p };
  if ($('tkWarn')) $('tkWarn').textContent = (miss.length ? `Còn thiếu ${miss.join(' và ')}. ` : '') + [...new Set(c.warn || [])].join('. ') + (!c.furn && p.material !== 'Sắt hộp' ? ` Với ${String(p.material).toLowerCase()}, đối chiếu mộng, rãnh, phụ kiện của hệ trước khi chốt bảng cắt.` : '') + (c.combo ? ` Phần ngang còn lại ${fmt(c.combo.rest)}, bệ cao ${fmt(c.combo.sill)}.` : '');
  if ($('tkElev')) $('tkElev').innerHTML = elevSvg(D, c, {}) + (c.ok && c.furn && c.boxes.some(b => b.ws) ? '<div style="color:#c0392b;font-size:12px;padding:0 10px 8px">Chạm số đỏ: sửa kích thước · Chạm vào khoang: đổi cánh, ngăn kéo, thiết bị, ký hiệu</div>' : '');
  veStage();
}
// ---- điện nước
function bangDN() {
  const p = D.p, g = p.grid ?? 100;
  let h = the('🛠 Công cụ', `<div class="muted" id="dnMsg" style="margin-bottom:8px"></div><div id="dnSize"></div>
    <div class="tkChips">${[[0, 'Tắt lưới'], [50, 'Lưới 50'], [100, 'Lưới 100'], [250, 'Lưới 250']].map(([v, l]) => `<button class="${g === v ? 'act' : ''}" onclick="TK.dnCfg('grid',${v})">${l}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" ${p.ortho !== false ? 'checked' : ''} onchange="TK.dnCfg('ortho',this.checked)"> Vẽ vuông góc · 45°</label>
    <label class="chk"><input type="checkbox" id="dnSnap" ${p.caoChuan !== false ? 'checked' : ''} onchange="TK.dnCfg('caoChuan',this.checked)"> Gióng theo cao chuẩn (ổ cắm 300, công tắc 1250, cấp nước 600…)</label>
    <div class="muted" style="margin-top:6px">Chọn công cụ ở thanh bên phải mặt đứng. Tuyến tự bắt dính vào thiết bị, điểm nối và giữa đoạn ống cùng hệ (thành tê, khác cỡ thành tê thu). Muốn rẽ nhánh từ ống có sẵn: bấm ┳ rồi chạm vào ống. Phụ kiện tại điểm nối tự chọn theo góc; dùng 🔧 để đổi.</div>`);
  h += `<div class="card"><h2>📐 Mặt đứng</h2><div class="dnWrap"><div class="tkElev" id="tkElev"></div><div class="dnBar" id="dnBar"></div></div></div>`;
  h += the('📋 Danh sách', '<div style="overflow-x:auto"><table class="tkTbl" id="dnTbl"></table></div>');
  h += the('📦 Vật tư', '<table class="tkTbl" id="dnAcc"></table><div class="tkWarn" id="tkWarn"></div>');
  return h;
}
const DNTEN = { d25: 'Đ', d15: 'Đ', lan: 'LAN', pl: 'L', pn: 'N', t60: 'T', t90: 'T', gv: '', gt: 'GT' };
const timCo = (m, v) => { const f = m.sizes.find(x => String(x) === String(v)); return f !== undefined ? f : m.d; };
const coHT = t => timCo(MEPR[t], D.p.co && D.p.co[t]);
const coHTI = t => timCo(MEPI[t], D.p.coMG && D.p.coMG[t]);
const nhanX = v => String(v).replace('x', '×');
const nhanCo = (t, d) => { const k = MEPR[t].k; return k === 'lan' ? '' : k === 'day' ? String(d).replace('.', ',') : k === 'gv' ? nhanX(d) : k === 'gt' ? 'D' + d : String(d); };
const nhanCoDai = (t, v) => { const k = MEPR[t].k; return k === 'day' ? nhanCo(t, v) + ' mm²' : k === 'gv' ? nhanX(v) : 'D' + v; };
let VPX = 0;
function thanhDN() {
  const b = (k, ic, tt, act, fn) => `<button class="${act ? 'act' : ''}" title="${esc(tt)}" onclick="${fn || `TK.cong('${k}')`}">${ic}</button>`;
  let h = b('sel', '✋', 'Chọn, kéo điểm', mTool === 'sel') + b('fit', '🔧', 'Phụ kiện tại điểm nối', mTool === 'fit') + b('del', '🗑', 'Xóa', mTool === 'del') + '<hr>';
  h += Object.entries(MEPI).map(([k, it]) => b(k, `<i class="dot" style="background:${it.col}">${it.s}</i>`, it.n, mTool === k)).join('') + '<hr>';
  h += b('nhanh', '<b style="font-size:19px">┳</b><small>nhánh</small>', 'Rẽ nhánh từ ống có sẵn', mTool === 'nhanh');
  h += Object.entries(MEPR).map(([k, r]) => b('r:' + k, `<i class="ln" style="background:${r.col};height:${r.k === 'gv' ? 10 : r.k === 'gt' ? 8 : r.k === 'pvc' ? 6 : 4}px;${r.k === 'gt' ? 'border-radius:5px' : ''}"></i><small>${DNTEN[k]}${r.k === 'lan' ? '' : ' ' + nhanCo(k, coHT(k))}</small>`, tenTuyen(k, coHT(k)), mTool === 'r:' + k)).join('') + '<hr>';
  h += b('', '✓', 'Kết thúc tuyến', 0, 'TK.hetTuyen()') + b('', '↶', 'Hoàn tác', 0, 'TK.hoanTac()');
  return h;
}
function veDN() {
  const c = calc(D);
  $('dnBar').innerHTML = thanhDN();
  const it = MEPI[mTool], rt = mTool.startsWith('r:') ? MEPR[mTool.slice(2)] : null;
  const tt = mRoute ? mRoute.t : rt ? mTool.slice(2) : null;
  $('dnSize').innerHTML = tt && MEPR[tt].sizes.length ? `<label class="f">${MEPR[tt].k === 'day' ? 'Tiết diện dây (mm²)' : MEPR[tt].k === 'gv' ? 'Kích thước ống gió rộng × cao (mm)' : 'Đường kính ống (mm)'}</label><div class="tkChips">${MEPR[tt].sizes.map(v => `<button class="${String(mRoute ? coTuyen(mRoute) : coHT(tt)) === String(v) ? 'act' : ''}" onclick="TK.dnCo('${tt}','${v}')">${nhanCoDai(tt, v)}</button>`).join('')}</div>`
    : MEPI[mTool] && MEPI[mTool].sizes ? `<label class="f">Kích thước miệng gió (mm)</label><div class="tkChips">${MEPI[mTool].sizes.map(v => `<button class="${String(coHTI(mTool)) === v ? 'act' : ''}" onclick="TK.dnCoI('${mTool}','${v}')">${nhanX(v)}</button>`).join('')}</div>` : '';
  $('dnMsg').innerHTML = mRoute ? `Đang vẽ <b>${tenTuyen(mRoute.t, coTuyen(mRoute))}</b>: ${mRoute.pts.length} điểm. Bấm ✓ để kết thúc.` : rt ? `Vẽ <b>${tenTuyen(mTool.slice(2), coHT(mTool.slice(2)))}</b>: chạm điểm đầu, hoặc chạm vào ống có sẵn để rẽ nhánh.` : mTool === 'nhanh' ? '┳ Chạm vào ống hoặc dây có sẵn để chọn điểm rẽ nhánh.' : it ? `Đặt <b>${it.n}</b>: chạm lên mặt đứng hoặc ảnh.` : mTool === 'fit' ? '🔧 Chạm vào một điểm nối để chọn phụ kiện (cút, lơi, tê, van…).' : mTool === 'del' ? '🗑 Chạm thiết bị hoặc tuyến để xóa.' : '✋ Kéo thiết bị hoặc điểm của tuyến. Các tuyến nối cùng điểm đi theo.';
  $('tkElev').innerHTML = c.ok ? mepSvg(D, c, { grid: D.p.grid ?? 100 }) : '<div class="muted" style="padding:12px;color:#555">Nhập rộng và cao ô tường để bắt đầu.</div>';
  const nf = (c.joints || []).filter(j => j.fit !== 'none');
  $('dnTbl').innerHTML = c.ok && (c.items.length || c.routes.length) ? '<tr><th>#</th><th>Hạng mục</th><th class="n">Cách trái</th><th class="n">Cách sàn</th><th></th></tr>' + c.items.map((i, k) => `<tr><td>${i.no}</td><td>${MEPI[i.t].n}${i.s ? `<br><select onchange="TK.coTB(${k},this.value)" style="margin-top:4px;padding:4px 6px">${MEPI[i.t].sizes.map(v => `<option value="${v}" ${v === i.s ? 'selected' : ''}>${nhanX(v)}</option>`).join('')}</select>` : ''}</td><td class="n"><input type="number" data-ix="${k}" data-f="x" value="${i.x}"></td><td class="n"><input type="number" data-ix="${k}" data-f="y" value="${i.y}"></td><td><button class="btn sm bad" onclick="TK.xoaTB(${k})">✕</button></td></tr>`).join('') + c.routes.map((r, k) => `<tr><td>T${r.no}</td><td>${esc(r.ten)}${MEPR[r.t].sizes.length ? `<br><select onchange="TK.coTuyen(${k},this.value)" style="margin-top:4px;padding:4px 6px">${MEPR[r.t].sizes.map(v => `<option value="${v}" ${String(v) === String(r.d) ? 'selected' : ''}>${nhanCoDai(r.t, v)}</option>`).join('')}</select>` : ''}</td><td class="n" colspan="2">${fmt(r.len / 1000, 2)} m · ${r.pts.length} điểm</td><td><button class="btn sm bad" onclick="TK.xoaTuyen(${k})">✕</button></td></tr>`).join('')
    + nf.map(j => `<tr><td><span style="display:inline-block;min-width:18px;text-align:center;border:1.5px solid ${MEPR[j.t].col};border-radius:4px;font-size:11px;font-weight:700">${FIT[j.fit].s}</span></td><td>${esc(tenFit(j.fit, j.t, j.sz))}${j.fit !== j.auto ? ' <span class="muted">(đổi tay)</span>' : ''}</td><td class="n">${fmt(j.x)}</td><td class="n">${fmt(j.y)}</td><td><button class="btn sm" onclick="TK.chonFit('${j.key}')">🔧</button></td></tr>`).join('') : '';
  $('dnTbl').querySelectorAll('input').forEach(el => el.onchange = () => { const v = toNum(el.value); if (v === '') return; D.p.items[+el.dataset.ix][el.dataset.f] = v; veDN(); });
  $('dnAcc').innerHTML = c.acc.length ? '<tr><th>Vật tư</th><th class="n">Số lượng</th><th>Ghi chú</th></tr>' + c.acc.map(a => `<tr><td>${esc(a.name)}</td><td class="n">${fmt(a.qty, 1)} ${a.unit}</td><td class="muted">${esc(a.note || '')}</td></tr>`).join('') : '';
  $('tkWarn').textContent = [...new Set(c.warn)].join('. ') + (!(D.W > 0 && D.H > 0) ? 'Còn thiếu rộng hoặc cao ô tường.' : '');
  const sv = $('tkElev').querySelector('svg'); if (sv) ganSvgDN(sv);
  veStage();
}
// toạ độ mm từ sự kiện chạm trên mặt đứng
function mmSvg(sv, e) { const pt = sv.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(sv.getScreenCTM().inverse()); return [q.x, D.H - q.y]; }
const tolDN = () => VPX > 0 ? Math.max(Math.max(D.W, D.H) * .012, 30 / VPX) : Math.max(D.W, D.H) * .03;
const luoi = v => { const g = D.p.grid ?? 100; return g ? Math.round(v / g) * g : Math.round(v); };
let keoDN = null;
function ganSvgDN(sv) {
  sv.style.touchAction = mTool === 'sel' ? 'none' : ''; try { VPX = sv.getScreenCTM().a || 0; } catch (e) { VPX = 0; }
  sv.onclick = e => { if (mTool === 'sel') return; const [x, y] = mmSvg(sv, e); datDN(x, y); };
  sv.onpointerdown = e => { if (mTool !== 'sel') return; const [x, y] = mmSvg(sv, e), T = tolDN(); let best = null, bd = T;
    (D.p.items || []).forEach(i => { const d = Math.hypot(i.x - x, i.y - y); if (d < bd) { bd = d; best = { x: i.x, y: i.y }; } });
    (D.p.routes || []).forEach(r => r.pts.forEach(p => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = { x: p[0], y: p[1] }; } }));
    if (!best) return; e.preventDefault(); sv.setPointerCapture(e.pointerId);
    // gom mọi thứ nằm ở điểm đó để kéo cùng
    const o = best, ds = []; (D.p.items || []).forEach(i => { if (Math.abs(i.x - o.x) < 1 && Math.abs(i.y - o.y) < 1) ds.push(i); }); (D.p.routes || []).forEach(r => r.pts.forEach(p => { if (Math.abs(p[0] - o.x) < 1 && Math.abs(p[1] - o.y) < 1) ds.push(p); }));
    keoDN = { ds, sv }; };
  sv.onpointermove = e => { if (!keoDN) return; let [x, y] = mmSvg(sv, e); x = Math.min(D.W, Math.max(0, luoi(x))); y = Math.min(D.H, Math.max(0, luoi(y)));
    keoDN.ds.forEach(o => { if (Array.isArray(o)) { o[0] = x; o[1] = y; } else { o.x = x; o.y = y; } });
    const s = mepSvg(D, calc(D), { grid: D.p.grid ?? 100 }); sv.innerHTML = s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''); };
  sv.onpointerup = sv.onpointercancel = () => { if (!keoDN) return; keoDN = null; veDN(); };
}
// bắt điểm: thiết bị → điểm nối → giữa đoạn cùng loại (tê) → vuông góc/45° → lưới
function batDiem(x, y, t) {
  const T = tolDN(), lp = mRoute && mRoute.pts.length ? mRoute.pts[mRoute.pts.length - 1] : null; let best = null, bd = T;
  (D.p.items || []).forEach(i => { const d = Math.hypot(i.x - x, i.y - y); if (d < bd) { bd = d; best = [i.x, i.y]; } });
  if (!best) (D.p.routes || []).forEach(r => r.pts.forEach(p => { if (r === mRoute && p === lp) return; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = [p[0], p[1]]; } }));
  if (best) return { pt: best, dinh: 1 };
  // điểm đặt tự do: hướng vuông góc / 45° so với điểm trước
  let ax = null, a = 0; if (lp && D.p.ortho !== false) { const dx = x - lp[0], dy = y - lp[1]; a = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    if (Math.abs(Math.cos(a)) < 1e-6) { x = lp[0]; ax = 'y'; } else if (Math.abs(Math.sin(a)) < 1e-6) { y = lp[1]; ax = 'x'; } else ax = 'd'; }
  // chạm gần giữa đoạn tuyến cùng loại → nối vào thành tê
  (D.p.routes || []).forEach(r => { if (NHOM(r.t) !== NHOM(t) || r === mRoute) return; for (let j = 1; j < r.pts.length; j++) { const p0 = r.pts[j - 1], p1 = r.pts[j], dx = p1[0] - p0[0], dy = p1[1] - p0[1], L2 = dx * dx + dy * dy; if (!L2) continue; const k = ((x - p0[0]) * dx + (y - p0[1]) * dy) / L2; if (k <= 0 || k >= 1) continue; const px = p0[0] + k * dx, py = p0[1] + k * dy, d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [Math.abs(dy) < 1 ? luoi(px) : Math.round(px), Math.abs(dx) < 1 ? luoi(py) : Math.round(py)]; } } });
  if (best) { if (lp && ax === 'y') best[0] = lp[0]; if (lp && ax === 'x') best[1] = lp[1]; return { pt: best, dinh: 1 }; }
  // bắt lưới
  if (ax === 'y') y = luoi(y); else if (ax === 'x') x = luoi(x);
  else if (ax === 'd') { const g = D.p.grid ?? 100, L = Math.hypot(x - lp[0], y - lp[1]) * Math.SQRT1_2, Lp = g ? Math.max(g, Math.round(L / g) * g) : L; x = lp[0] + Math.sign(Math.cos(a)) * Lp; y = lp[1] + Math.sign(Math.sin(a)) * Lp; }
  else { x = luoi(x); y = luoi(y); }
  return { pt: best || [x, y], dinh: !!best };
}
function datDN(x, y) {
  if (!(D.W > 0 && D.H > 0)) { toast('Nhập rộng và cao ô tường trước'); return; }
  D.p.items = D.p.items || []; D.p.routes = D.p.routes || [];
  x = Math.min(D.W, Math.max(0, x)); y = Math.min(D.H, Math.max(0, y));
  if (mTool === 'sel') return;
  if (mTool === 'nhanh') { const T = tolDN(); let best = null, bd = T, rr = null;
    D.p.routes.forEach(r => { r.pts.forEach(p => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = [p[0], p[1]]; rr = r; } });
      for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) continue; const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), px = a[0] + k * dx, py = a[1] + k * dy, d = Math.hypot(px - x, py - y);
        if (d < bd * .999) { bd = d; best = [Math.abs(dy) < 1 ? Math.min(Math.max(a[0], b[0]), Math.max(Math.min(a[0], b[0]), luoi(px))) : Math.round(px), Math.abs(dx) < 1 ? Math.min(Math.max(a[1], b[1]), Math.max(Math.min(a[1], b[1]), luoi(py))) : Math.round(py)]; rr = r; } } });
    if (!rr) { toast('Chạm gần ống hoặc dây có sẵn'); return; }
    hetTuyen(); mRoute = { t: rr.t, d: coHT(rr.t), pts: [best] }; D.p.routes.push(mRoute); mTool = 'r:' + rr.t; toast('Đã chọn điểm rẽ nhánh. Chạm điểm tiếp theo.'); veDN(); return; }
  if (mTool === 'fit') { const c = calc(D), T = tolDN(); let b = null, bd = T; (c.joints || []).forEach(j => { const d = Math.hypot(j.x - x, j.y - y); if (d < bd) { bd = d; b = j; } }); if (b) chonFit(b.key); else toast('Chạm gần một điểm nối'); return; }
  if (mTool === 'del') { const T = tolDN(); let ii = -1, bd = T; D.p.items.forEach((i, k) => { const d = Math.hypot(i.x - x, i.y - y); if (d < bd) { bd = d; ii = k; } });
    if (ii >= 0) { D.p.items.splice(ii, 1); veDN(); return; }
    let ri = -1; D.p.routes.forEach((r, k) => { for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), d = Math.hypot(a[0] + q * dx - x, a[1] + q * dy - y); if (d < bd) { bd = d; ri = k; } } });
    if (ri >= 0) { if (D.p.routes[ri] === mRoute) mRoute = null; D.p.routes.splice(ri, 1); veDN(); } else toast('Chạm gần thiết bị hoặc tuyến'); return; }
  if (mTool.startsWith('r:')) { const t = mTool.slice(2), s = batDiem(x, y, t); let [px, py] = s.pt; px = Math.min(D.W, Math.max(0, px)); py = Math.min(D.H, Math.max(0, py));
    if (!mRoute) { mRoute = { t, d: coHT(t), pts: [] }; D.p.routes.push(mRoute); }
    const lp = mRoute.pts[mRoute.pts.length - 1]; if (lp && lp[0] === px && lp[1] === py) return;
    mRoute.pts.push([px, py]);
    // chạm vào điểm đã có của tuyến khác (không phải điểm đầu) thì kết thúc tuyến luôn
    if (s.dinh && mRoute.pts.length > 1) { hetTuyen(); toast('Đã nối tuyến'); } }
  else if (MEPI[mTool]) { const it = MEPI[mTool]; let yy = luoi(y); if (D.p.caoChuan !== false) yy = it.h < 0 ? D.H + it.h : it.h; D.p.items.push({ t: mTool, x: luoi(x), y: Math.round(yy), ...(it.gio ? { s: coHTI(mTool) } : {}) }); }
  veDN();
}
function chonFit(key) {
  const c = calc(D), j = (c.joints || []).find(x => x.key === key); if (!j) return;
  const ds = FITHE[HE(j.t)];
  moModal(`<h2>Phụ kiện tại điểm nối <button class="ib x" onclick="dongModal()">✕</button></h2><div class="muted" style="margin-bottom:8px">${esc(tenTuyen(j.t, Math.max(...j.sz)))} · cách trái ${fmt(j.x)}, cách sàn ${fmt(j.y)} · ${j.n} ngả${j.deg ? ' · lệch ' + j.deg + '°' : ''}</div>
    <div class="menu">${ds.map(f => `<button onclick="TK.datFit('${key}','${f}')" style="${j.fit === f ? 'outline:2px solid var(--acc)' : ''}"><span style="display:inline-block;min-width:22px;text-align:center;border:1.5px solid ${MEPR[j.t].col};border-radius:5px;font-weight:700;margin-right:8px">${FIT[f].s || '–'}</span>${esc(f === 'none' ? FIT.none.n : tenFit(f, j.t, j.sz))}${f === j.auto ? ' <span class="muted">· tự chọn</span>' : ''}</button>`).join('')}</div>`);
}
function hetTuyen() { if (mRoute && mRoute.pts.length < 2) D.p.routes = D.p.routes.filter(r => r !== mRoute); mRoute = null; }

// ---------------------------------------------------------------- lưu, menu
async function luuTK() {
  hetTuyen(); const k = kindOf(D);
  if (!(D.W > 0 && D.H > 0)) { toast('Cần đủ rộng và cao ô'); return false; }
  CT.tk = CT.tk || [];
  if (!D.code) { const pre = k === 'cua' ? 'D' : k === 'nt' ? 'T' : 'DN'; let n = 1; while (CT.tk.some(x => x.code === pre + String(n).padStart(2, '0'))) n++; D.code = pre + String(n).padStart(2, '0'); }
  const d = JSON.parse(JSON.stringify(D));
  if (!d.id) { d.id = uid(); D.id = d.id; CT.tk.push(d); } else { const i = CT.tk.findIndex(x => x.id === d.id); if (i >= 0) CT.tk[i] = d; else CT.tk.push(d); }
  CT.sua = Date.now(); luu();
  $('tkTtl').innerHTML = esc(D.code) + '<small>' + esc(trangCua(D)?.ten || 'Không dùng ảnh') + '</small>';
  toast('Đã lưu ' + D.code); return true;
}
function menuTK() {
  const k = kindOf(D);
  moModal('<h2>' + esc(D.code || 'Thiết kế') + ' <button class="ib x" onclick="dongModal()">✕</button></h2><div class="menu">' +
    '<button onclick="dongModal();TK.pdf()">📄 Xuất bản vẽ PDF</button>' + '<button onclick="dongModal();TK.mo3D()">🧊 Mô hình 3D</button>' + '<button onclick="dongModal();TK.moPC()">🏠 Phối cảnh phòng + quay video</button>' +
    (k === 'cua' ? '<button onclick="dongModal();TK.tem(0)">🏷 Tem nhiệt 40 × 60</button><button onclick="dongModal();TK.tem(1)">🏷 Tem A4 · 27 tem 64 × 30</button>' : '') +
    (IMGT ? '<button onclick="dongModal();TK.docLai()">🔍 Đọc lại số ghi trên ảnh</button><button onclick="dongModal();TK.anhGhep()">🖼 Tải ảnh ghép</button><button onclick="dongModal();TK.datLai()">↺ Đặt lại 4 điểm</button>' : '') +
    (k === 'nt' && D.sv ? '<button onclick="dongModal();TK.themDo()">➕ Thêm đồ khác vào ảnh này</button>' : '') +
    '<button onclick="dongModal();TK.doiTrang()">🔁 Đổi trang khảo sát</button>' +
    (D.id ? '<button onclick="dongModal();TK.nhanBan()">⎘ Nhân bản</button><button onclick="TK.xoa()" style="color:var(--bad)">🗑 Xóa thiết kế</button>' : '') + '</div>');
}

// ---------------------------------------------------------------- thư viện ngoài (cần mạng lần đầu)
const URLS = { h2c: 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', pdf: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', three: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', orbit: 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js', qr: 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js' };
const daTai = {};
function can(k) { return daTai[k] || (daTai[k] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = URLS[k]; s.onload = ok; s.onerror = () => { delete daTai[k]; no(new Error(k)); }; document.head.appendChild(s); })); }
const slug = s => (s || 'cong-trinh').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
async function taoPDF(pages, ten) {
  toast('Đang tạo PDF…', 8000);
  try { await can('h2c'); await can('pdf'); } catch (e) { toast('Cần mạng để tải bộ tạo PDF lần đầu'); return; }
  const sh = $('tkSheet'), doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' }); let dau = true;
  for (const html of pages) { sh.innerHTML = html; const el = sh.firstElementChild; await Promise.all([...el.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    const c = await html2canvas(el, { scale: 2, backgroundColor: '#fff' }), pxP = c.width * 297 / 210;
    for (let y = 0; y < c.height - 2; y += pxP) { const p = document.createElement('canvas'); p.width = c.width; p.height = Math.min(pxP, c.height - y); p.getContext('2d').drawImage(c, 0, -y); if (!dau) doc.addPage(); dau = false; doc.addImage(p.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 210, p.height * 210 / c.width); } }
  sh.innerHTML = ''; guiFile(doc.output('blob'), ten); toast('Đã xuất ' + ten);
}
async function svgPng(svg, w = 1500) { const im = await taiAnh('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); const c = document.createElement('canvas'), vb = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number); c.width = w; c.height = w * vb[3] / vb[2]; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }
async function anhGhep(d, maxW) { const pg = trangCua(d); if (!pg || !pg.anh) return null; const b = await anhDoc(pg.anh); if (!b) return null; const u = URL.createObjectURL(b), im = await taiAnh(u), k = Math.min(1, (maxW || 1e9) / im.naturalWidth), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); veGhep(x, d, calc(d), d.pts, c.width, c.height, c.width / 900); URL.revokeObjectURL(u); return c; }
const bangCat = c => `<table><tr><th>Chi tiết</th><th>Mặt × sâu</th><th>Dài</th><th>SL/bộ</th><th>Hai đầu</th></tr>${c.pieces.map(p => `<tr><td>${p.name}${p.zone ? ' · ' + esc(p.zone) : ''}</td><td>${p.prof}</td><td>${fmt(p.len, 1)}</td><td>${p.qty}</td><td>${p.a1}° / ${p.a2}°</td></tr>`).join('')}</table>`;
const GCOL = { frame: '#4b5a56', leaf: '#2f8f6f', bead: '#3b7f9a', div: '#c97c2a', nan: '#c97c2a', glass: '#8fc9e8', pano: '#9aa5a1' }, GTEN = { frame: 'Khung bao', leaf: 'Khung cánh', bead: 'Nẹp kính', div: 'Thanh chia', nan: 'Nan', glass: 'Kính', pano: 'Pano' };
async function pdfTK() {
  if (!(await luuTK())) return; const d = D, c = calc(d), p = c.p, sets = +d.sets || 1, ten = `ban-ve-${slug(d.code)}-${slug(CT.ten)}.pdf`;
  toast('Đang dựng bản vẽ…', 8000);
  const el = await svgPng(elevSvg(d, c, { ink: '#111' })), comp = await anhGhep(d, 1600).catch(() => null), compU = comp ? comp.toDataURL('image/jpeg', .88) : null;
  const a3 = await chup3D(d, 0).catch(() => null), x3 = c.mep ? null : await chup3D(d, 1, !c.furn);
  const tong = c.mep ? 3 : 4;
  const hd = t => `<h1>${t}</h1><p>Công trình: <b>${esc(CT.ten)}</b>${CT.diaChi ? ' · ' + esc(CT.diaChi) : ''} · Mã: <b>${esc(d.code)}</b>${d.loc ? ' · Vị trí: <b>' + esc(d.loc) + '</b>' : ''} · ${sets} bộ · Đơn vị mm · ${new Date().toLocaleDateString('vi-VN')}</p>`;
  const ft = n => `<div class="ft"><span>MachTech Khảo sát · ${esc(CT.ten)} · ${esc(d.code)}</span><span>Trang ${n}/${tong}</span></div>`;
  const tb = rows => `<table style="margin-top:10px">${rows.map(([a, b]) => `<tr><td style="width:180px;color:#555">${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>`;
  let pages;
  if (c.mep) pages = [`<div class="pg">${hd('1 · MẶT ĐỨNG ĐIỆN NƯỚC')}<img src="${el}" style="max-height:600px"><table style="margin-top:10px"><tr><th>#</th><th>Hạng mục</th><th>Cách trái</th><th>Cách sàn</th></tr>${c.items.map(i => `<tr><td>${i.no}</td><td>${MEPI[i.t].n}</td><td>${fmt(i.x)}</td><td>${fmt(i.y)}</td></tr>`).join('')}${c.routes.map(r => `<tr><td>T${r.no}</td><td>${MEPR[r.t].n}</td><td colspan="2">${fmt(r.len / 1000, 2)} m</td></tr>`).join('')}</table>${ft(1)}</div>`,
    `<div class="pg">${hd('2 · ẢNH GHÉP · 3D')}${compU ? `<img src="${compU}" style="max-height:${a3 ? 450 : 860}px">` : ''}${a3 ? `<h2>Mô hình 3D</h2><img src="${a3}" style="max-height:${compU ? 400 : 760}px">` : ''}${!compU && !a3 ? '<p>Chưa có ảnh.</p>' : ''}${ft(2)}</div>`,
    `<div class="pg">${hd('3 · VẬT TƯ ĐIỆN NƯỚC')}<table><tr><th>Vật tư</th><th>Số lượng</th><th>Ghi chú</th></tr>${c.acc.map(a => `<tr><td>${esc(a.name)}</td><td>${fmt(a.qty, 1)} ${a.unit}</td><td>${esc(a.note || '')}</td></tr>`).join('')}</table><p style="margin-top:10px"><b>Lưu ý:</b> dây, ống tính theo tuyến vẽ trên mặt tường này, chưa gồm đoạn đi trần, đi sàn và về tủ điện.</p>${ft(3)}</div>`];
  else if (c.furn) { const cnt = {}; c.boxes.forEach(b => b.fronts.forEach(f => cnt[f.type] = (cnt[f.type] || 0) + 1));
    pages = [`<div class="pg">${hd('1 · MẶT ĐỨNG')}<img src="${el}" style="max-height:640px">${tb([['Mẫu', c.t.name], ['Ô tham chiếu', `${fmt(d.W)} × ${fmt(d.H)}`], ...c.dims.map(x => [x.label, `${fmt(x.w)} × ${fmt(x.h)} × sâu ${fmt(x.d)} · ${x.note}`]), ['Vị trí', `cách trái ${fmt(c.F?.X)}, cách sàn ${fmt(c.F?.Y)}, nhô/lùi ${fmt(c.F?.Z)}`], ['Màu ván', p.fin]])}${ft(1)}</div>`,
      `<div class="pg">${hd('2 · PHỐI CẢNH')}${compU ? `<img src="${compU}" style="max-height:470px">` : '<p>Chưa có ảnh.</p>'}<h2>Mô hình 3D · ${esc(p.fin)}</h2>${a3 ? `<img src="${a3}" style="max-height:${compU ? 380 : 720}px">` : ''}${ft(2)}</div>`,
      `<div class="pg">${hd('3 · TÁCH RỜI')}${x3 ? `<img src="${x3}" style="max-height:720px">` : ''}${ft(3)}</div>`,
      `<div class="auto">${hd('4 · SẢN XUẤT')}<table><tr><th>Khối</th><th>Rộng × Cao × Sâu</th><th>Ghi chú</th></tr>${c.boxes.map((b, i) => `<tr><td>${i + 1}. ${({ body: 'Thùng', kick: 'Chân', counter: 'Mặt đá', shelf: 'Kệ treo', slat: 'Thanh lam', panel: 'Tấm CNC' })[b.role] || b.role}</td><td>${fmt(b.w)} × ${fmt(b.h)} × ${fmt(b.d)}</td><td>cách sàn ${fmt(b.y)}${b.fronts.length ? ' · ' + b.fronts.length + ' mặt' : ''}</td></tr>`).join('')}</table><p>${cnt.door || 0} cánh mở, ${cnt.slide || 0} cánh lùa, ${cnt.drawer || 0} ngăn kéo, ${cnt.open || 0} ô mở.</p><h2>Bảng cắt ván · ${esc(p.vanLoai || DEF.vanLoai)} · ${sets} bộ</h2><table><tr><th>Chi tiết</th><th>Dài × Rộng</th><th>Dày</th><th>Vật liệu</th><th>SL</th></tr>${(c.panels || []).map(x => `<tr><td>${esc(x.name)}</td><td><b>${fmt(x.w)} × ${fmt(x.h)}</b></td><td>${fmt(x.t)}</td><td>${esc(x.mat)}</td><td>${x.qty * sets}</td></tr>`).join('')}</table>${(c.lam || []).length ? `<p>Thanh lam: ${c.lam.map(x => x.qty * sets + ' × ' + x.w + '×' + x.d + ' dài ' + x.len).join(', ')}</p>` : ''}<h2>Phụ kiện</h2><table>${c.acc.map(a => `<tr><td>${esc(a.name)}</td><td>${fmt(a.qty * sets, 1)} ${esc(a.unit)}</td><td>${esc(a.size || a.note || '')}</td></tr>`).join('')}</table>${ft(4)}</div>`]; }
  else { const P = project([d], DB.cfg.tk || {}); const g = {}; c.bars.forEach(b => g[b.kind] = (g[b.kind] || 0) + 1); c.fills.forEach(f => { if (f.k !== 'open') g[f.k] = (g[f.k] || 0) + 1; });
    const info = [['Mẫu', c.t.name], ['Kích thước tổng', `${fmt(d.W)} × ${fmt(d.H)}`], ...c.dims.map(x => [(x.zone ? x.zone + ' – ' : '') + 'Cánh', `${x.n} × (${fmt(x.leafW, 1)} × ${fmt(x.leafH, 1)})`]), ['Khung bao', `${c.sides} cạnh, ${c.t.kind === 'combo' ? 90 : p.frameJoint}°, ${p.frameFace} × ${p.frameDepth}`], ['Khung cánh', `${p.leafJoint}°, ${p.leafFace} × ${p.leafDepth}`], ['Vật liệu', `${p.material} · ${p.color}`]];
    if (c.t.kind === 'slide' || c.t.part === 'win2') info.push(['Ray · chồng mí', `${c.t.tracks || 2} ray · chồng ${p.overlap} · trừ cao ${p.hDeduct} · khe biên ${p.sideGap} · khe giữa ${p.midGap}`]);
    const KIEU = { fold: 'Lùa xếp, treo ray trên', tilt: 'Quay lật (quay và lật vào trong)', hopper: 'Mở lật vào trong, bản lề dưới', pivot: 'Xoay trục đứng, bản lề sàn' }; if (KIEU[c.t.kind]) info.push(['Kiểu mở', KIEU[c.t.kind]], ['Khe hở cánh', `2 bên ${p.gapSide} · trên ${p.gapTop} · dưới ${p.gapBottom} · giữa ${p.gapMid}`]);
    if (c.t.kind === 'awning') info.push(['Kiểu mở', 'Mở hất ra ngoài, bản lề chữ A'], ['Khe hở cánh', `2 bên ${p.gapSide} · trên ${p.gapTop} · dưới ${p.gapBottom}`]);
    if (c.t.kind === 'swing' || c.t.kind === 'combo') info.push(['Khe hở cánh', `2 bên ${p.gapSide} · trên ${p.gapTop} · dưới ${p.gapBottom} · giữa ${p.gapMid}`], ['Hướng mở (ngoài nhìn vào)', `${c.t.n > 1 && c.t.kind === 'swing' ? 'bản lề hai bên' : 'bản lề ' + (p.hinge === 'L' ? 'trái' : 'phải')}, ${p.swing === 'in' ? 'mở vào trong' : 'mở ra ngoài'}`]);
    if (c.combo) info.push(['Khung chung', `cửa đi ${p.doorSide === 'L' ? 'trái' : 'phải'}, ô đi ${fmt(c.combo.D)}${c.combo.incl ? ' (gồm trụ)' : ''}, ô bên ${fmt(c.combo.rest)} × ${fmt(c.combo.Hw)}, bệ ${fmt(c.combo.sill)}`]);
    if (c.glass.length) info.push(['Kính', `${p.glassType}, ${p.glassColor}, ${p.glassThk} mm, hở ${p.glassGap} mỗi mép`]);
    pages = [`<div class="pg">${hd('1 · MẶT ĐỨNG')}<img src="${el}" style="max-height:620px">${tb(info)}${ft(1)}</div>`,
      `<div class="pg">${hd('2 · PHỐI CẢNH')}${compU ? `<img src="${compU}" style="max-height:470px">` : '<p>Chưa có ảnh.</p>'}<h2>Mô hình 3D · ${esc(p.material)} ${esc(p.color)}</h2>${a3 ? `<img src="${a3}" style="max-height:${compU ? 380 : 720}px">` : ''}${ft(2)}</div>`,
      `<div class="auto">${hd('3 · TÁCH RỜI · ĐÁNH SỐ CHI TIẾT')}${x3 ? `<img src="${x3}" style="max-height:640px">` : ''}${bangTachRoi(c)}${ft(3)}</div>`,
      `<div class="pg">${hd('4 · SẢN XUẤT')}${bangCat(c)}<p>Tổng ${c.count} chi tiết/bộ, ${c.count * sets} tem. Thanh ghép 45° đo theo cạnh ngoài dài nhất.</p><h2>Vật tư cho ${sets} bộ (cây ${P.L} mm, mạch cưa ${P.k} mm)</h2><table><tr><th>Quy cách</th><th>Số đoạn</th><th>Dài thực (m)</th><th>Số cây</th></tr>${P.mats.map(m => `<tr><td>${esc(tenNhom(m))}</td><td>${m.count}</td><td>${fmt(m.total / 1000, 2)}</td><td><b>${m.nBars}</b></td></tr>`).join('')}</table>${P.acc.length ? `<h2>Phụ kiện</h2><table>${P.acc.map(a => `<tr><td>${esc(a.name)}</td><td>${fmt(a.qty, 1)} ${esc(a.unit)}</td><td>${a.len ? 'dài ' + fmt(a.len, 1) : esc(a.size || '')}</td></tr>`).join('')}</table>` : ''}<p style="margin-top:10px"><b>Lưu ý:</b> xác nhận số đo, vật liệu và phụ kiện tại công trình trước khi cắt.</p>${ft(4)}</div>`]; }
  await taoPDF(pages, ten);
}


// ---------------------------------------------------------------- video công trình → trang khảo sát
const VD = { list: [] };
function nhapVideo(quay) { let f = $('tkVid'); if (!f) { f = document.createElement('input'); f.type = 'file'; f.id = 'tkVid'; f.hidden = true; document.body.appendChild(f); f.onchange = () => { if (f.files[0]) moVideo(f.files[0]); f.value = ''; }; }
  f.accept = 'video/*'; if (quay) f.setAttribute('capture', 'environment'); else f.removeAttribute('capture'); f.click(); }
function moVideo(file) { if (VD.url) URL.revokeObjectURL(VD.url); VD.url = URL.createObjectURL(file); VD.list = []; VD.ten = file.name || 'video';
  moModal(`<h2>Lấy ảnh từ video <button class="ib x" onclick="TK.dongVideo()">✕</button></h2><video id="tkV" src="${VD.url}" playsinline muted preload="auto" style="width:100%;max-height:44vh;background:#000;border-radius:8px"></video>
    <input type="range" id="tkVt" min="0" max="1000" value="0" style="width:100%" oninput="TK.vtua(this.value)"><div class="row" style="justify-content:space-between"><span class="muted" id="tkVtt">0:00</span><span class="muted" id="tkVn">0 ảnh</span></div>
    <div class="row" style="gap:8px;margin-top:6px"><button class="btn pri" onclick="TK.vlay()">📸 Lấy khung này</button><button class="btn" onclick="TK.vtu(2)">⚡ Tự lấy mỗi 2 giây</button></div>
    <div id="tkVl" style="display:flex;gap:6px;overflow-x:auto;margin-top:8px;min-height:10px"></div>
    <div class="muted" style="margin:6px 0">Kéo thanh để chọn khung hình rõ, đứng yên, thấy đủ bức tường. Tự lấy sẽ chọn khung nét nhất trong mỗi đoạn.</div>
    <button class="btn pri" style="width:100%" onclick="TK.vluu()">➕ Đưa ảnh đã chọn vào công trình</button>`);
  const v = $('tkV'); v.addEventListener('loadedmetadata', () => { VD.dur = v.duration || 0; }); }
const vtg = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
function vden(t) { const v = $('tkV'); return new Promise(r => { if (!v) return r(); const ok = () => { v.removeEventListener('seeked', ok); r(); }; v.addEventListener('seeked', ok); v.currentTime = Math.min(Math.max(0, t), Math.max(0, (v.duration || 0) - .05)); setTimeout(ok, 1500); }); }
function vchup() { const v = $('tkV'), max = 2560, k = Math.min(1, max / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); return c; }
function vnet(c) { const s = document.createElement('canvas'), w = 160, h = Math.round(160 * c.height / c.width); s.width = w; s.height = h; const x = s.getContext('2d'); x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let t = 0;
  for (let y = 1; y < h - 1; y++) for (let i = 1; i < w - 1; i++) { const p = (y * w + i) * 4, g = d[p] + d[p + 1] + d[p + 2], gr = d[p + 4] + d[p + 5] + d[p + 6], gd = d[p + w * 4] + d[p + w * 4 + 1] + d[p + w * 4 + 2]; t += Math.abs(g - gr) + Math.abs(g - gd); } return t / (w * h); }
function vveList() { const el = $('tkVl'); if (!el) return; el.innerHTML = VD.list.map((f, i) => `<div style="position:relative;flex:0 0 auto"><img src="${f.th}" style="height:64px;border-radius:6px;display:block"><span style="position:absolute;left:3px;bottom:3px;background:#000a;color:#fff;font-size:11px;padding:0 4px;border-radius:4px">${vtg(f.t)}</span><button onclick="TK.vxoa(${i})" style="position:absolute;right:2px;top:2px;background:#c0392b;color:#fff;border:0;border-radius:50%;width:20px;height:20px;font-size:12px">✕</button></div>`).join(''); $('tkVn').textContent = VD.list.length + ' ảnh'; }
function vthem(c, t) { if (VD.list.length >= 40) { toast('Tối đa 40 ảnh mỗi lần'); return false; } if (VD.list.some(f => Math.abs(f.t - t) < .4)) return true; const th = document.createElement('canvas'), k = 160 / c.width; th.width = 160; th.height = Math.round(c.height * k); th.getContext('2d').drawImage(c, 0, 0, th.width, th.height); VD.list.push({ c, t, th: th.toDataURL('image/jpeg', .7) }); VD.list.sort((a, b) => a.t - b.t); vveList(); return true; }
// ---------------------------------------------------------------- 3D
const V3 = {};
async function init3D() {
  if (V3.ok) return true;
  try { await can('three'); await can('orbit'); } catch (e) { toast('Cần mạng để tải bộ 3D lần đầu'); return false; }
  V3.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }); V3.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); $('tk3Box').appendChild(V3.r.domElement);
  V3.scene = new THREE.Scene(); V3.cam = new THREE.PerspectiveCamera(35, 1, 10, 1e5);
  V3.scene.add(new THREE.HemisphereLight(0xffffff, 0x88908d, .9)); const dl = new THREE.DirectionalLight(0xffffff, .7); dl.position.set(1, 1.4, 2); V3.scene.add(dl);
  V3.ctl = new THREE.OrbitControls(V3.cam, V3.r.domElement); V3.ctl.addEventListener('change', ve3); V3.ok = true; return true;
}

// hình dạng thanh theo góc cắt: phía ngoài (s), phần vát mỗi đầu (c1 đầu trên/trái, c2 đầu dưới/phải)
function vatThanh(b, c) { const dung = b.h >= b.w, t = dung ? b.w : b.h, e = String(b.edge || '').split(' ')[0];
  let s = dung ? (e === 'trái' ? -1 : e === 'phải' ? 1 : 0) : (e === 'trên' ? 1 : e === 'dưới' ? -1 : 0);
  if (!s) { const Lf = b.leaf ? c.leaves.find(x => x.no === b.leaf) : null, cx = Lf ? Lf.x + Lf.w / 2 : c.W / 2, cy = Lf ? Lf.y + Lf.h / 2 : c.H / 2; s = dung ? (b.x + b.w / 2 < cx ? -1 : 1) : (b.y + b.h / 2 < cy ? 1 : -1); }
  return { dung, t, s, c1: +b.a1 === 45 ? t : 0, c2: +b.a2 === 45 ? t : 0 }; }
// đa giác thanh trên mặt đứng (y hướng xuống)
function daGiacThanh(b, c) { const v = vatThanh(b, c), x0 = b.x, x1 = b.x + b.w, y0 = b.y, y1 = b.y + b.h;
  if (v.dung) { const xo = v.s < 0 ? x0 : x1, xi = v.s < 0 ? x1 : x0; return [[xo, y0], [xo, y1], [xi, y1 - v.c2], [xi, y0 + v.c1]]; }
  const yo = v.s > 0 ? y0 : y1, yi = v.s > 0 ? y1 : y0; return [[x0, yo], [x1, yo], [x1 - v.c2, yi], [x0 + v.c1, yi]]; }
// thanh có đầu cắt 45° (ghép góc) hoặc 90° (cắt vuông): lăng trụ hình thang, cạnh ngoài dài nhất
function thanhVat(b, color, kind, off, W, H, c, so) {
  const { dung, t, s, c1, c2 } = vatThanh(b, c), L = dung ? b.h : b.w, h2 = t / 2, l2 = L / 2;
  const P = dung ? [[s * h2, l2], [s * h2, -l2], [-s * h2, -l2 + c2], [-s * h2, l2 - c1]] : [[-l2, s * h2], [l2, s * h2], [l2 - c2, -s * h2], [-l2 + c1, -s * h2]];
  const sh = new THREE.Shape(); P.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(1, b.d), bevelEnabled: false }); geo.translate(0, 0, -Math.max(1, b.d) / 2);
  const m = new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: .25 }), mesh = new THREE.Mesh(geo, m);
  mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: .5 })));
  const base = new THREE.Vector3(b.x + b.w / 2 - W / 2, H / 2 - (b.y + b.h / 2), b.z); mesh.position.copy(base);
  V3.items.push({ mesh, base, off, kind, mat: m, col: color, nhan: { so, ten: `${b.name} ${fmt(b.len, 1)} · ${b.a1}°/${b.a2}°` } }); V3.grp.add(mesh);
}
// nhãn số chi tiết khi tách rời: đổi toạ độ 3D sang màn hình
function diemNhan(w, h) { const out = []; if (!V3.items) return out; for (const it of V3.items) { if (!it.nhan) continue; const p = it.mesh.position.clone().project(V3.cam); if (p.z > 1) continue; out.push({ x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h, ...it.nhan }); } return out; }
// bảng chi tiết khớp số trên hình tách rời và số tem
function bangTachRoi(c) { const so = soTem(c), rows = c.parts.map((q, i) => [so[i], q]).sort((a, b) => a[0] - b[0]); let nk = 0;
  const gl = c.fills.filter(f => f.k === 'glass').map(f => `<tr><td><b>K${++nk}</b></td><td>Kính ${esc(c.p.glassType || '')} ${fmt(+c.p.glassThk, 1)} mm</td><td>${f.leaf ? 'Cánh ' + f.leaf : 'Khung'}</td><td></td><td></td><td><b>${fmt(f.gw, 1)} × ${fmt(f.gh, 1)}</b></td><td></td></tr>`).join('');
  return `<table style="margin-top:8px;font-size:11px"><tr><th>Số</th><th>Chi tiết</th><th>Thuộc</th><th>Vị trí</th><th>Quy cách</th><th>Dài</th><th>Góc cắt</th></tr>${rows.map(([n, q]) => `<tr><td><b>${n}</b></td><td>${esc(q.name)}${q.zone ? ' · ' + esc(q.zone) : ''}</td><td>${q.leaf ? 'Cánh ' + q.leaf : 'Khung'}</td><td>${esc(q.edge || '')}</td><td>${esc(q.prof)}</td><td><b>${fmt(q.len, 1)}</b></td><td>${q.a1}° / ${q.a2}°</td></tr>`).join('')}${gl}</table><p>Số trên hình trùng số tem dán thanh. Đầu 45° ghép góc, đo theo cạnh ngoài dài nhất; đầu 90° cắt vuông.</p>`; }
function veNhan3() { const el = $('tk3Lab'); if (!el) return; if (!V3.nhan || (V3.t || 0) < .5 || V3.c?.mep || V3.c?.furn) { el.innerHTML = ''; return; } const b = $('tk3Box');
  el.innerHTML = diemNhan(b.clientWidth, b.clientHeight).map(n => `<span style="left:${n.x}px;top:${n.y}px" class="${String(n.so)[0] === 'K' ? 'k' : ''}">${n.so}</span>`).join(''); }
function ve3() { if (V3.ok) { V3.r.render(V3.scene, V3.cam); veNhan3(); } }
function co3(w, h) { V3.r.setSize(w, h, false); V3.cam.aspect = w / h; V3.cam.updateProjectionMatrix(); }
const matCol = c => { const s = (c.p.color || '').toLowerCase(); return s.includes('trắng') ? '#e9ecea' : s.includes('ghi') || s.includes('bạc') ? '#8f9693' : s.includes('nâu') || s.includes('gỗ') || c.p.material === 'Gỗ' ? '#7a5233' : '#2b2f2e'; };
function dung3D(d) {
  if (V3.grp) { V3.scene.remove(V3.grp); V3.grp.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
  const c = calc(d); V3.c = c; V3.grp = new THREE.Group(); V3.items = []; if (!c.ok) return;
  const W = c.W, H = c.H, M = Math.max(W, H);
  const mk = (x, y, z, w, h, dep, color, kind, off, opa, edge) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: kind === 'glass' ? 0 : .2, transparent: !!opa, opacity: opa || 1 }); const geo = new THREE.BoxGeometry(Math.max(1, w), Math.max(1, h), Math.max(1, dep)), mesh = new THREE.Mesh(geo, m);
    if (edge) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0x3a3a3a, transparent: true, opacity: .55 })));
    const base = new THREE.Vector3(x + w / 2 - W / 2, y + h / 2 - H / 2, z + dep / 2); mesh.position.copy(base); V3.items.push({ mesh, base, off: off || new THREE.Vector3(), kind, mat: m, col: color }); V3.grp.add(mesh); };
  if (c.mep) { dung3DMep(c, mk); V3.scene.add(V3.grp); ap3(); return; }
  if (c.furn) { const col = FIN[c.p.fin] || FIN['Gỗ sồi']; mk(0, 0, -30, W, H, 10, 0xd8d4cc, 'wall', null, .35);
    for (const b of c.boxes) { mk(b.x, b.y, b.z, b.w, b.h, b.d, boxCol(b, col), b.role, null, 0, 1);
      for (const f of b.fronts) { const o = new THREE.Vector3(0, 0, M * .15); if (f.type === 'open') { mk(f.x + 18, f.y + 18, b.z + b.d - 1, f.w - 36, f.h - 36, 2, 0x2a221c, 'open'); continue; } if (f.type === 'cnc') continue;
        mk(f.x + 2, f.y + 2, b.z + b.d, f.w - 4, f.h - 4, 18, col, 'front', o, 0, 1);
        if (f.type === 'door' && f.hinge) mk(f.hinge === 'L' ? f.x + f.w - 50 : f.x + 30, f.y + f.h * .45, b.z + b.d + 18, 16, Math.min(200, f.h * .12), 25, 0x2a2a2a, 'front', o);
        if (f.type === 'drawer') mk(f.x + f.w * .35, f.y + f.h - Math.min(55, f.h * .3), b.z + b.d + 18, f.w * .3, 14, 25, 0x2a2a2a, 'front', o); } } }
  else { const mc = matCol(c), lc = {}; c.leaves.forEach(L => lc[L.no] = L);
    const so = soTem(c); let nk = 0;
    const add = (x, y, w, h, dep, z, kind, leaf, glassK, bar) => { const L = leaf ? lc[leaf] : null, ys = H - y - h, isG = kind === 'glass' || kind === 'pano'; let off = new THREE.Vector3(); const bx = x + w / 2 - W / 2, by = H / 2 - (y + h / 2);
      if (kind === 'frame') { const v = new THREE.Vector3(bx, by, 0); if (v.length() > 1) v.normalize(); off.copy(v.multiplyScalar(M * .08)); }
      else { const cx = L ? L.x + L.w / 2 - W / 2 : 0, cy = L ? H / 2 - (L.y + L.h / 2) : 0, v = new THREE.Vector3(bx - cx, by - cy, 0); if (v.length() > 1) v.normalize(); const zl = { leaf: 1, div: 1.7, nan: 1.7, bead: 2.4, glass: 3.4, pano: 3.4 }[kind] || 1, s = L ? (kind === 'leaf' ? L.w * .18 : L.w * .09) : 60; off.set(v.x * s, v.y * s, M * .32 * zl + (L?.track || 0) * 150); }
      if (bar) { thanhVat(bar, mc, kind, off, W, H, c, so[bar.pi]); return; }
      mk(x, ys, z - dep / 2, w, h, dep, isG ? (kind === 'glass' ? 0x9fd3ef : 0x9aa5a1) : mc, kind, off, kind === 'glass' ? .45 : 0, !isG);
      if (glassK) V3.items[V3.items.length - 1].nhan = { so: glassK.so, ten: glassK.ten }; };
    for (const b of c.bars) add(b.x, b.y, b.w, b.h, b.d, b.z, b.kind, b.leaf, null, b);
    for (const f of c.fills) if (f.k !== 'open') add(f.x + 4, f.y + 4, f.w - 8, f.h - 8, f.k === 'glass' ? +c.p.glassThk : +c.p.panoThk * 4, f.z, f.k, f.leaf, f.k === 'glass' ? { so: 'K' + (++nk), ten: `Kính ${fmt(f.gw, 1)} × ${fmt(f.gh, 1)}` } : null); }
  V3.scene.add(V3.grp); ap3();
  const g = {}; if (!c.furn) { c.bars.forEach(b => g[b.kind] = (g[b.kind] || 0) + 1); c.fills.forEach(f => { if (f.k !== 'open') g[f.k] = (g[f.k] || 0) + 1; }); }
  $('tk3Leg').innerHTML = c.furn ? c.dims.map(x => `<span><i style="background:${FIN[c.p.fin]}"></i>${esc(x.label)} ${fmt(x.w)} × ${fmt(x.h)} × ${fmt(x.d)}</span>`).join('') : Object.entries(g).map(([k, v]) => `<span>${GTEN[k] || k}: ${v}</span>`).join('') + '<span>· Tách rời: số trên thanh = số tem, K = tấm kính</span>';
}

// 3D điện nước, ống gió: ống đúng đường kính, cút uốn cong có đầu nong, tê, côn thu, van, cút ren, măng sông, bích ống gió, miệng gió
function dung3DMep(c, mk) {
  const W = c.W, H = c.H; mk(0, 0, -80, W, H, 80, 0xf1ede6, 'wall', null, .6); mk(-150, -40, -80, W + 300, 40, 700, 0xcfc8bc, 'wall', null, .7);
  const UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), v = (x, y, z) => new THREE.Vector3(x - W / 2, y - H / 2, z);
  const MC = {}, M = (col, met = .05, rou = .42) => MC[col + '|' + met] || (MC[col + '|' + met] = new THREE.MeshStandardMaterial({ color: col, roughness: rou, metalness: met, side: THREE.DoubleSide }));
  const add = g => { V3.grp.add(g); return g; };
  const cyl = (A, B, R, m, seg = 28) => { const L = A.distanceTo(B); if (L < .5) return; const g = new THREE.Mesh(new THREE.CylinderGeometry(R, R, L, seg), m); g.position.copy(A).add(B).multiplyScalar(.5); g.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize()); add(g); };
  const cone = (A, B, Ra, Rb, m) => { const L = A.distanceTo(B); if (L < .5) return; const g = new THREE.Mesh(new THREE.CylinderGeometry(Rb, Ra, L, 28), m); g.position.copy(A).add(B).multiplyScalar(.5); g.quaternion.setFromUnitVectors(UP, B.clone().sub(A).normalize()); add(g); };
  const ball = (P, R, m) => { const g = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 16), m); g.position.copy(P); add(g); };
  const hop = (P, sx, sy, sz, m, rz = 0) => { const g = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); g.position.copy(P); g.rotation.z = rz; add(g); return g; };
  const hopDoan = (A, B, w, h, m) => { const L = A.distanceTo(B); if (L < .5) return; const d = B.clone().sub(A).normalize(); hop(A.clone().add(B).multiplyScalar(.5), w, L, h, m, Math.atan2(d.y, d.x) - Math.PI / 2); };
  // quét tiết diện chữ nhật (có thể đổi cỡ dọc đường) theo một dãy điểm trong mặt phẳng tường
  const quetCN = (P, ws, hs, m) => { const pos = [], idx = []; const n = P.length; const T = P.map((p, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
    for (let k = 0; k < 4; k++) { const base = pos.length / 3; for (let i = 0; i < n; i++) { const N = new THREE.Vector3(-T[i].y, T[i].x, 0), w = ws[i] / 2, h = hs[i] / 2, C = [[-w, -h], [w, -h], [w, h], [-w, h]]; [C[k], C[(k + 1) % 4]].forEach(([a, b]) => { const q = P[i].clone().addScaledVector(N, a).addScaledVector(Z, b); pos.push(q.x, q.y, q.z); }); }
      for (let i = 0; i < n - 1; i++) { const a = base + i * 2, b = a + 1, c2 = a + 3, d = a + 2; idx.push(a, b, c2, a, c2, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(new THREE.Mesh(g, m)); };
  // thông số từng loại
  const TT = r => { const k = MEPR[r.t].k;
    if (k === 'gv') { const s = kt(r.d); return { k, rect: 1, w: s.w, h: s.h, half: s.h / 2, bend: s.w * .9 + 50, m: M(0xbfc8cd, .35, .35), mf: M(0x8f9aa1, .4, .4) }; }
    if (k === 'gt') return { k, R: r.d / 2, half: r.d / 2, bend: r.d * 1.5, m: M(0xc3ccd1, .35, .35), mf: M(0x8f9aa1, .4, .4) };
    if (k === 'ppr') return { k, R: r.d / 2, half: r.d * .62, bend: r.d * .85, hub: 1.22, m: M(0x3f9a4f), mf: M(0x4aad5b), stripe: M(r.t === 'pn' ? 0xd62828 : 0x1f5fd6) };
    if (k === 'pvc') return { k, R: r.d / 2, half: r.d * .62, bend: r.d * .9, hub: 1.2, m: M(0x8c959c), mf: M(0x9aa3a9) };
    const R = ongLuon(r) / 2; return { k, R, half: R, bend: R * 6, m: M(0xeeeeea), mf: M(0xf6f6f2), luon: 1 }; };
  const zG = {}; c.routes.forEach(r => { const g = NHOM(r.t), t = TT(r); zG[g] = Math.max(zG[g] || 0, t.half); });
  const GAP = { gio: 90, thoat: 45, pl: 30, pn: 30, dien: 6, lan: 6 }; for (const g in zG) zG[g] += GAP[g] || 10;
  const jAt = (x, y, g) => (c.joints || []).find(j => NHOM(j.t) === g && Math.abs(j.x - x) < 2 && Math.abs(j.y - y) < 2);
  const vanh = (P, d, t, sz) => { if (t.rect) hopDoan(P.clone().addScaledVector(d, -14), P.clone().addScaledVector(d, 14), (sz?.w || t.w) + 50, (sz?.h || t.h) + 50, t.mf); else cyl(P.clone().addScaledVector(d, -12), P.clone().addScaledVector(d, 12), t.R + 22, t.mf); };
  const ongNoi = (P, d, t) => { const L = t.R * 2.4 + 24; cyl(P.clone().addScaledVector(d, -L / 2), P.clone().addScaledVector(d, L / 2), t.R * (t.hub || 1.25), t.mf); };
  // ống thẳng, cút cong
  c.routes.forEach(r => { const t = TT(r), z = zG[NHOM(r.t)], P = r.pts.map(p => v(p[0], p[1], z)), n = P.length, cut = new Array(n).fill(0), u = [];
    for (let j = 1; j < n; j++) u[j] = P[j].clone().sub(P[j - 1]).normalize();
    for (let j = 1; j < n - 1; j++) { const dev = u[j].angleTo(u[j + 1]); if (dev > .05) cut[j] = Math.min(t.bend * Math.tan(dev / 2), .45 * P[j].distanceTo(P[j - 1]), .45 * P[j].distanceTo(P[j + 1])); }
    [0, n - 1].forEach(j => { const jj = jAt(r.pts[j][0], r.pts[j][1], NHOM(r.t)); if (jj && jj.fit === 'ren' && t.R) cut[j] = t.R * 1.8; });
    for (let j = 1; j < n; j++) { const A = P[j - 1].clone().addScaledVector(u[j], cut[j - 1]), B = P[j].clone().addScaledVector(u[j], -cut[j]), L0 = P[j - 1].distanceTo(P[j]);
      if (t.rect) hopDoan(A, B, t.w, t.h, t.m); else cyl(A, B, t.R, t.m);
      if (t.stripe && A.distanceTo(B) > 1) { const o = Z.clone().multiplyScalar(t.R * .97); hopDoan(A.clone().add(o), B.clone().add(o), t.R * .32, 1.2, t.stripe); }
      // mối nối theo chiều dài cây: măng sông (ống), bích (ống gió)
      for (let s = CAY[r.t]; s < L0 - 60; s += CAY[r.t]) { if (s < cut[j - 1] || s > L0 - cut[j]) continue; const Q = P[j - 1].clone().addScaledVector(u[j], s); if (t.rect || t.k === 'gt') vanh(Q, u[j], t); else if (!t.luon) ongNoi(Q, u[j], t); } }
    for (let j = 1; j < n - 1; j++) { if (!cut[j]) continue; const A = P[j].clone().addScaledVector(u[j], -cut[j]), B = P[j].clone().addScaledVector(u[j + 1], cut[j]), cv = new THREE.QuadraticBezierCurve3(A, P[j], B), pts = cv.getPoints(24);
      if (t.rect) { quetCN(pts, pts.map(() => t.w), pts.map(() => t.h), t.m); vanh(A, u[j], t); vanh(B, u[j + 1], t); }
      else { add(new THREE.Mesh(new THREE.TubeGeometry(cv, 24, t.R * (t.hub ? 1.12 : 1), 28, false), t.hub ? t.mf : t.m));
        if (t.hub) { const hl = t.R * 1.5 + 10; cyl(A.clone().addScaledVector(u[j], -hl), A, t.R * t.hub, t.mf); cyl(B, B.clone().addScaledVector(u[j + 1], hl), t.R * t.hub, t.mf); }
        if (t.k === 'gt') { vanh(A, u[j], t); vanh(B, u[j + 1], t); } } } });
  // các nhánh tại một điểm nối: hướng, tuyến
  const nhanh = j => { const g = NHOM(j.t), C = [j.x, j.y], out = [];
    c.routes.forEach(r => { if (NHOM(r.t) !== g) return; const p = r.pts; for (let i = 0; i < p.length; i++) { if (Math.abs(p[i][0] - C[0]) < 2 && Math.abs(p[i][1] - C[1]) < 2) { if (i > 0) out.push({ r, d: new THREE.Vector3(p[i - 1][0] - C[0], p[i - 1][1] - C[1], 0).normalize() }); if (i < p.length - 1) out.push({ r, d: new THREE.Vector3(p[i + 1][0] - C[0], p[i + 1][1] - C[1], 0).normalize() }); } }
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) continue; const k = ((C[0] - a[0]) * dx + (C[1] - a[1]) * dy) / L2; if (k <= .001 || k >= .999) continue; if (Math.hypot(a[0] + k * dx - C[0], a[1] + k * dy - C[1]) > 2) continue; const d = new THREE.Vector3(dx, dy, 0).normalize(); out.push({ r, d }, { r, d: d.clone().negate() }); } });
    return out.map(o => ({ ...o, t: TT(o.r) })); };
  (c.joints || []).forEach(j => { if (j.fit === 'none') return; const A = nhanh(j); if (!A.length) return; const z = zG[NHOM(j.t)], C = v(j.x, j.y, z), big = A.reduce((a, b) => (b.t.rect ? b.t.w * b.t.h : b.t.R * b.t.R * 3.14) > (a.t.rect ? a.t.w * a.t.h : a.t.R * a.t.R * 3.14) ? b : a), tb = big.t;
    if (j.fit === 'te' || j.fit === 'thap' || j.fit === 'y') {
      if (tb.luon) { const R = Math.max(32, tb.R * 3); cyl(C.clone().addScaledVector(Z, -tb.R), C.clone().addScaledVector(Z, tb.R * 1.6), R, M(0xf4f4f0)); cyl(C.clone().addScaledVector(Z, tb.R * 1.6), C.clone().addScaledVector(Z, tb.R * 1.6 + 4), R + 3, M(0xe2e2dc)); return; }
      if (tb.rect) { hop(C, tb.w + 4, tb.w + 4, tb.h + 4, tb.m); A.forEach(a => { const E = C.clone().addScaledVector(a.d, tb.w / 2 + 120); if (a.t.rect) { hopDoan(C, E, a.t.w + 2, a.t.h + 2, a.t.m); vanh(E, a.d, a.t); } else { cyl(C, E, a.t.R + 1, a.t.m); vanh(E, a.d, a.t); } }); return; }
      if (tb.k === 'gt') { ball(C, tb.R, tb.m); A.forEach(a => { const E = C.clone().addScaledVector(a.d, tb.R + 120); cyl(C, E, a.t.R + 1, a.t.m); vanh(E, a.d, a.t); }); return; }
      ball(C, tb.R * 1.2, tb.mf); A.forEach(a => { const L = tb.R * 1.25 + a.t.R * 1.6 + 8; cyl(C, C.clone().addScaledVector(a.d, L), a.t.R * 1.16, a.t.mf); cyl(C.clone().addScaledVector(a.d, L - a.t.R * .9), C.clone().addScaledVector(a.d, L), a.t.R * 1.26, a.t.mf); }); return; }
    if (j.fit === 'giam' && A.length >= 2) { const s = A.slice().sort((a, b) => (b.t.rect ? b.t.w * b.t.h : b.t.R ** 2 * 3.14) - (a.t.rect ? a.t.w * a.t.h : a.t.R ** 2 * 3.14)), a1 = s[0], a2 = s[s.length - 1];
      if (a1.t.rect || a1.t.k === 'gt') { const L = 300, P1 = C.clone().addScaledVector(a1.d, L / 2), P2 = C.clone().addScaledVector(a2.d, L / 2), wh = t => t.rect ? [t.w, t.h] : [t.R * 2, t.R * 2];
        if (!a1.t.rect && !a2.t.rect) cone(P1, P2, a1.t.R, a2.t.R, a1.t.m); else { const pts = [P1, C, P2], [w1, h1] = wh(a1.t), [w2, h2] = wh(a2.t); quetCN(pts, [w1, (w1 + w2) / 2, w2], [h1, (h1 + h2) / 2, h2], a1.t.m); } vanh(P1, a1.d, a1.t); vanh(P2, a2.d, a2.t); return; }
      const L = a1.t.R * 2.5 + 20; cone(C.clone().addScaledVector(a1.d, L / 2), C.clone().addScaledVector(a2.d, L / 2), a1.t.R * 1.2, a2.t.R * 1.2, a1.t.mf); return; }
    if (j.fit === 'van') { const d = A[0].d;
      if (tb.rect || tb.k === 'gt') { const w = tb.rect ? tb.w : tb.R * 2, h = tb.rect ? tb.h : tb.R * 2; hopDoan(C.clone().addScaledVector(d, -80), C.clone().addScaledVector(d, 80), w + 30, h + 30, M(0x8a949a, .4)); const N = new THREE.Vector3(-d.y, d.x, 0), S = C.clone().addScaledVector(N, w / 2 + 30); hop(S, 40, 40, 30, M(0x333333)); const lv = hop(S.clone().addScaledVector(N, 50), 120, 18, 14, M(0xd62828)); lv.rotation.z = Math.atan2(N.y, N.x); return; }
      const R = tb.R; cyl(C.clone().addScaledVector(d, -R * 2.6), C.clone().addScaledVector(d, R * 2.6), R * 1.38, tb.mf); ball(C, R * 1.75, tb.mf); cyl(C, C.clone().addScaledVector(Z, R * 3), R * .45, M(0xb08d3a, .7, .3));
      const hd = hop(C.clone().addScaledVector(Z, R * 3.2), R * 5, R * 1, R * .7, M(0xd62828)); hd.rotation.z = Math.atan2(d.y, d.x); return; }
    if (j.fit === 'ren' && tb.R && !tb.luon) { const a = A[0].d, R = tb.R, t = R * 1.8, S = C.clone().addScaledVector(a, t), E = C.clone().addScaledVector(Z, t), cv = new THREE.QuadraticBezierCurve3(S, C, E);
      add(new THREE.Mesh(new THREE.TubeGeometry(cv, 16, R * 1.15, 24, false), tb.mf)); cyl(S, S.clone().addScaledVector(a, R * 1.5 + 8), R * 1.24, tb.mf);
      cyl(E.clone().addScaledVector(Z, -R * .3), E.clone().addScaledVector(Z, R * .7), R * 1.2, M(0xc9a54a, .75, .3), 6); cyl(E, E.clone().addScaledVector(Z, R * .75), R * .62, M(0x2a2a2a)); return; }
    if (j.fit === 'bit') { const d = A[0].d.clone().negate(); if (tb.rect) { hopDoan(C, C.clone().addScaledVector(d, 3), tb.w + 4, tb.h + 4, tb.mf); return; } cyl(C, C.clone().addScaledVector(d, (tb.R || 10) * .9), (tb.R || 10) * 1.22, tb.mf); ball(C.clone().addScaledVector(d, (tb.R || 10) * .9), (tb.R || 10) * 1.22, tb.mf); return; }
    if (j.fit === 'mang') { if (tb.rect || tb.k === 'gt') vanh(C, A[0].d, tb); else ongNoi(C, A[0].d, tb); } });
  // thiết bị
  const trang = M(0xf7f7f4, 0, .5), toi = M(0x3a3a3a, 0, .6);
  c.items.forEach(i => { const P = v(i.x, i.y, 0);
    if (MEPI[i.t].gio) { const s = kt(i.s), g = c.routes.find(r => NHOM(r.t) === 'gio' && r.pts.some(p => Math.hypot(p[0] - i.x, p[1] - i.y) < 3)), zg = zG.gio || 120, zf = g ? zg + TT(g).half + 15 : 20, Q = P.clone().setZ(zf), al = M(0xdfe3e6, .5, .3);
      if (g) hop(P.clone().setZ((zf - 10) / 2 + 5), s.w + 40, s.h + 40, zf - 10, M(0xbfc8cd, .35, .35));
      hop(Q.clone().add(new THREE.Vector3(0, s.h / 2 - 15, 0)), s.w, 30, 30, al); hop(Q.clone().add(new THREE.Vector3(0, -s.h / 2 + 15, 0)), s.w, 30, 30, al);
      hop(Q.clone().add(new THREE.Vector3(s.w / 2 - 15, 0, 0)), 30, s.h, 30, al); hop(Q.clone().add(new THREE.Vector3(-s.w / 2 + 15, 0, 0)), 30, s.h, 30, al);
      const nl = Math.max(3, Math.floor((s.h - 60) / 25)); for (let k = 0; k < nl; k++) { const b = hop(Q.clone().add(new THREE.Vector3(0, -s.h / 2 + 30 + (k + .5) * (s.h - 60) / nl, 0)), s.w - 60, 5, 26, al); b.rotation.x = i.t === 'mgh' ? -.6 : .45; }
      if (i.t === 'mgc') for (let k = 1; k < Math.floor((s.w - 60) / 60); k++) hop(Q.clone().add(new THREE.Vector3(-s.w / 2 + 30 + k * 60, 0, -14)), 4, s.h - 60, 20, M(0x9aa3a8, .4));
      hop(Q.clone().setZ(zf - 16), s.w - 60, s.h - 60, 2, toi); return; }
    if (i.t === 'den') { const g = new THREE.Mesh(new THREE.CylinderGeometry(110, 110, 35, 32), new THREE.MeshStandardMaterial({ color: 0xfff6d6, emissive: 0xffe9a8, emissiveIntensity: .6, roughness: .3 })); g.position.copy(P.clone().setZ(18)); g.rotation.x = Math.PI / 2; add(g); return; }
    if (i.t === 'nl' || i.t === 'nn') { cyl(P, P.clone().setZ(40), 30, M(0xdfe3e6, .8, .2)); cyl(P.clone().setZ(40), P.clone().setZ(48), 32, M(i.t === 'nn' ? 0xd62828 : 0x1f5fd6)); return; }
    if (i.t === 'th') { cyl(P.clone().setZ(0), P.clone().setZ(25), 60, M(0xc9ced2, .8, .25)); for (let k = -2; k <= 2; k++) hop(P.clone().add(new THREE.Vector3(k * 20, 0, 26)), 8, 90, 2, toi); return; }
    hop(P.clone().setZ(6), 120, 75, 12, trang);
    if (i.t === 'oc') [-28, 28].forEach(dx => { const g = new THREE.Mesh(new THREE.CylinderGeometry(17, 17, 3, 24), M(0xe6e6e2, 0, .5)); g.position.copy(P.clone().add(new THREE.Vector3(dx, 0, 13))); g.rotation.x = Math.PI / 2; add(g); [-6, 6].forEach(o => hop(P.clone().add(new THREE.Vector3(dx + o, 0, 15)), 3, 8, 1, toi)); });
    else if (i.t === 'ct') { const g = hop(P.clone().setZ(15), 46, 54, 6, M(0xededE8, 0, .4)); g.rotation.x = .12; }
    else if (i.t === 'mang') hop(P.clone().setZ(13), 16, 14, 2, toi);
    else if (i.t === 'dh') { hop(P.clone().setZ(13), 40, 34, 2, M(0xe6e6e2)); hop(P.clone().setZ(14), 6, 14, 1, toi); } });
  const g = {}; c.routes.forEach(r => { g[r.ten] = g[r.ten] || { col: MEPR[r.t].col, L: 0 }; g[r.ten].L += r.len; });
  $('tk3Leg').innerHTML = Object.entries(g).map(([n, x]) => `<span><i style="background:${x.col}"></i>${esc(n)}: ${fmt(x.L / 1000, 2)} m</span>`).join('') + ((c.joints || []).filter(j => j.fit !== 'none').length ? `<span>Phụ kiện nối: ${(c.joints || []).filter(j => j.fit !== 'none').length}</span>` : '');
}
function ap3() { const t = V3.t || 0; for (const it of V3.items || []) { it.mesh.position.copy(it.base).addScaledVector(it.off, t); if (!V3.c.furn && !V3.c.mep && it.kind !== 'glass' && it.kind !== 'pano') it.mat.color.set(it.col); } ve3(); }
// ống, thiết bị điện nước: canh khung theo phần đã vẽ, không theo cả bức tường
function hopMep() { const b = new THREE.Box3(), tuong = new Set((V3.items || []).filter(i => i.kind === 'wall').map(i => i.mesh)); V3.grp.children.forEach(o => { if (!tuong.has(o)) b.expandByObject(o); }); if (b.isEmpty()) b.setFromObject(V3.grp); const s = b.getSize(new THREE.Vector3()), m = Math.max(s.x, s.y) * .15 + 150; b.expandByVector(new THREE.Vector3(m, m, 0)); return b; }
function goc3() { if (!V3.grp || !V3.c?.ok) return; const M = Math.max(V3.c.W, V3.c.H), bx = V3.c.mep ? hopMep() : new THREE.Box3().setFromObject(V3.grp), ctr = bx.getCenter(new THREE.Vector3()), r = bx.getBoundingSphere(new THREE.Sphere()).radius, dir = (V3.t > .5 ? new THREE.Vector3(.85, .3, 1) : new THREE.Vector3(.45, .2, 1)).normalize(), fov = V3.cam.fov * Math.PI / 180, asp = Math.max(.5, Math.min(1, V3.cam.aspect));
  V3.cam.position.copy(ctr).addScaledVector(dir, r / Math.sin(fov / 2) / asp * .92); V3.ctl.target.copy(ctr); V3.cam.near = M / 100; V3.cam.far = M * 30; V3.cam.updateProjectionMatrix(); V3.ctl.update(); ve3(); }
async function chup3D(d, x, nhan) { if (!(await init3D())) return null; dung3D(d); V3.t = x; ap3(); co3(1400 / V3.r.getPixelRatio(), 1000 / V3.r.getPixelRatio()); goc3();
  if (!nhan) return V3.r.domElement.toDataURL('image/png');
  const src = V3.r.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0);
  const k = cv.width / 1400; g.font = `700 ${Math.round(17 * k)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
  diemNhan(cv.width, cv.height).forEach(n => { const r = (String(n.so).length > 2 ? 17 : 14) * k; g.beginPath(); g.arc(n.x, n.y, r, 0, 7); g.fillStyle = String(n.so)[0] === 'K' ? '#e0f2fb' : '#ffd84d'; g.fill(); g.lineWidth = 2 * k; g.strokeStyle = '#222'; g.stroke(); g.fillStyle = '#111'; g.fillText(n.so, n.x, n.y + k); });
  return cv.toDataURL('image/jpeg', .92); }
async function mo3D() {
  if (!(await init3D())) return; boPC(); ['tk3A', 'tk3N', 'tk3V'].forEach(i => $(i).style.display = i === 'tk3V' ? 'none' : ''); $('tk3').classList.add('on'); $('tk3X').style.display = kindOf(D) === 'dn' ? 'none' : ''; const b = $('tk3Box'); co3(b.clientWidth, b.clientHeight); dung3D(D); V3.t = 0; V3.dich = 0; if (V3.nhan == null) V3.nhan = true; nut3(); ap3(); goc3();
}
// ---------------------------------------------------------------- phối cảnh phòng + quay video
function boPC() { if (!V3.pc) return; V3.scene.remove(V3.pc); V3.pc.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose?.(); } }); V3.pc = null; V3.scene.children.forEach(o => { if (o.isLight) o.visible = true; }); V3.ctl.enabled = true; }
function vanSan() { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'); for (let i = 0; i < 8; i++) { const l = 150 + (i * 37 % 40); x.fillStyle = `rgb(${l + 40},${l},${l - 50})`; x.fillRect(0, i * 64, 512, 64); x.fillStyle = 'rgba(60,35,15,.25)'; x.fillRect(0, i * 64, 512, 2); x.fillRect((i * 173) % 512, i * 64, 2, 64);
    for (let k = 0; k < 40; k++) { x.strokeStyle = `rgba(80,50,20,${.05 + (k % 5) * .02})`; x.beginPath(); const y = i * 64 + 4 + (k * 13 % 58); x.moveTo(0, y); x.bezierCurveTo(170, y + (k % 7) - 3, 340, y - (k % 5) + 2, 512, y); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
function chuTuong(txt) { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(30,40,38,.82)'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#fff'; x.font = '600 52px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt.slice(0, 40), 512, 66); return new THREE.CanvasTexture(c); }
// dựng một phòng cho các thiết kế cùng một trang khảo sát, gốc phòng tại ox
function dungPhong(L, ox, ten) {
  const room = new THREE.Group(); let RW = 0, RH = 0; const leg = [], den = [];
  for (const d of L) { let c; try { c = calc(d); } catch (e) { continue; } if (!c.ok) continue; dung3D(d); const g = V3.grp; V3.scene.remove(g); V3.grp = null;
    (V3.items || []).forEach(it => { if (it.kind === 'wall') it.mesh.visible = false; }); g.position.set(c.W / 2, c.H / 2, 0); room.add(g); RW = Math.max(RW, c.W); RH = Math.max(RH, c.H); leg.push(`${d.code || '?'} ${c.t.name}`);
    if (c.furn) for (const bx of c.boxes) if (bx.role === 'body' && bx.fk === 'U' && bx.y > 900) den.push({ x: bx.x, w: bx.w, y: bx.y, z: bx.z + bx.d }); }
  if (!RW) return null;
  const CH = Math.max(RH, 2700), RD = Math.max(3600, RW * .9, (RW / 2 + 300) / Math.tan(Math.atan(Math.tan(27.5 * Math.PI / 180) * 16 / 9)) + 1100), m = 400, X0 = -m, X1 = RW + m, WC = new THREE.MeshStandardMaterial({ color: 0xeee9e1, roughness: .95 });
  const pl = (w, h, mat, pos, rot) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); me.position.set(...pos); if (rot) me.rotation.set(...rot); room.add(me); return me; };
  const ts = vanSan(); ts.repeat.set((X1 - X0) / 1600, RD / 1600);
  pl(X1 - X0, RD, new THREE.MeshStandardMaterial({ map: ts, roughness: .55 }), [(X0 + X1) / 2, 0, RD / 2 - 40], [-Math.PI / 2, 0, 0]);
  pl(X1 - X0, CH, WC, [(X0 + X1) / 2, CH / 2, -40]);
  pl(RD, CH, WC, [X0, CH / 2, RD / 2 - 40], [0, Math.PI / 2, 0]); pl(RD, CH, WC, [X1, CH / 2, RD / 2 - 40], [0, -Math.PI / 2, 0]);
  pl(X1 - X0, RD, new THREE.MeshStandardMaterial({ color: 0xf7f6f3, roughness: 1 }), [(X0 + X1) / 2, CH, RD / 2 - 40], [Math.PI / 2, 0, 0]);
  pl(X1 - X0, 80, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 }), [(X0 + X1) / 2, 40, -38]);
  if (ten) pl(Math.min(2400, RW * .7), Math.min(2400, RW * .7) / 8, new THREE.MeshBasicMaterial({ map: chuTuong(ten), transparent: true }), [RW / 2, CH - 230, -30]);
  room.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7a66, .6)); const sun = new THREE.DirectionalLight(0xfff1dd, .35); sun.position.set(RW * .3, CH * 1.2, RD); room.add(sun);
  const nx = 2, nz = 2, warm = 0xffdcae;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = X0 + (X1 - X0) * (i + .5) / nx, z = RD * (k + .5) / nz * .8 + 200, lt = new THREE.PointLight(warm, .32, CH * 2.4, 2); lt.position.set(x, CH - 60, z); room.add(lt);
    const dl = new THREE.Mesh(new THREE.CircleGeometry(55, 24), new THREE.MeshBasicMaterial({ color: 0xfff3dc })); dl.position.set(x, CH - 2, z); dl.rotation.x = Math.PI / 2; room.add(dl); }
  for (let i = den.length; i < 2; i++) { const lt = new THREE.PointLight(0xffe7c2, 0, 10, 2); lt.position.set(RW / 2, 100, 100); room.add(lt); }
  den.slice(0, 2).forEach(u => { const st = new THREE.Mesh(new THREE.BoxGeometry(u.w - 60, 8, 14), new THREE.MeshBasicMaterial({ color: 0xfff0d0 })); st.position.set(u.x + u.w / 2, u.y - 6, u.z - 40); room.add(st);
    const lt = new THREE.PointLight(0xffe7c2, .5, 1400, 2); lt.position.set(u.x + u.w / 2, u.y - 40, u.z - 60); room.add(lt); });
  room.position.x = ox; return { room, RW, CH, RD, ox, leg, den: den.length, nd: nx * nz, ten }; }
async function moPC(all) {
  if (!(await init3D())) return; $('tk3').classList.add('on'); ['tk3A', 'tk3X', 'tk3N'].forEach(i => $(i).style.display = 'none'); $('tk3V').style.display = '';
  const b = $('tk3Box'); co3(b.clientWidth, b.clientHeight); boPC();
  let nhom = [];
  if (all) { const tk = (CT.tk || []).slice(), da = new Set(); (CT.trang || []).forEach(pg => { const L = tk.filter(d => d.sv === pg.id); if (L.length) { nhom.push({ L, ten: pg.ten || 'Trang' }); L.forEach(d => da.add(d)); } }); tk.filter(d => !da.has(d)).forEach(d => nhom.push({ L: [d], ten: d.code || '' })); }
  else nhom = [{ L: [D, ...(D.sv ? (CT.tk || []).filter(o => o.id !== D.id && o.sv === D.sv) : [])], ten: '' }];
  nhom = nhom.slice(0, 10); const grp = new THREE.Group(), rooms = []; let ox = 0;
  for (const n of nhom) { const r = dungPhong(n.L, ox, all ? n.ten : ''); if (!r) continue; grp.add(r.room); rooms.push(r); ox += r.RW + 800 + 1500; }
  if (!rooms.length) { toast('Chưa có thiết kế hợp lệ để dựng phối cảnh'); return; }
  V3.scene.children.forEach(o => { if (o.isLight) o.visible = false; });
  V3.pc = grp; V3.scene.add(grp); V3.pcRooms = rooms; V3.pcI = -1; V3.pcBox = rooms[0]; V3.pcTen = all ? (CT.ten || 'cong-trinh') : (D.code || 'phong'); V3.c = { ok: 0 };
  $('tk3Leg').innerHTML = rooms.map(r => `<span>${r.ten ? '<b>' + esc(r.ten) + ':</b> ' : ''}${r.leg.map(esc).join(', ')}</span>`).join('') + `<span>💡 đèn âm trần${rooms.some(r => r.den) ? ', LED dưới tủ trên' : ''}</span>` + (rooms.length > 1 ? `<span>🎬 ${rooms.length} phòng · video ${rooms.length * 6} giây</span>` : '');
  camPC(0); }
function camPC(T) { T = Math.max(0, Math.min(1, T || 0)); const R = V3.pcRooms || [V3.pcBox], n = R.length, i = Math.min(n - 1, Math.floor(T * n)), t = n > 1 ? Math.min(1, T * n - i) : T, { RW, CH, RD, ox = 0 } = R[i], e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, hf = Math.atan(Math.tan(27.5 * Math.PI / 180) * V3.cam.aspect), fit = Math.min(RD - 150, (RW / 2 + 300) / Math.tan(hf) + 700), x = RW * (.38 + .24 * e), z = fit * (1 - .15 * Math.sin(Math.PI * t)), tx = RW * (.46 + .08 * e);
  if (V3.pcI !== i) { R.forEach((r, j) => r.room.visible = j === i); V3.pcI = i; } V3.cam.fov = 55; V3.cam.position.set(ox + x, 1550, z); V3.ctl.target.set(ox + tx, Math.min(1300, CH * .45), 0); V3.cam.updateProjectionMatrix(); V3.ctl.update(); ve3(); }
async function quayPC() { if (!V3.pc) return; if (typeof MediaRecorder === 'undefined' || !V3.r.domElement.captureStream) { toast('Máy này không quay video được trong trình duyệt'); return; }
  const mime = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)); if (!mime) { toast('Trình duyệt không hỗ trợ quay video'); return; }
  const cv = V3.r.domElement, b = $('tk3Box'), pr = V3.r.getPixelRatio(); V3.r.setPixelRatio(1); V3.r.setSize(1280, 720, false); V3.cam.aspect = 16 / 9; V3.cam.updateProjectionMatrix(); V3.ctl.enabled = false;
  const st = cv.captureStream(30), rec = new MediaRecorder(st, { mimeType: mime, videoBitsPerSecond: 8e6 }), ch = []; rec.ondataavailable = e => e.data.size && ch.push(e.data);
  const xong = new Promise(r => rec.onstop = r); rec.start(); const nR = (V3.pcRooms || [1]).length, T = nR > 1 ? 6000 * nR : 9000, t0 = performance.now(); toast(`Đang quay video ${T / 1000} giây… giữ màn hình mở`, T + 500);
  await new Promise(r => { const f = n => { const k = Math.min(1, (n - t0) / T); camPC(k); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  rec.stop(); await xong; st.getTracks().forEach(t => t.stop()); V3.r.setPixelRatio(pr); co3(b.clientWidth, b.clientHeight); V3.ctl.enabled = true; ve3();
  const ext = mime.includes('mp4') ? 'mp4' : 'webm'; guiFile(new Blob(ch, { type: mime.split(';')[0] }), `phoi-canh-${slug(V3.pcTen || 'phong')}.${ext}`); }
function nhan3D() { V3.nhan = !V3.nhan; if (V3.nhan && !V3.dich) no3D(1); else { nut3(); ve3(); } }
function no3D(to) { const s = V3.t || 0, t0 = performance.now(); V3.dich = to; nut3(); const st = n => { const k = Math.min(1, (n - t0) / 600); V3.t = s + (to - s) * (1 - Math.pow(1 - k, 3)); ap3(); if (k < 1) requestAnimationFrame(st); else goc3(); }; requestAnimationFrame(st); }
function nut3() { $('tk3A').classList.toggle('act', !V3.dich); $('tk3X').classList.toggle('act', !!V3.dich); $('tk3N').classList.toggle('act', !!V3.nhan); $('tk3N').style.display = V3.c && !V3.c.mep && !V3.c.furn ? '' : 'none'; }
addEventListener('resize', () => { if ($('tk3').classList.contains('on')) { const b = $('tk3Box'); co3(b.clientWidth, b.clientHeight); ve3(); } });

// ---------------------------------------------------------------- tem QR
function maQR(text) { if (typeof qrcode === 'undefined') return null; qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']; const q = qrcode(0, 'L'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(), m = []; for (let r = 0; r < n; r++) { m.push([]); for (let c = 0; c < n; c++) m[r].push(q.isDark(r, c)); } return m; }
const chuQR = t => `${t.prj}\n${t.code}${t.loc ? ' ' + t.loc : ''} #${t.no}/${t.total}${t.set ? ' bộ ' + t.set : ''}\n${t.name}, ${t.leaf}, ${t.edge}\nL=${t.len} ${t.prof} ${t.ang.replace(/ /g, '')}\n${t.mat} ${t.color}`;
function veTem(cv, t, dung) {
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, u = W / (dung ? 40 : 64); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#000'; x.textBaseline = 'top';
  const F = (s, w) => x.font = `${w} ${s * u}px Arial, sans-serif`, tx = (s, X, Y, z, w, mw) => { let k = z; F(k, w); while (x.measureText(s).width > mw && k > 1.4) { k -= .1; F(k, w); } x.fillText(s, X, Y); };
  const m = maQR(chuQR(t)), qr = (X, Y, S) => { if (!m) return; const n = m.length, c = S / n; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (m[r][k]) x.fillRect(X + k * c, Y + r * c, Math.ceil(c), Math.ceil(c)); };
  if (dung) { const P = 2 * u, mw = W - 2 * P; let y = P; tx(t.prj, P, y, 2.3, 700, mw); y += 3 * u; tx(`${t.code}${t.loc ? ' · ' + t.loc : ''}`, P, y, 2.3, 400, mw); y += 3.2 * u; x.fillRect(P, y, mw, .25 * u); y += u;
    tx(`#${t.no}/${t.total}${t.set ? '  Bộ ' + t.set : ''}`, P, y, 3.4, 700, mw); y += 4.3 * u; tx(t.name, P, y, 3, 700, mw); y += 3.8 * u; tx(`${t.leaf} · ${t.edge}`, P, y, 2.6, 400, mw); y += 3.4 * u;
    tx(`${fmt(t.len, 1)} mm`, P, y, 4.6, 700, mw); y += 5.6 * u; tx(`${t.prof} · ${t.ang}`, P, y, 2.4, 400, mw); y += 3.1 * u; tx(`${t.mat} · ${t.color}`, P, y, 2.2, 400, mw); y += 3 * u; const S = Math.min(mw, H - y - P); qr(P + (mw - S) / 2, y, S); }
  else { const P = 1.5 * u, S = H - 2 * P; qr(P, P, S); const X = P * 2 + S, mw = W - X - P; let y = P; tx(`${t.code} · #${t.no}/${t.total}${t.set ? ' · Bộ ' + t.set : ''}`, X, y, 2.4, 700, mw); y += 3 * u; tx(t.name, X, y, 2.4, 700, mw); y += 3 * u; tx(`${t.leaf} · ${t.edge}`, X, y, 2.1, 400, mw); y += 2.7 * u;
    tx(`${fmt(t.len, 1)} mm`, X, y, 3.4, 700, mw); y += 4.1 * u; tx(`${t.prof} · ${t.ang}`, X, y, 1.9, 400, mw); y += 2.5 * u; tx(`${t.mat} · ${t.color}`, X, y, 1.8, 400, mw); y += 2.4 * u; tx(`${t.prj}${t.loc ? ' · ' + t.loc : ''}`, X, y, 1.8, 400, mw); }
}
async function temTK(a4) {
  if (!(await luuTK())) return; toast('Đang tạo tem…', 6000);
  try { await can('qr'); await can('pdf'); } catch (e) { toast('Cần mạng để tải bộ tạo tem lần đầu'); return; }
  const c = calc(D), L = labels(D, c, CT.ten);
  if (!a4) { const doc = new jspdf.jsPDF({ unit: 'mm', format: [40, 60], orientation: 'portrait' }), cv = document.createElement('canvas'); cv.width = 480; cv.height = 720; L.forEach((t, i) => { veTem(cv, t, 1); if (i) doc.addPage([40, 60], 'portrait'); doc.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, 40, 60); }); guiFile(doc.output('blob'), `tem-40x60-${slug(D.code)}-${slug(CT.ten)}.pdf`); }
  else { const doc = new jspdf.jsPDF({ unit: 'mm', format: 'a4' }), cv = document.createElement('canvas'); cv.width = 768; cv.height = 360; const mx = 9, my = 13.5; L.forEach((t, i) => { const k = i % 27; if (i && !k) doc.addPage(); veTem(cv, t, 0); const X = mx + (k % 3) * 64, Y = my + Math.floor(k / 3) * 30; doc.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', X, Y, 64, 30); doc.setDrawColor(200); doc.rect(X, Y, 64, 30); }); guiFile(doc.output('blob'), `tem-a4-${slug(D.code)}-${slug(CT.ten)}.pdf`); }
  toast(L.length + ' tem. In đúng 100%, không chọn “vừa trang”.', 5000);
}

// ---------------------------------------------------------------- vật tư công trình: Tổng hợp · Sắt · Kính · Ván · Phụ kiện & điện nước
const tenNhom = G => G.group === 'hop' ? `${G.mat} ${G.prof}` : G.group === 'nan' ? `Nan ${G.prof}` : `Nẹp ${G.prof}`;
const NCC = 'MachTech · 0911 337 373';
function cauHinh() { const cf = DB.cfg.tk = DB.cfg.tk || {}; const d = { barLen: 6000, kerf: 3, tamW: 1220, tamH: 2440, machVan: 4, vien: 10, giaCongKinh: 'Mài cạnh' }; for (const k in d) if (cf[k] == null) cf[k] = d[k]; return cf; }
let VT = 'th';
const byTxt = by => Object.entries(by || {}).map(([k, v]) => esc(k) + ': ' + fmt(v, 1)).join(', ');
const laDN = a => a.grp === 'mep' || /dây|ống|ổ cắm|công tắc|đèn|aptomat|vòi|lavabo|bồn|thoát|co |tê |cút|hộp nối/i.test(a.name);
function nhomPK(P) { const nt = [], dn = [], cua = []; P.acc.forEach(a => (a.grp === 'ntpk' ? nt : laDN(a) ? dn : cua).push(a)); return { cua, nt, dn }; }
function tongKinh(P) { return { n: P.glass.reduce((s, g) => s + g.qty, 0), m2: P.glass.reduce((s, g) => s + g.area, 0) }; }
function tongVan(P) { return { tam: P.van.reduce((s, v) => s + v.xep.sheets.length, 0), ct: P.van.reduce((s, v) => s + v.qty, 0), nep: P.van.reduce((s, v) => s + v.band, 0) / 1000 * 1.1 }; }
const tenVan = v => `${v.mat} ${fmt(v.t)} mm · ${v.mau}`;
// gộp chi tiết ván cùng tên + khổ để in bảng cắt
function bangVan(v) { const g = {}; v.items.forEach(it => { const k = it.name + '|' + it.w + '|' + it.h + '|' + (it.gr || ''); const e = g[k] || (g[k] = { name: it.name, w: it.w, h: it.h, gr: it.gr || '', qty: 0, by: {} }); e.qty += it.qty; e.by[it.code] = (e.by[it.code] || 0) + it.qty; }); return Object.values(g).sort((a, b) => b.w * b.h - a.w * a.h); }
const MAUCT = { 'Hông': '#c9a97a', 'Nóc': '#b8925e', 'Đáy': '#b8925e', 'Hậu': '#e5e0d6', 'Vách ngăn': '#d4b98c', 'Đợt': '#e2c99c', 'Cánh': '#8fb7a5', 'Cánh lùa': '#8fb7a5', 'Mặt hộc kéo': '#9cc0d0', 'Ván chân': '#a08870', 'Tấm CNC': '#c6a1c9', 'Kệ treo': '#e2c99c' };
function svgTam(s, X, o = {}) { const k = o.k || 0.25, W = X.SW * k, H = X.SH * k; let n = 0;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="background:#f7f3ea;border:1px solid #888"><rect x="0" y="0" width="${W}" height="${H}" fill="#f7f3ea" stroke="#666"/>${s.used.map((u, ui) => { n++; const c = MAUCT[u.name.replace(/ \(ghép.*$/, '')] || '#d9c7a3', mn = Math.min(u.w, u.h) * k, fs = Math.min(o.k ? 15 : 13, Math.max(6, mn / 3.2)), cx = (u.x + u.w / 2) * k, cy = (u.y + u.h / 2) * k, sel = o.sel === ui;
    let vg = ''; if (u.gr) { for (let xx = u.x + 25; xx < u.x + u.w - 5; xx += 45) vg += `M${xx * k} ${(u.y + 6) * k}V${(u.y + u.h - 6) * k}`; vg = `<path d="${vg}" stroke="${u.nguoc ? '#c0392b' : '#000'}" stroke-opacity="${u.nguoc ? .5 : .12}" stroke-width=".7"/>`; }
    const t1 = `${esc(u.name.replace(/ \(ghép.*$/, ''))} ${Math.round(u.rot ? u.h : u.w)}×${Math.round(u.rot ? u.w : u.h)}`, t2 = esc((u.code && u.code !== '?' ? u.code + ' · ' : '') + (u.vt || ''));
    const fz = Math.min(fs, u.w * k * .92 / Math.max(4, t1.length * .56), u.w * k * .92 / Math.max(4, t2.length * .5 / .85));
    return `<g${o.click ? ` style="cursor:pointer" onclick="TK.ct(${o.vi},${o.si},${ui})"` : ''}><rect x="${u.x * k}" y="${u.y * k}" width="${u.w * k}" height="${u.h * k}" fill="${c}" stroke="${sel ? '#e8590c' : '#333'}" stroke-width="${sel ? 3 : .6}"/>${vg}`
      + (mn > 14 ? `<text x="${cx}" y="${cy - (t2 && mn > 30 ? fz * .6 : 0)}" font-size="${fz}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" fill="#111">${t1}</text>` + (t2 && mn > 30 ? `<text x="${cx}" y="${cy + fz * .7}" font-size="${fz * .85}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" fill="#1d4ed8">${t2}</text>` : '') : '')
      + (mn > 18 ? `<g><rect x="${u.x * k + 2}" y="${u.y * k + 2}" width="${fs * 1.9}" height="${fs * 1.3}" rx="2" fill="#fff" stroke="#333" stroke-width=".5"/><text x="${u.x * k + 2 + fs * .95}" y="${u.y * k + 2 + fs * .68}" font-size="${fs * .8}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-weight="700">${n}</text></g>` : '')
      + (u.tay ? `<text x="${(u.x + u.w) * k - 3}" y="${u.y * k + fs}" font-size="${fs}" text-anchor="end" fill="#e8590c">⟳</text>` : '') + '</g>'; }).join('')}</svg>`; }
let VP = null;
function vatTuHtml() {
  const cf = cauHinh(), L = CT.tk || [];
  if (!L.length) return '<div class="empty">Chưa có thiết kế nào. Vào TK Cửa, TK Nội thất hoặc TK Điện nước để tạo.</div>';
  const P = project(L, cf), K = tongKinh(P), V = tongVan(P), G = nhomPK(P), tot = P.mats.reduce((s, m) => s + m.nBars, 0);
  const chips = [['th', 'Tổng hợp'], ['sat', 'Sắt · nẹp'], ['kinh', 'Kính'], ['van', 'Ván'], ['pk', 'Phụ kiện & điện nước']];
  let h = '<div class="tkChips" style="margin-bottom:10px">' + chips.map(([k, l]) => `<button class="${VT === k ? 'act' : ''}" onclick="TK.vt('${k}')">${l}</button>`).join('') + '</div>';
  const nut = (a, b) => `<div class="row" style="margin-top:10px">${a}${b || ''}</div>`;
  if (VT === 'th') {
    h += `<div class="card"><h2>📦 Tổng hợp vật tư công trình</h2><div class="tkCards">
      <div><span>Sắt hộp, nẹp</span><b>${tot} cây</b><span>${P.mats.length} quy cách · cây ${fmt(P.L)} mm</span></div>
      <div style="border-top-color:#5aa9d6"><span>Kính</span><b>${K.n} tấm</b><span>${fmt(K.m2, 2)} m² · ${P.glass.length} khổ</span></div>
      <div style="border-top-color:#c9a97a"><span>Ván</span><b>${V.tam} tấm</b><span>${V.ct} chi tiết · nẹp ${fmt(V.nep, 1)} m</span></div>
      <div style="border-top-color:#c97c2a"><span>Phụ kiện, điện nước</span><b>${P.acc.length} mục</b><span>${G.cua.length + G.nt.length} phụ kiện · ${G.dn.length} điện nước</span></div></div>
      <table class="tkTbl"><tr><th>Mã</th><th>Vị trí</th><th>Mẫu</th><th class="n">Kích thước</th><th class="n">Bộ</th></tr>${L.map(d => { const c = calc(d); return `<tr><td><b>${esc(d.code || '?')}</b></td><td>${esc(d.loc || '')}</td><td>${esc(c.t ? c.t.name : '')}</td><td class="n">${fmt(d.W)} × ${fmt(d.H)}</td><td class="n">${+d.sets || 1}</td></tr>`; }).join('')}</table>
      ${nut('<button class="btn pri" onclick="TK.xuatVT(\'th\',1)">📄 PDF tổng hợp</button>', '<button class="btn" onclick="TK.xuatVT(\'th\',0)">📊 CSV tổng hợp</button>')}</div>`;
  }
  if (VT === 'sat') {
    h += `<div class="card"><h2>🔩 Sắt hộp, nẹp · cây nguyên</h2><div class="tk2" style="margin-bottom:10px"><div><label class="f">Dài cây (mm)</label><input type="number" value="${cf.barLen}" onchange="TK.cfg('barLen',this.value)"></div><div><label class="f">Mạch cưa (mm)</label><input type="number" value="${cf.kerf}" onchange="TK.cfg('kerf',this.value)"></div></div>`;
    h += P.mats.length ? '<div class="tkCards">' + P.mats.map(m => `<div><span>${esc(tenNhom(m))}${m.profs.length > 1 ? ' (gộp)' : ''}</span><b>${m.nBars} cây</b><span>${m.count} đoạn · ${fmt(m.total / 1000, 2)} m${m.over ? ' · <span style="color:var(--bad)">có đoạn dài hơn cây</span>' : ''}</span></div>`).join('') + `<div style="border-color:var(--ok)"><span>Tổng</span><b>${tot} cây</b><span>${P.mats.reduce((s, m) => s + m.count, 0)} đoạn</span></div></div>`
      + '<details><summary class="muted" style="cursor:pointer;margin-bottom:6px">Phương án cắt từng cây</summary>' + P.mats.map(m => `<div style="margin:8px 0 2px;font-weight:600">${esc(tenNhom(m))}</div>` + m.bars.map((b, i) => `<div class="tkBar"><span>Cây ${i + 1}<br><span class="muted">dư ${fmt(b.rest)}</span></span><div class="t">${b.cuts.map(x => `<i class="${m.group}" style="width:${Math.min(100, x / P.L * 100)}%">${fmt(x)}</i>`).join('')}</div></div>`).join('')).join('') + '</details>'
      + nut('<button class="btn pri" onclick="TK.xuatVT(\'sat\',1)">📄 Phiếu đặt sắt</button>', '<button class="btn" onclick="TK.xuatVT(\'sat\',0)">📊 CSV</button>') : '<div class="muted">Chưa có cửa sắt, nhôm.</div>';
    h += '</div>';
  }
  if (VT === 'kinh') {
    h += `<div class="card"><h2>🪟 Phiếu đặt kính · ${K.n} tấm · ${fmt(K.m2, 2)} m²</h2>`;
    h += P.glass.length ? `<div class="tk2" style="margin-bottom:10px"><div><label class="f">Gia công</label><input value="${esc(cf.giaCongKinh)}" onchange="TK.cfgS('giaCongKinh',this.value)"></div></div><div style="overflow-x:auto"><table class="tkTbl"><tr><th>#</th><th>Loại kính</th><th class="n">Rộng × Cao</th><th class="n">Tấm</th><th class="n">m²</th><th>Mã cửa</th></tr>${P.glass.map((g, i) => `<tr><td>${i + 1}</td><td>${esc(g.type)} ${esc(g.color)} ${fmt(g.thk, 1)} mm</td><td class="n"><b>${fmt(g.w, 1)} × ${fmt(g.h, 1)}</b></td><td class="n">${g.qty}</td><td class="n">${fmt(g.area, 3)}</td><td class="muted">${byTxt(g.by)}</td></tr>`).join('')}<tr><td></td><td><b>Tổng</b></td><td></td><td class="n"><b>${K.n}</b></td><td class="n"><b>${fmt(K.m2, 2)}</b></td><td></td></tr></table></div><div class="muted" style="margin-top:6px">Khổ kính đã trừ khe hở hai mép. Xác nhận khe, dung sai, gia công trước khi gửi nhà máy.</div>`
      + nut('<button class="btn pri" onclick="TK.xuatVT(\'kinh\',1)">📄 Phiếu đặt kính PDF</button>', '<button class="btn" onclick="TK.xuatVT(\'kinh\',0)">📊 CSV gửi nhà máy</button>') : '<div class="muted">Chưa có cửa nào có kính.</div>';
    h += '</div>';
  }
  if (VT === 'van') {
    h += `<div class="card"><h2>🪵 Ván nội thất · ${V.tam} tấm · ${V.ct} chi tiết</h2><div class="tk2" style="margin-bottom:10px"><div><label class="f">Khổ tấm rộng</label><input type="number" value="${cf.tamW}" onchange="TK.cfg('tamW',this.value)"></div><div><label class="f">Khổ tấm dài</label><input type="number" value="${cf.tamH}" onchange="TK.cfg('tamH',this.value)"></div><div><label class="f">Mạch cưa</label><input type="number" value="${cf.machVan}" onchange="TK.cfg('machVan',this.value)"></div><div><label class="f">Chừa viền</label><input type="number" value="${cf.vien}" onchange="TK.cfg('vien',this.value)"></div></div>`;
    if (!P.van.length) h += '<div class="muted">Chưa có tủ, kệ, vách. Vào TK Nội thất để tạo.</div>';
    else {
      h += '<div class="tkCards">' + P.van.map(v => `<div style="border-top-color:#c9a97a"><span>${esc(tenVan(v))}</span><b>${v.xep.sheets.length} tấm</b><span>${v.qty} chi tiết · ${fmt(v.area, 2)} m² · dùng ${fmt(v.area / (v.xep.sheets.length * P.van[0].xep.SW * P.van[0].xep.SH / 1e6 || 1) * 100)}%${v.xep.qua.length ? ' · <span style="color:var(--bad)">' + v.xep.qua.length + ' quá khổ</span>' : ''}</span></div>`).join('') + `<div style="border-top-color:#c97c2a"><span>Nẹp chỉ cạnh</span><b>${fmt(V.nep, 1)} m</b><span>đã cộng hao hụt 10%</span></div></div>`;
      P.van.forEach(v => { h += `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">${esc(tenVan(v))} · bảng cắt</summary><div style="overflow-x:auto"><table class="tkTbl"><tr><th>Chi tiết</th><th class="n">Dài × Rộng</th><th class="n">SL</th><th>Mã</th></tr>${bangVan(v).map(r => `<tr><td>${esc(r.name)}</td><td class="n"><b>${fmt(r.w)} × ${fmt(r.h)}</b></td><td class="n">${r.qty}</td><td class="muted">${byTxt(r.by)}</td></tr>`).join('')}</table></div></details>
        <details><summary class="muted" style="cursor:pointer">Sơ đồ xếp tấm (${v.xep.sheets.length})</summary><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">${v.xep.sheets.map((s, i) => `<div style="text-align:center;font-size:12px">${svgTam(s, v.xep).replace(/width="[\d.]+" height="[\d.]+"/, 'width="150"')}<br>Tấm ${i + 1} · ${fmt(s.fill * 100)}%</div>`).join('')}</div></details>`; });
      h += nut('<button class="btn pri" onclick="TK.xuatVT(\'van\',1)">📄 Phiếu cắt ván + sơ đồ</button>', '<button class="btn" onclick="TK.xuatVT(\'van\',0)">📊 CSV cắt ván</button>');
      h += '<div class="muted" style="margin-top:6px">Bóc tách theo kết cấu thùng tiêu chuẩn (hông bao nóc đáy, hậu ' + '5 mm, cánh trùm). Chi tiết dài hơn khổ tấm được chia ghép. Kiểm tra chiều vân gỗ trước khi cắt.</div>';
    }
    h += '</div>';
  }
  if (VT === 'pk') {
    const bang = (t, A) => A.length ? `<h2 style="margin-top:12px">${t}</h2><table class="tkTbl"><tr><th>Hạng mục</th><th class="n">Số lượng</th><th>Theo mã</th></tr>${A.map(a => `<tr><td>${esc(a.name)}${a.len ? ' <span class="muted">dài ' + fmt(a.len, 1) + '</span>' : a.size ? ' <span class="muted">' + esc(a.size) + '</span>' : ''}</td><td class="n">${fmt(a.qty, 1)} ${esc(a.unit)}</td><td class="muted">${byTxt(a.by)}</td></tr>`).join('')}</table>` : '';
    h += `<div class="card">${bang('🚪 Phụ kiện cửa', G.cua)}${bang('🛋 Phụ kiện nội thất', G.nt)}${bang('💡 Vật tư điện nước', G.dn)}${P.acc.length ? nut('<button class="btn pri" onclick="TK.xuatVT(\'pk\',1)">📄 Phiếu phụ kiện, điện nước</button>', '<button class="btn" onclick="TK.xuatVT(\'pk\',0)">📊 CSV</button>') : '<div class="muted">Chưa có phụ kiện.</div>'}</div>`;
  }
  return h;
}

// ---------------------------------------------------------------- ván cho từng thiết kế nội thất: xếp tấm, nẹp chỉ, bản lề, ray, tay nắm
function duAnVan(d) { return project([{ ...d, code: d.code || 'T?', sets: +d.sets || 1 }], cauHinh()); }
function tomVan(d) { const P = duAnVan(d), V = tongVan(P), bl = P.acc.find(a => /^Bản lề/.test(a.name)); return `${V.tam} tấm ván · nẹp ${fmt(V.nep, 1)} m${bl ? ' · ' + fmt(bl.qty) + ' bản lề' : ''}`; }
function veVan() {
  const el = $('tkVan'); if (!el) return;
  const P = duAnVan(D), V = tongVan(P), sets = +D.sets || 1, cf = cauHinh(); VP = P;
  if (!P.van.length) { el.innerHTML = '<div class="muted">Nhập rộng × cao để tính ván.</div>'; return; }
  const pk = P.acc.filter(a => a.grp === 'ntpk' && !/^Nẹp chỉ/.test(a.name));
  let h = '<div class="tkCards">' + P.van.map(v => `<div style="border-top-color:#c9a97a"><span>${esc(v.mat)} ${fmt(v.t)} mm</span><b>${v.xep.sheets.length} tấm</b><span>${v.qty} chi tiết · ${fmt(v.area, 2)} m² · dùng ${fmt(v.area / (v.xep.sheets.length * v.xep.SW * v.xep.SH / 1e6) * 100)}%${v.xep.qua.length ? ' · <span style="color:var(--bad)">' + v.xep.qua.length + ' quá khổ</span>' : ''}</span></div>`).join('')
    + `<div style="border-top-color:#c97c2a"><span>Nẹp chỉ cạnh</span><b>${fmt(V.nep, 1)} m</b><span>đã cộng hao hụt 10%</span></div></div>`;
  h += `<div class="muted" style="margin-bottom:6px">Tính cho ${sets} bộ · tấm ${cf.tamW} × ${cf.tamH} · mạch cưa ${cf.machVan} · viền ${cf.vien} (đổi ở tab Vật tư → Ván)</div>`;
  if (pk.length) h += `<table class="tkTbl"><tr><th>Phụ kiện</th><th class="n">Số lượng</th></tr>${pk.map(a => `<tr><td>${esc(a.name)}${a.size ? ' <span class="muted">' + esc(a.size) + '</span>' : ''}</td><td class="n"><b>${fmt(a.qty, 1)}</b> ${esc(a.unit)}</td></tr>`).join('')}</table>`;
  P.van.forEach((v, vi) => { h += `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Bảng cắt · ${esc(v.mat)} ${fmt(v.t)} mm</summary><table class="tkTbl"><tr><th>Chi tiết</th><th class="n">Dài × Rộng</th><th class="n">SL</th><th class="n">Nẹp</th><th class="n">Vân</th></tr>${bangVan(v).map(r => { const pn = (calc(D).panels || []).find(x => x.name === r.name && x.w === r.w && x.h === r.h); return `<tr><td>${esc(r.name)}</td><td class="n"><b>${fmt(r.w)} × ${fmt(r.h)}</b></td><td class="n">${r.qty}</td><td class="n muted">${pn && pn.band ? (pn.band >= 2 * (r.w + r.h) - 2 ? '4 cạnh' : '1 cạnh') : '–'}</td><td class="n">${r.gr ? `<button class="btn sm" title="Quay chiều vân" onclick="TK.xoayVan('${esc(r.name).replace(/'/g, '')}',${r.w},${r.h})">${r.gr === 'w' ? 'theo dài' : 'theo rộng'} ⟳</button>` : '–'}</td></tr>`; }).join('')}</table></details>
    <details><summary class="muted" style="cursor:pointer">Sơ đồ xếp tấm (${v.xep.sheets.length})</summary><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">${v.xep.sheets.map((s, i) => `<div style="text-align:center;font-size:12px;cursor:pointer" onclick="TK.tam(${vi},${i})">${svgTam(s, v.xep).replace(/width="[\d.]+" height="[\d.]+"/, 'width="96"')}<br>Tấm ${i + 1} · ${fmt(s.fill * 100)}% 🔍</div>`).join('')}</div></details>`; });
  h += '<div class="row" style="margin-top:10px"><button class="btn pri" onclick="TK.xuatVan(1)">📄 Phiếu cắt ván + sơ đồ</button><button class="btn" onclick="TK.xuatVan(0)">📊 CSV</button></div>';
  el.innerHTML = h;
}
async function xuatVan(laPdf) {
  const cf = cauHinh(), P = duAnVan(D), a = phan(P, 'van', cf), b = phan(P, 'pk', cf), ten = 'cat-van-' + slug(D.code || 'tu') + '-' + slug(CT.ten), ngay = new Date().toLocaleDateString('vi-VN');
  if (!laPdf) { guiFile(new Blob([csv([['Công trình', CT.ten], ['Mã', D.code, D.loc || '', (+D.sets || 1) + ' bộ'], ['Ngày', ngay], [], ...a.r, [], ...b.r])], { type: 'text/csv' }), ten + '.csv'); return; }
  const hd = `<h1>PHIẾU CẮT VÁN · ${esc(D.code || '')}</h1><p>Công trình: <b>${esc(CT.ten)}</b>${D.loc ? ' · ' + esc(D.loc) : ''} · ${fmt(D.W)} × ${fmt(D.H)} · ${+D.sets || 1} bộ · Ngày ${ngay} · Đơn vị mm</p>`;
  await taoPDF([`<div class="auto">${hd}${a.html}${b.html}</div>`, ...a.extra], ten + '.pdf');
}
const csv = rows => '\ufeff' + rows.map(r => r.map(v => { v = String(v ?? ''); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
const phay = x => String(Math.round(x * 100) / 100).replace('.', ',');
const byCsv = by => Object.entries(by || {}).map(([k, v]) => k + ': ' + phay(v)).join('; ');
// mỗi phần: hàng CSV + HTML trang PDF
function phan(P, k, cf) {
  const G = nhomPK(P), K = tongKinh(P), V = tongVan(P), r = [], tb = (hd, rows) => `<table><tr>${hd.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(x => `<tr>${x.map(y => `<td>${y}</td>`).join('')}</tr>`).join('')}</table>`;
  let html = ''; const extra = [];
  if (k === 'sat') { r.push(['Quy cách', 'Màu', 'Số đoạn', 'Dài thực (m)', 'Số cây ' + P.L + ' mm']); P.mats.forEach(m => r.push([tenNhom(m), m.color, m.count, phay(m.total / 1000), m.nBars])); r.push([], ['Phương án cắt', 'Cây', 'Các đoạn', 'Dư']); P.mats.forEach(m => m.bars.forEach((b, i) => r.push([tenNhom(m), i + 1, b.cuts.join(' + '), b.rest])));
    r.push([], ['Bảng cắt theo mã'], ['Mã', 'Vị trí', 'Số bộ', 'Chi tiết', 'Phần', 'Mặt × sâu', 'Dài', 'SL/bộ', 'Góc 1', 'Góc 2']); P.perDoor.forEach(({ d, c, sets }) => (c.pieces || []).forEach(p => r.push([d.code, d.loc, sets, p.name, p.zone, p.prof, p.len, p.qty, p.a1, p.a2])));
    html = tb(['Quy cách', 'Màu', 'Số đoạn', 'Dài thực (m)', `<b>Cây ${P.L}</b>`], P.mats.map(m => [esc(tenNhom(m)), esc(m.color), m.count, fmt(m.total / 1000, 2), `<b>${m.nBars}</b>`]))
      + `<h2>Phương án cắt (mạch cưa ${P.k} mm)</h2>` + tb(['Quy cách', 'Cây', 'Các đoạn', 'Dư'], P.mats.flatMap(m => m.bars.map((b, i) => [esc(tenNhom(m)), i + 1, b.cuts.map(x => fmt(x)).join(' + '), fmt(b.rest)])))
      + '<h2>Bảng cắt theo mã cửa</h2>' + P.perDoor.filter(x => x.c.pieces && x.c.pieces.length).map(({ d, c, sets }) => `<p><b>${esc(d.code)}${d.loc ? ' · ' + esc(d.loc) : ''}</b> · ${fmt(d.W)} × ${fmt(d.H)} · ${esc(c.t.name)} · ${sets} bộ</p>${bangCat(c)}`).join(''); }
  if (k === 'kinh') { r.push(['STT', 'Loại kính', 'Màu', 'Dày (mm)', 'Rộng (mm)', 'Cao (mm)', 'Số tấm', 'Diện tích (m2)', 'Gia công', 'Mã cửa']); P.glass.forEach((g, i) => r.push([i + 1, g.type, g.color, g.thk, g.w, g.h, g.qty, phay(g.area), cf.giaCongKinh, byCsv(g.by)])); r.push(['', 'Tổng', '', '', '', '', K.n, phay(K.m2)]);
    html = tb(['STT', 'Loại kính', 'Dày', '<b>Rộng × Cao (mm)</b>', 'Số tấm', 'm²', 'Gia công', 'Mã cửa'], [...P.glass.map((g, i) => [i + 1, esc(g.type + ' ' + g.color), fmt(g.thk, 1), `<b style="font-size:15px">${fmt(g.w, 1)} × ${fmt(g.h, 1)}</b>`, `<b>${g.qty}</b>`, fmt(g.area, 3), esc(cf.giaCongKinh), byTxt(g.by)]), ['', '<b>Tổng</b>', '', '', `<b>${K.n}</b>`, `<b>${fmt(K.m2, 2)}</b>`, '', '']])
      + '<p style="margin-top:10px">Khổ kính đã trừ khe hở hai mép. Dung sai ±1 mm. Nhà máy kiểm tra lại trước khi cắt.</p><table style="margin-top:30px;border:0"><tr><td style="border:0;text-align:center;width:50%">Bên đặt hàng<br><br><br><br>…………………………</td><td style="border:0;text-align:center">Nhà máy kính xác nhận<br><br><br><br>…………………………</td></tr></table>'; }
  if (k === 'van') { r.push(['Loại ván', 'Dày (mm)', 'Màu', 'Số tấm ' + cf.tamW + '×' + cf.tamH, 'Số chi tiết', 'Diện tích (m2)', 'Nẹp chỉ (m)']); P.van.forEach(v => r.push([v.mat, v.t, v.mau, v.xep.sheets.length, v.qty, phay(v.area), phay(v.band / 1000 * 1.1)]));
    r.push([], ['Loại ván', 'Dày', 'Màu', 'Chi tiết', 'Dài (mm)', 'Rộng (mm)', 'Số lượng', 'Mã']); P.van.forEach(v => bangVan(v).forEach(x => r.push([v.mat, v.t, v.mau, x.name, x.w, x.h, x.qty, byCsv(x.by)])));
    html = tb(['Loại ván', 'Dày', 'Màu', '<b>Số tấm</b>', 'Chi tiết', 'm²', 'Nẹp chỉ (m)'], P.van.map(v => [esc(v.mat), fmt(v.t), esc(v.mau), `<b>${v.xep.sheets.length}</b>`, v.qty, fmt(v.area, 2), fmt(v.band / 1000 * 1.1, 1)]))
      + P.van.map(v => `<h2>${esc(tenVan(v))} · bảng cắt</h2>` + tb(['Chi tiết', '<b>Dài × Rộng</b>', 'Vân', 'SL', 'Mã'], bangVan(v).map(x => [esc(x.name), `<b>${fmt(x.w)} × ${fmt(x.h)}</b>`, x.gr === 'w' ? 'theo dài' : x.gr === 'h' ? 'theo rộng' : '–', x.qty, byTxt(x.by)])) + (v.xep.qua.length ? `<p style="color:#b00">${v.xep.qua.length} chi tiết lớn hơn khổ tấm.</p>` : '')
).join('')
      + `<p>Vân gỗ chạy dọc chiều 2440 của tấm (nét sọc trên sơ đồ); nét đỏ là chi tiết buộc phải xoay ngược vân vì quá khổ. Mạch cưa ${cf.machVan} mm, chừa viền ${cf.vien} mm. Tổng nẹp chỉ ${fmt(V.nep, 1)} m (đã cộng 10%). Sơ đồ xếp tấm ở các trang sau.</p>`;
    // sơ đồ: mỗi trang A4 6 tấm, không bị cắt ngang
    P.van.forEach(v => { for (let i = 0; i < v.xep.sheets.length; i += 6) extra.push(`<div class="pg"><h1 style="font-size:18px">Sơ đồ xếp tấm · ${esc(tenVan(v))}</h1><p>Khổ ${v.xep.SW} × ${v.xep.SH} · ${esc(CT.ten)} · tấm ${i + 1}–${Math.min(i + 6, v.xep.sheets.length)}/${v.xep.sheets.length}</p><div style="display:flex;flex-wrap:wrap;gap:14px 18px">${v.xep.sheets.slice(i, i + 6).map((s, j) => `<div style="text-align:center;font-size:12px">${svgTam(s, v.xep).replace(/width="[\d.]+" height="[\d.]+"/, 'width="215" height="430"')}<br><b>Tấm ${i + j + 1}</b> · dùng ${fmt(s.fill * 100)}%</div>`).join('')}</div></div>`); }); }
  if (k === 'pk') { const A = [['Phụ kiện cửa', G.cua], ['Phụ kiện nội thất', G.nt], ['Vật tư điện nước', G.dn]].filter(x => x[1].length);
    r.push(['Nhóm', 'Hạng mục', 'Số lượng', 'Đơn vị', 'Dài / khổ', 'Theo mã']); A.forEach(([t, L]) => L.forEach(a => r.push([t, a.name, phay(a.qty), a.unit, a.len || a.size || '', byCsv(a.by)])));
    html = A.map(([t, L]) => `<h2>${t}</h2>` + tb(['Hạng mục', 'Số lượng', 'Dài / khổ', 'Theo mã'], L.map(a => [esc(a.name), `<b>${fmt(a.qty, 1)} ${esc(a.unit)}</b>`, a.len ? 'dài ' + fmt(a.len, 1) : esc(a.size || a.note || ''), byTxt(a.by)]))).join(''); }
  return { r, html, extra };
}
const TEN_PHAN = { th: 'TỔNG HỢP VẬT TƯ CÔNG TRÌNH', sat: 'PHIẾU ĐẶT SẮT HỘP, NẸP', kinh: 'PHIẾU ĐẶT KÍNH', van: 'PHIẾU CẮT VÁN', pk: 'PHIẾU PHỤ KIỆN, VẬT TƯ ĐIỆN NƯỚC' }, FILE_PHAN = { th: 'tong-hop-vat-tu', sat: 'phieu-sat', kinh: 'phieu-dat-kinh', van: 'phieu-cat-van', pk: 'phieu-phu-kien' };
async function xuatVT(k, laPdf) {
  if (k === 1 || k === 0) { laPdf = k; k = 'th'; }
  const cf = cauHinh(), P = project(CT.tk || [], cf), ten = FILE_PHAN[k] + '-' + slug(CT.ten), ngay = new Date().toLocaleDateString('vi-VN');
  const ds = k === 'th' ? ['sat', 'kinh', 'van', 'pk'].filter(x => x === 'sat' ? P.mats.length : x === 'kinh' ? P.glass.length : x === 'van' ? P.van.length : P.acc.length) : [k];
  if (!laPdf) { const r = [['Công trình', CT.ten], ['Địa chỉ', CT.diaChi || ''], ['Ngày', ngay], ['Đơn vị đặt', NCC], []]; ds.forEach(x => { if (k === 'th') r.push([TEN_PHAN[x]]); r.push(...phan(P, x, cf).r, []); }); guiFile(new Blob([csv(r)], { type: 'text/csv' }), ten + '.csv'); return; }
  const hd = t => `<h1>${t}</h1><p>Công trình: <b>${esc(CT.ten)}</b>${CT.diaChi ? ' · ' + esc(CT.diaChi) : ''} · Ngày ${ngay} · Đơn vị mm · Bên đặt: <b>${NCC}</b></p>`;
  let body = '';
  if (k === 'th') { const K = tongKinh(P), V = tongVan(P); body += `<table><tr><th>Nhóm</th><th>Khối lượng</th></tr><tr><td>Sắt hộp, nẹp</td><td><b>${P.mats.reduce((s, m) => s + m.nBars, 0)} cây</b> ${fmt(P.L)} mm</td></tr><tr><td>Kính</td><td><b>${K.n} tấm</b> · ${fmt(K.m2, 2)} m²</td></tr><tr><td>Ván</td><td><b>${V.tam} tấm</b> · ${V.ct} chi tiết · nẹp ${fmt(V.nep, 1)} m</td></tr><tr><td>Phụ kiện, điện nước</td><td><b>${P.acc.length} mục</b></td></tr></table>`
    + `<h2>Danh sách thiết kế</h2><table><tr><th>Mã</th><th>Vị trí</th><th>Mẫu</th><th>Kích thước</th><th>Bộ</th></tr>${(CT.tk || []).map(d => { const c = calc(d); return `<tr><td>${esc(d.code || '?')}</td><td>${esc(d.loc || '')}</td><td>${esc(c.t ? c.t.name : '')}</td><td>${fmt(d.W)} × ${fmt(d.H)}</td><td>${+d.sets || 1}</td></tr>`; }).join('')}</table>`; }
  const pk1 = k === 'th' ? null : phan(P, k, cf);
  const pages = [`<div class="auto">${hd(TEN_PHAN[k])}${body}${pk1 ? pk1.html : ''}${k === 'th' ? '' : '<p style="margin-top:14px">Kiểm tra lại số đo, vật liệu tại công trình trước khi gia công.</p>'}</div>`];
  if (pk1) pages.push(...pk1.extra);
  if (k === 'th') ds.forEach(x => { const q = phan(P, x, cf); pages.push(`<div class="auto">${hd(TEN_PHAN[x])}${q.html}</div>`, ...q.extra); });
  await taoPDF(pages, ten + '.pdf');
}
function xuatKinh() { return xuatVT('kinh', 0); }

// ---------------------------------------------------------------- đọc kích thước đã ghi trên ảnh (đường kích thước xanh, nhãn số, chấm vàng, ghi chú vàng)
let ocrW = null;
async function ocr() {
  if (ocrW) return ocrW;
  if (typeof Tesseract === 'undefined') { const s = document.createElement('script'); s.src = (window.TK_OCR && TK_OCR.lib) || 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; await new Promise((ok, no) => { s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  ocrW = await Tesseract.createWorker('eng', 1, (window.TK_OCR && TK_OCR.opt) || {});
  return ocrW;
}
async function docChu(cv, soThoi) {
  const w = await ocr();
  await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: soThoi ? '0123456789.,' : '' });
  const r = await w.recognize(cv); return { t: (r.data.text || '').trim(), c: r.data.confidence || 0 };
}
function thanhPhan(mask, W, H, minA) { // các vùng liền nhau trên mặt nạ
  const lab = new Int32Array(W * H), out = [], st = new Int32Array(W * H); let n = 0;
  for (let i = 0; i < W * H; i++) { if (!mask[i] || lab[i]) continue; n++; let sp = 0; st[sp++] = i; lab[i] = n; const px = [];
    while (sp) { const j = st[--sp]; px.push(j); const x = j % W, y = (j / W) | 0;
      if (x > 0 && mask[j - 1] && !lab[j - 1]) { lab[j - 1] = n; st[sp++] = j - 1; } if (x < W - 1 && mask[j + 1] && !lab[j + 1]) { lab[j + 1] = n; st[sp++] = j + 1; }
      if (y > 0 && mask[j - W] && !lab[j - W]) { lab[j - W] = n; st[sp++] = j - W; } if (y < H - 1 && mask[j + W] && !lab[j + W]) { lab[j + W] = n; st[sp++] = j + W; } }
    if (px.length >= minA) { let x0 = W, y0 = H, x1 = 0, y1 = 0, sx = 0, sy = 0; for (const j of px) { const x = j % W, y = (j / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; sx += x; sy += y; }
      out.push({ px, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, a: px.length, cx: sx / px.length, cy: sy / px.length }); } }
  return out;
}
function doanThang(c, W) { // trục chính của một vùng đường kẻ
  let sxx = 0, syy = 0, sxy = 0; for (const j of c.px) { const dx = j % W - c.cx, dy = ((j / W) | 0) - c.cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const th = .5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(th), uy = Math.sin(th); let t0 = 1e9, t1 = -1e9;
  for (const j of c.px) { const t = (j % W - c.cx) * ux + (((j / W) | 0) - c.cy) * uy; if (t < t0) t0 = t; if (t > t1) t1 = t; }
  return { a: [c.cx + ux * t0, c.cy + uy * t0], b: [c.cx + ux * t1, c.cy + uy * t1], ux, uy };
}
async function docAnhKichThuoc(img) {
  const N = img.naturalWidth, M_ = img.naturalHeight, s = Math.min(1, 1400 / Math.max(N, M_)), W = Math.round(N * s), H = Math.round(M_ * s), D_ = Math.max(W, H);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data, xanh = new Uint8Array(W * H), vang = new Uint8Array(W * H), nhan = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const r = px[i * 4], gg = px[i * 4 + 1], b = px[i * 4 + 2];
    // đường kích thước: xanh lơ hoặc cam; nhãn số: nền xanh đậm hoặc nâu đậm, chữ trắng
    xanh[i] = (b > 170 && gg > 130 && r < 140 && b - r > 70) || (r > 200 && gg > 90 && gg < 185 && b < 90 && r - gg > 50) ? 1 : 0; vang[i] = r > 200 && gg > 150 && b < 140 && r - b > 80 && r - gg < 70 ? 1 : 0;
    nhan[i] = (r < 75 && b < 125 && gg - r > 14 && b - r > 20) || (r < 135 && gg < 95 && b < 65 && r - b > 40 && r >= gg) ? 1 : 0; }
  // 1. đường kích thước
  let seg = thanhPhan(xanh, W, H, 12).map(c => ({ ...doanThang(c, W), c })).map(o => ({ ...o, L: Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) })).filter(o => o.L > D_ * .04);
  for (let gop = true; gop;) { gop = false; // nối các đoạn bị nhãn che
    outer: for (let i = 0; i < seg.length; i++) for (let j = i + 1; j < seg.length; j++) { const A = seg[i], B = seg[j], cos = Math.abs(A.ux * B.ux + A.uy * B.uy); if (cos < .997) continue;
      const mx = (B.a[0] + B.b[0]) / 2 - A.a[0], my = (B.a[1] + B.b[1]) / 2 - A.a[1]; if (Math.abs(-A.uy * mx + A.ux * my) > Math.max(5, D_ * .006)) continue;
      const P = [A.a, A.b, B.a, B.b], t = P.map(p => (p[0] - A.a[0]) * A.ux + (p[1] - A.a[1]) * A.uy), gap = Math.max(0, Math.max(Math.min(t[0], t[1]), Math.min(t[2], t[3])) - Math.min(Math.max(t[0], t[1]), Math.max(t[2], t[3])));
      if (gap > D_ * .3) continue; const i0 = t.indexOf(Math.min(...t)), i1 = t.indexOf(Math.max(...t));
      seg[i] = { a: P[i0], b: P[i1], ux: A.ux, uy: A.uy, L: t[i1] - t[i0], c: A.c }; seg.splice(j, 1); gop = true; break outer; } }
  seg = seg.filter(o => o.L > D_ * .1);
  // 2. nhãn số trên từng đường
  const so = [];
  for (const o of seg) {
    const mx = (o.a[0] + o.b[0]) / 2, my = (o.a[1] + o.b[1]) / 2, R = Math.max(o.L * .3, D_ * .05), x0 = Math.max(0, Math.floor(mx - R)), y0 = Math.max(0, Math.floor(my - R)), x1 = Math.min(W - 1, Math.ceil(mx + R)), y1 = Math.min(H - 1, Math.ceil(my + R)), ww = x1 - x0 + 1, hh = y1 - y0 + 1;
    const m = new Uint8Array(ww * hh); for (let y = 1; y < hh - 1; y++) for (let x = 1; x < ww - 1; x++) { const j = (y + y0) * W + x + x0; let ok = 1; // co lại 1 điểm ảnh để tách nhãn khỏi viền tối của đường kẻ
      for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) if (!nhan[j + dy * W + dx]) { ok = 0; break; } m[y * ww + x] = ok; }
    const ds = thanhPhan(m, ww, hh, 30).filter(c => c.a > c.w * c.h * .22 && c.a > 120 && Math.min(c.w, c.h) > 6 && Math.max(c.w, c.h) < Math.min(c.w, c.h) * 6).map(c => ({ ...c, d: Math.hypot(c.cx + x0 - mx, c.cy + y0 - my) })).sort((a, b) => a.d - b.d);
    const ng = Math.abs(o.uy) < Math.abs(o.ux) * .6, dg = Math.abs(o.ux) < Math.abs(o.uy) * .6, hu = ng ? 'ngang' : dg ? 'dung' : 'xien';
    let val = null;
    if (ds.length && ds[0].d < D_ * .12) { const b = ds[0];
      // nắn thẳng nhãn theo góc đường kẻ (ảnh chụp nghiêng làm nhãn bị xoay)
      let th = Math.atan2(o.uy, o.ux); if (th > Math.PI / 2) th -= Math.PI; if (th <= -Math.PI / 2) th += Math.PI;
      const ux = Math.cos(th), uy = Math.sin(th); let u0 = 1e9, u1 = -1e9, n0 = 1e9, n1 = -1e9; for (const j of b.px) { const x = j % ww, y = (j / ww) | 0, tu = x * ux + y * uy, tn = -x * uy + y * ux; if (tu < u0) u0 = tu; if (tu > u1) u1 = tu; if (tn < n0) n0 = tn; if (tn > n1) n1 = tn; }
      const Lu = (u1 - u0 + 3) / s, Ln = (n1 - n0 + 3) / s, Cx = (b.cx + x0 + .5) / s, Cy = (b.cy + y0 + .5) / s, k = 56 / Ln;
      const c1 = document.createElement('canvas'); c1.width = Math.max(8, Math.round(Lu * k)); c1.height = Math.max(8, Math.round(Ln * k)); const g1 = c1.getContext('2d', { willReadFrequently: true });
      g1.fillStyle = '#fff'; g1.fillRect(0, 0, c1.width, c1.height); g1.translate(c1.width / 2, c1.height / 2); g1.scale(k, k); g1.rotate(-th); g1.drawImage(img, -Cx, -Cy); g1.setTransform(1, 0, 0, 1, 0, 0);
      const id = g1.getImageData(0, 0, c1.width, c1.height); for (let i = 0; i < id.data.length; i += 4) { const v = (id.data[i] + id.data[i + 1] + id.data[i + 2]) / 3 > 150 ? 0 : 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; }
      { const cw = c1.width, ch = c1.height, q = [], seen = new Uint8Array(cw * ch), den = j => id.data[j * 4] === 0; // xoá nét đen chạm mép (viền hộp, đường kẻ)
        for (let x = 0; x < cw; x++) { q.push(x, (ch - 1) * cw + x); } for (let y = 0; y < ch; y++) { q.push(y * cw, y * cw + cw - 1); }
        while (q.length) { const j = q.pop(); if (seen[j] || !den(j)) continue; seen[j] = 1; id.data[j * 4] = id.data[j * 4 + 1] = id.data[j * 4 + 2] = 255; const x = j % cw, y = (j / cw) | 0; if (x > 0) q.push(j - 1); if (x < cw - 1) q.push(j + 1); if (y > 0) q.push(j - cw); if (y < ch - 1) q.push(j + cw); } }
      g1.putImageData(id, 0, 0);
      const bien = cvs => { const c = document.createElement('canvas'), p = 14; c.width = cvs.width + 2 * p; c.height = cvs.height + 2 * p; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(cvs, p, p); return c; };
      const xoay = (cvs, d) => { const c = document.createElement('canvas'); c.width = cvs.height; c.height = cvs.width; const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(d * Math.PI / 2); x.drawImage(cvs, -cvs.width / 2, -cvs.height / 2); return c; };
      const thu = [c1, xoay(xoay(c1, 1), 1)];
      let best = null; for (const c of thu) { const r = await docChu(bien(c), 1), t = r.t.replace(/\s/g, ''); if (!/^\d[\d.,]{1,6}$/.test(t)) continue; const v = +(/^\d{1,2}[.,]\d{3}$/.test(t) ? t.replace(/[.,]/, '') : t.replace(/[.,]/g, '')); if (v >= 100 && v <= 30000 && (!best || r.c > best.c)) best = { v, c: r.c }; }
      if (best) val = best.v; }
    so.push({ hu, val, a: [o.a[0] / s, o.a[1] / s], b: [o.b[0] / s, o.b[1] / s], L: o.L / s });
  }
  // 3. ghi chú vàng và chấm vàng
  const vg = thanhPhan(vang, W, H, 6); let ghiChu = '', hop = null;
  const hops = vg.filter(c => c.w > D_ * .04 && c.w > c.h * 2 && c.a > c.w * c.h * .5).sort((a, b) => b.a - a.a);
  if (hops.length) { hop = hops[0]; const X = hop.x0 / s, Y = hop.y0 / s, BW = hop.w / s, BH = hop.h / s, k = 60 / BH, c1 = document.createElement('canvas'); c1.width = Math.round(BW * k) + 28; c1.height = Math.round(BH * k) + 28; const g1 = c1.getContext('2d'); g1.fillStyle = '#fff'; g1.fillRect(0, 0, c1.width, c1.height); g1.filter = 'grayscale(1) contrast(1.8)'; g1.drawImage(img, X, Y, BW, BH, 14, 14, c1.width - 28, c1.height - 28);
    try { ghiChu = (await docChu(c1, 0)).t; } catch (e) { } }
  const gan = (x, y) => seg.some(o => { const t = Math.max(0, Math.min(o.L, (x - o.a[0]) * o.ux + (y - o.a[1]) * o.uy)), qx = o.a[0] + o.ux * t, qy = o.a[1] + o.uy * t; return Math.hypot(x - qx, y - qy) < D_ * .05; });
  const cham = vg.filter(c => c !== hop && c.w >= 4 && c.w <= D_ * .03 && c.h <= D_ * .03 && c.w / c.h > .6 && c.w / c.h < 1.6 && c.a > c.w * c.h * .55 && !(hop && c.cx > hop.x0 - 5 && c.cx < hop.x1 + 5 && c.cy > hop.y0 - 5 && c.cy < hop.y1 + 5) && gan(c.cx, c.cy)).map(c => [c.cx / s, c.cy / s]);
  // chấm thừa (ví dụ chấm giữa đường kẻ để kéo): chỉ giữ chấm gần đầu mút đường kích thước
  if (cham.length > 4) { const dm = (x, y) => Math.min(...seg.flatMap(o => [Math.hypot(x - o.a[0] / 1, y - o.a[1] / 1), Math.hypot(x - o.b[0], y - o.b[1])])); const loc = cham.filter(p => dm(p[0] * s, p[1] * s) < D_ * .045); if (loc.length >= 3) cham.splice(0, cham.length, ...loc); }
  // 4. bốn góc
  let goc = null;
  const tuGoc = (P) => { // 3 hoặc 4 điểm → [tl,tr,bl,br]
    if (P.length >= 4) { const S = P.slice(0, 4).sort((a, b) => a[1] - b[1]), tren = S.slice(0, 2).sort((a, b) => a[0] - b[0]), duoi = S.slice(2).sort((a, b) => a[0] - b[0]); return [tren[0], tren[1], duoi[0], duoi[1]]; }
    if (P.length !== 3) return null; let iN = -1, bN = 9, iD = -1, bD = 9; const cap = [[0, 1], [0, 2], [1, 2]];
    cap.forEach(([i, j], k) => { const dx = Math.abs(P[i][0] - P[j][0]), dy = Math.abs(P[i][1] - P[j][1]), rN = dy / (dx || 1e-6), rD = dx / (dy || 1e-6); if (rN < bN) { bN = rN; iN = k; } if (rD < bD) { bD = rD; iD = k; } });
    if (iN === iD || bN > .35 || bD > .35) return null; const n = cap[iN], d = cap[iD], chung = n.find(x => d.includes(x)); if (chung == null) return null;
    const nk = n.find(x => x !== chung), dk = d.find(x => x !== chung), C = P[chung], A = P[nk], B = P[dk], c = {};
    const tren = C[1] < B[1], trai = C[0] < A[0]; c[(tren ? 't' : 'b') + (trai ? 'l' : 'r')] = C; c[(tren ? 't' : 'b') + (trai ? 'r' : 'l')] = A; c[(tren ? 'b' : 't') + (trai ? 'l' : 'r')] = B;
    const k4 = ['tl', 'tr', 'bl', 'br'].find(k => !c[k]); c[k4] = [A[0] + B[0] - C[0], A[1] + B[1] - C[1]]; return [c.tl, c.tr, c.bl, c.br]; };
  goc = tuGoc(cham);
  const ng = so.filter(x => x.hu === 'ngang' && x.val).sort((a, b) => b.L - a.L)[0], dg = so.filter(x => x.hu === 'dung' && x.val).sort((a, b) => b.L - a.L)[0];
  if (!goc && ng && dg) { const [Lp, Rp] = [ng.a, ng.b].sort((a, b) => a[0] - b[0]), [Tp, Bp] = [dg.a, dg.b].sort((a, b) => a[1] - b[1]); goc = tuGoc([...new Map([Lp, Rp, Tp, Bp].map(p => [Math.round(p[0] / 20) + ',' + Math.round(p[1] / 20), p])).values()].slice(0, 4)); }
  return { W: ng ? ng.val : null, H: dg ? dg.val : null, so, cham: cham.length, goc: goc ? goc.map(p => [Math.min(1, Math.max(0, p[0] / N)), Math.min(1, Math.max(0, p[1] / M_))]) : null, ghiChu, w: N, h: M_ };
}
function apGhiChu(d, gc) { // "Cửa mở 30*60": loại cửa và tiết diện khung
  const t = String(gc || '').toLowerCase(), m = t.match(/(\d{2,3})\s*[*x×]\s*(\d{2,3})/), out = [];
  if (kindOf(d) !== 'cua') return out;
  if (m) { d.p = { ...d.p, frameFace: +m[1], frameDepth: +m[2], leafFace: +m[2], leafDepth: +m[1] }; out.push(`khung ${m[1]} × ${m[2]}`); }
  const lua = /l[uùủ]a|lua|trượt|truot/.test(t), mo = /m[oởơờ]|quay/.test(t);
  if (lua) { d.tpl = +d.W > 2400 ? 'lua4' : 'lua2'; out.push(tpl(d.tpl).name); }
  else if (mo || +d.W > 0 && +d.W < 1300) { d.tpl = +d.W >= 1300 ? 'quay2' : 'quay1'; d.p = { ...d.p, frameSides: d.p.frameSides ?? 4 }; out.push(tpl(d.tpl).name); }
  return out;
}
async function docVaoTrang(pg, img) { // ghi số đo đọc được thành nét kích thước của trang khảo sát
  const r = await docAnhKichThuoc(img); let n = 0;
  pg.pts = pg.pts || []; pg.segs = pg.segs || [];
  if (!pg.segs.some(s => s.val)) for (const x of r.so) { if (!x.val) continue; const a = { id: uid(), x: x.a[0], y: x.a[1] }, b = { id: uid(), x: x.b[0], y: x.b[1] }; pg.pts.push(a, b); n++;
    let k = 1; while (pg.segs.some(s => s.name === 'K' + k)) k++; pg.segs.push({ id: uid(), a: a.id, b: b.id, type: 'dim', val: x.val, name: 'K' + k, src: 'anh' }); }
  if (r.goc) pg.tkGoc = r.goc; if (r.ghiChu) pg.tkGhiChu = r.ghiChu;
  CT.sua = Date.now(); luu(); return { ...r, n };
}
const tomTat = r => [r.W ? 'rộng ' + fmt(r.W) : 'chưa thấy số rộng', r.H ? 'cao ' + fmt(r.H) : 'chưa thấy số cao', r.goc ? (r.cham >= 3 ? r.cham + ' chấm góc' : 'góc theo đường đo') : 'chưa thấy góc', r.ghiChu ? 'có ghi chú' : ''].filter(Boolean).join(' · ');

// ảnh mới có ghi kích thước: lưu thành trang khảo sát rồi tạo thiết kế từ trang đó
$('tkFile').onchange = async e => {
  const f = e.target.files[0], k = e.target.dataset.k || 'cua'; e.target.value = ''; if (!f || !CT) return; dongModal(); toast('Đang xử lý ảnh…', 20000);
  try { const im0 = await taiAnh(URL.createObjectURL(f)), kk = Math.min(1, 2560 / Math.max(im0.naturalWidth, im0.naturalHeight)), w = Math.round(im0.naturalWidth * kk), h = Math.round(im0.naturalHeight * kk);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im0, 0, 0, w, h); URL.revokeObjectURL(im0.src);
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', .85)), id = uid(); await anhLuu(id, blob);
    const pg = trangMoi('Ảnh ' + (CT.trang.length + 1), id, w, h); pg.thumb = taoThumb(cv); CT.trang.push(pg); CT.sua = Date.now(); luu();
    await TK.tao(k, CT.trang.length - 1);
  } catch (er) { toast('Lỗi ảnh: ' + (er && er.message || er)); }
};

// ---------------------------------------------------------------- lệnh gọi từ giao diện
window.TK = {
  tab(k) { TAB = k; moCT(CT.id); },
  moi(k) {
    const ds = (CT.trang || []).map((p, i) => p.kind === 'mb' ? '' : `<div class="pg" onclick="TK.tao('${k}',${i})"><div class="im" style="${p.thumb ? 'background-image:url(' + p.thumb + ')' : ''}"></div><div class="nm">${esc(p.ten)}<small>${p.segs.filter(s => s.val).length} số đo</small></div></div>`).join('');
    moModal(`<h2>Chọn trang khảo sát <button class="ib x" onclick="dongModal()">✕</button></h2><div class="muted">Ảnh, rộng × cao và 4 góc được lấy từ trang. Rộng × cao lấy theo nét kích thước ngang và đứng dài nhất đã có số đo.</div><div class="pages" style="margin:10px 0">${ds || '<div class="empty">Công trình chưa có trang ảnh.</div>'}</div><button class="btn pri full" style="margin-bottom:8px" onclick="TK.anhMoi('${k}')">📷 Ảnh có ghi kích thước (tự đọc số)</button><button class="btn full" onclick="TK.tao('${k}',-1)">Không dùng ảnh, nhập tay</button>`);
  },
  async tao(k, i) {
    dongModal(); const d = { id: null, code: '', loc: '', sets: 1, W: '', H: '', tpl: k === 'cua' ? 'lua4' : k === 'nt' ? 'tuao' : 'mep', p: k === 'dn' ? { items: [], routes: [], waste: 10 } : k === 'nt' ? { fin: 'Gỗ sồi' } : {}, pts: defPts() };
    const pg = CT.trang[i]; let msg = '';
    if (pg && pg.anh && !(pg.segs || []).some(s => s.val > 0) && !pg.tkDaDoc) { toast('Đang đọc kích thước trên ảnh…', 20000);
      try { const b = await anhDoc(pg.anh), u = URL.createObjectURL(b), im = await taiAnh(u); const r = await docVaoTrang(pg, im); pg.tkDaDoc = 1; luu(); URL.revokeObjectURL(u); msg = 'Đọc ảnh: ' + tomTat(r); } catch (e) { msg = 'Không đọc được số trên ảnh (cần mạng lần đầu). Nhập tay.'; } }
    if (pg) { const r = layTuTrang(d, pg); const gc = apGhiChu(d, pg.tkGhiChu); if (gc.length) msg += (msg ? ' · ' : '') + 'theo ghi chú: ' + gc.join(', '); if ((!r.ng || !r.dc) && !msg) msg = 'Trang chưa đủ nét đo ngang và đứng: nhập rộng, cao bằng tay'; }
    await moTK(d); if (msg) toast(msg, 6000);
  },
  async themDo() { if (!(await luuTK())) return; const c = calc(D), F = c.ok && c.F ? c.F : null, P = D.p || {};
    const d = { id: null, code: '', loc: D.loc || '', sets: 1, W: D.W, H: D.H, sv: D.sv, tpl: 'ketv', pts: JSON.parse(JSON.stringify(D.pts)), p: { fin: P.fin || 'Gỗ sồi', ...(P.vanLoai ? { vanLoai: P.vanLoai } : {}), ...(P.vanDay ? { vanDay: P.vanDay } : {}), fX: F ? Math.round(F.X + F.W) : 0 } };
    if (+D.W && d.p.fX >= +D.W - 200) d.p.fX = 0; await moTK(d); toast('Đồ thứ 2 trên cùng ảnh: chọn mẫu, rộng và "Cách mép trái". Đồ cũ hiện mờ trên ảnh.', 7000); },
  anhMoi(k) { const f = $('tkFile'); f.dataset.k = k; f.click(); },
  async docLai() { const pg = trangCua(D); if (!pg || !IMGT) { toast('Thiết kế này chưa có ảnh'); return; } toast('Đang đọc kích thước trên ảnh…', 20000);
    try { const daCo = (pg.segs || []).some(s => s.val > 0), r = await docVaoTrang(pg, IMGT); pg.tkDaDoc = 1; luu();
      if (r.W) D.W = r.W; if (r.H) D.H = r.H; if (r.goc) D.pts = r.goc.map(p => [p[0], p[1]]); const gc = apGhiChu(D, r.ghiChu); veBang();
      toast('Đọc ảnh: ' + tomTat(r) + (gc.length ? ' · ' + gc.join(', ') : '') + (daCo ? ' · nét đo cũ của trang giữ nguyên' : ''), 7000); } catch (e) { toast('Không đọc được số trên ảnh (cần mạng lần đầu)'); } },
  mo(id) { const d = (CT.tk || []).find(x => x.id === id); if (d) moTK(d); },
  dong() { if (!D) return; const goc = D.id ? JSON.stringify((CT.tk || []).find(x => x.id === D.id)) : null; hetTuyen(); if ((D.id ? goc !== JSON.stringify(D) : (D.W || D.H)) && confirm('Lưu thay đổi trước khi đóng?')) { luuTK().then(ok => { if (ok) dongTK(); }); return; } dongTK(); },
  luu: luuTK, menu: menuTK, pdf: pdfTK, tem: temTK,
  video: nhapVideo,
  dongVideo() { dongModal(); if (VD.url) URL.revokeObjectURL(VD.url); VD.url = null; VD.list = []; },
  async vtua(x) { const v = $('tkV'); if (!v || !v.duration) return; const t = v.duration * x / 1000; await vden(t); $('tkVtt').textContent = vtg(t) + ' / ' + vtg(v.duration); },
  vlay() { const v = $('tkV'); if (!v || !v.videoWidth) { toast('Video chưa tải xong'); return; } vthem(vchup(), v.currentTime); },
  vxoa(i) { VD.list.splice(i, 1); vveList(); },
  async vtu(n) { const v = $('tkV'); if (!v || !v.duration) { toast('Video chưa tải xong'); return; } toast('Đang tìm khung nét…', 4000);
    for (let t0 = 0; t0 < v.duration - .2; t0 += n) { let best = null; for (const o of [.15, .5, .85]) { const t = t0 + n * o; if (t >= v.duration) break; await vden(t); const c = vchup(), sc = vnet(c); if (!best || sc > best.sc) best = { c, t, sc }; } if (best && !vthem(best.c, best.t)) break; $('tkVt').value = Math.round(1000 * t0 / v.duration); }
    toast('Đã chọn ' + VD.list.length + ' ảnh. Bỏ ảnh xấu bằng nút ✕ rồi bấm Đưa vào công trình.', 5000); },
  async vluu() { if (!VD.list.length) { toast('Chưa chọn ảnh nào'); return; } const n = VD.list.length; toast('Đang lưu ' + n + ' ảnh…', 8000);
    for (const f of VD.list) { const blob = await new Promise(r => f.c.toBlob(r, 'image/jpeg', .85)), id = uid(); await anhLuu(id, blob); const p = trangMoi('Video ' + vtg(f.t), id, f.c.width, f.c.height); p.thumb = taoThumb(f.c); p.nguon = 'video ' + VD.ten; CT.trang.push(p); }
    CT.sua = Date.now(); luu(); TK.dongVideo(); moCT(CT.id); toast('Đã thêm ' + n + ' trang khảo sát từ video. Mở từng trang để đo như ảnh chụp.', 6000); },
  nhan3D, mo3D, moPC, quayPC, dong3D() { $('tk3').classList.remove('on'); boPC(); }, no3D, goc3D: goc3, anh3D() { ve3(); V3.r.domElement.toBlob(b => guiFile(b, (D?.code || 'thiet-ke') + '-3d.png')); },
  gan(k, v) { D[k] = Math.round(v); const el = $('tk_' + k); if (el) el.value = D[k]; veKQ(); },
  ganP(k, v) { D.p = { ...D.p, [k]: Math.round(v) }; veBang(); },
  layLai() { const pg = trangCua(D); if (pg) { layTuTrang(D, pg); veBang(); toast('Đã lấy lại từ trang ' + pg.ten); } },
  suaKT(key, i, fk) { const c = calc(D); if (!c.ok) return;
    const bay = key === 'bayW' || key === 'upBayW', b = bay ? (c.boxes.find(q => q.bk === key && (!fk || q.fk === fk)) || c.boxes.find(q => q.bk === key)) : null, cur = bay ? b.ws[i] : key === 'fW' ? c.F.W : c.F.H;
    const ten = bay ? (c.t.sub === 'bep' ? (key === 'upBayW' ? 'Tủ trên' : 'Tủ dưới') : c.t.sub === 'lavabo' ? (fk === 'U' ? 'Tủ gương' : 'Tủ lavabo') : fk === 'U' ? 'Tủ áo trên' : 'Tủ áo') + ' · khoang ' + (i + 1) : key === 'fW' ? 'Rộng đồ' : 'Cao đồ';
    moModal(`<h2>${ten} <button class="ib x" onclick="dongModal()">✕</button></h2><label class="f">Kích thước (mm)</label><input type="number" inputmode="numeric" id="tkKTv" value="${Math.round(cur)}" style="font-size:22px">`
      + (bay ? `<div class="muted" style="margin:6px 0">Khoang chưa nhập số sẽ tự chia phần còn lại. Tổng rộng tủ giữ nguyên ${fmt(c.F.W)}.</div>` : '')
      + `<div class="row" style="margin-top:10px"><button class="btn pri" onclick="TK.datKT('${key}',${bay ? i : -1})">Đồng ý</button>${bay ? `<button class="btn sm" onclick="TK.datKT('${key}',-2)">Chia đều</button>` : ''}</div>`
      + (bay && fk ? (() => { const bx = c.boxes.find(q => q.fk === fk), cur = matKhoang(c.t.sub, fk, bx.ws.length, D.p)[i], sub = c.t.sub;
        const ds = sub === 'bep' ? (fk === 'L' ? ['canh', 'c1', 'c2', 'n2', 'nk', 'mo'] : ['canh', 'c1', 'c2', 'n1', 'n2', 'kinh', 'mo', 'hut', 'hutam', 'hutam1', 'hutam2']) : sub === 'lavabo' ? (fk === 'L' ? ['canh', 'c1', 'c2', 'nk', 'mo'] : ['guong', 'c1', 'c2', 'kinh', 'mo']) : (fk === 'L' ? ['c1', 'c2', 'treo', 'nk', 'n2', 'mo'] : ['c1', 'c2', 'n1', 'mo']);
        let h = `<label class="f" style="margin-top:10px">Mặt khoang ${i + 1}</label><div class="tkChips">` + ds.map(m => `<button class="${cur === m ? 'act' : ''}" onclick="TK.datMat('${fk}',${i},'${m}')">${MAT[m]}</button>`).join('') + '</div>';
        if ((sub === 'bep' || sub === 'lavabo') && fk === 'L') { const tb = Object.keys(D.p.tb || {}).length || sub === 'bep' ? ((D.p.tb || {})[i] || '') : (i === Math.floor((bx.ws.length - 1) / 2) ? 'chau' : ''); h += `<label class="f">Trên mặt đá</label><div class="tkChips">` + (sub === 'lavabo' ? [['', 'Không'], ['chau', 'Chậu lavabo']] : [['', 'Không'], ['chau', 'Chậu rửa'], ['bep', 'Bếp nấu']]).map(([v, l]) => `<button class="${tb === v ? 'act' : ''}" onclick="TK.datTB(${i},'${v}')">${l}</button>`).join('') + '</div>'; }
        const kh = (((D.p.kh || {})[fk]) || [])[i] || '', K = kheCua(D.p, fk), tu = c.t.sub === 'bep' ? (fk === 'U' ? 'tủ trên' : 'tủ dưới') : c.t.sub === 'lavabo' ? (fk === 'U' ? 'tủ gương' : 'tủ lavabo') : (fk === 'U' ? 'tủ áo trên' : 'tủ áo');
        h += `<label class="f">Ký hiệu ghi trên khoang</label><div class="row"><input type="text" id="tkKH" value="${esc(kh)}" placeholder="VD: T1, Lò vi sóng, Gia vị" style="flex:1"><button class="btn sm" onclick="TK.datKH('${fk}',${i})">Ghi</button></div>`;
        h += `<label class="f">Khe cánh ${tu} (mm, số âm = cánh trùm ra ngoài)</label><div class="tk2" style="grid-template-columns:1fr 1fr 1fr"><div><label class="f">Hở trên</label><input type="number" id="tkKt" value="${K.t}"></div><div><label class="f">Hở dưới</label><input type="number" id="tkKb" value="${K.b}"></div><div><label class="f">Giữa cánh</label><input type="number" id="tkKg" value="${K.g}"></div></div><button class="btn sm" style="margin-top:6px" onclick="TK.datKhe('${fk}')">Áp dụng khe cho cả ${tu}</button>`;
        return h; })() : '')
      + (bay ? `<div class="row" style="margin-top:8px"><button class="btn sm" onclick="TK.soKhoang('${key}',${i},1)">➕ Thêm khoang bên phải</button><button class="btn sm bad" onclick="TK.soKhoang('${key}',${i},-1)">➖ Bỏ khoang này</button></div>` : ''));
    setTimeout(() => { const el = $('tkKTv'); if (el) { el.focus(); el.select(); el.onkeydown = e => { if (e.key === 'Enter') TK.datKT(key, bay ? i : -1); }; } }, 50); },
  datKT(key, i) { const v = Math.round(toNum($('tkKTv') ? $('tkKTv').value : '')); dongModal();
    if (i === -2) { D.p = { ...D.p, [key]: '' }; if (key === 'bayW' && !String(D.p.upBayW || '').trim()) D.p.upBayW = ''; veBang(); return; }
    if (!(v > 0)) return;
    if (i < 0) { D.p = { ...D.p, [key]: v }; veBang(); return; }
    const a = khoangArr(key); a[i] = String(v);
    if (!a.some(x => x === '*')) { const j = i === a.length - 1 ? a.length - 2 : a.length - 1; if (j >= 0) a[j] = '*'; }
    D.p = { ...D.p, [key]: a.join(' ') }; veBang(); },
  datMat(fk, i, m) { dongModal(); const c = calc(D), b = c.boxes.find(q => q.fk === fk); if (!b) return; const a = matKhoang(c.t.sub, fk, b.ws.length, D.p); a[i] = m;
    if (m === 'nk' && !(+D.p.drawers > 0)) D.p.drawers = 2; D.p = { ...D.p, mat: { ...(D.p.mat || {}), [fk]: a } }; veBang(); toast('Khoang ' + (i + 1) + ': ' + MAT[m]); },
  datKH(fk, i) { const v = ($('tkKH') ? $('tkKH').value : '').trim().slice(0, 24); dongModal(); const kh = { ...(D.p.kh || {}) }, a = (kh[fk] || []).slice(); a[i] = v; kh[fk] = a; D.p = { ...D.p, kh }; veBang(); },
  datKhe(fk) { const g = id => { const x = toNum($(id) ? $(id).value : ''); return x === '' ? '' : x; }; const k = { t: g('tkKt'), b: g('tkKb'), g: g('tkKg') }; dongModal(); D.p = { ...D.p, khe: { ...(D.p.khe || {}), [fk]: k } }; veBang(); toast('Đã đổi khe cánh'); },
  xoayVan(n, w, h) { const k = n + '|' + w + '|' + h, x = { ...(D.p.vanXoay || {}) }; if (x[k]) delete x[k]; else x[k] = 1; D.p = { ...D.p, vanXoay: x }; veBang(); toast('Đã quay chiều vân: ' + n + ' ' + w + '×' + h); },
  tam(vi, si, sel) { const v = VP && VP.van[vi]; if (!v || !v.xep.sheets[si]) return; const s = v.xep.sheets[si];
    moModal(`<h2>${esc(v.mat)} ${fmt(v.t)} · Tấm ${si + 1}/${v.xep.sheets.length} <button class="ib x" onclick="dongModal()">✕</button></h2><div class="muted" style="margin-bottom:6px">Chạm vào chi tiết để xem vị trí và xoay. Số trong ô trắng là số tem. Sọc là chiều vân.</div><div style="overflow:auto;max-height:62vh;background:#fff;border-radius:8px">${svgTam(s, v.xep, { k: .3, click: 1, vi, si, sel }).replace(/width="[\d.]+" height="[\d.]+"/, 'width="100%"')}</div>
      <div class="row" style="margin-top:8px">${si > 0 ? `<button class="btn sm" onclick="TK.tam(${vi},${si - 1})">‹ Tấm trước</button>` : ''}${si < v.xep.sheets.length - 1 ? `<button class="btn sm" onclick="TK.tam(${vi},${si + 1})">Tấm sau ›</button>` : ''}</div><div id="tkCT"></div>`); },
  ct(vi, si, ui) { const v = VP.van[vi], u = v.xep.sheets[si].used[ui]; TK.tam(vi, si, ui); const el = $('tkCT'); if (!el) return;
    const w = Math.round(u.rot ? u.h : u.w), h = Math.round(u.rot ? u.w : u.h), kk = u.key.split('|').slice(1).join('|');
    el.innerHTML = `<div class="card" style="margin-top:8px"><b>#${ui + 1} · ${esc(u.name)}</b> ${fmt(u.ow)} × ${fmt(u.oh)}<div class="muted">Vị trí: <b style="color:#93c5fd">${esc(u.vt || '–')}</b>${u.code && u.code !== '?' ? ' · ' + esc(u.code) : ''}</div><div class="muted">Trên tấm: ngang ${fmt(w)} × dọc ${fmt(h)}${u.gr ? (u.nguoc ? ' · <span style="color:#ff8d8d">ngược vân</span>' : ' · đúng vân') : ' · không vân'}${u.tay ? ' · đã xoay tay' : ''}</div>
      <div class="row" style="margin-top:8px"><button class="btn pri" onclick="TK.xoayCT('${esc(kk).replace(/'/g, '')}',${u.rot ? 0 : 1},${vi},${si})">⟳ Xoay 90°</button>${u.tay ? `<button class="btn sm" onclick="TK.xoayCT('${esc(kk).replace(/'/g, '')}',-1,${vi},${si})">Để máy tự xếp</button>` : ''}</div></div>`; },
  xoayCT(kk, r, vi, si) { const x = { ...(D.p.xoayCT || {}) }; if (r < 0) delete x[kk]; else x[kk] = r; D.p = { ...D.p, xoayCT: x }; veBang(); toast(r < 0 ? 'Trả về tự xếp' : 'Đã xoay, sơ đồ xếp lại'); const v = VP && VP.van[vi]; if (v) TK.tam(vi, Math.min(si, v.xep.sheets.length - 1)); },
  datTB(i, v) { dongModal(); const c = calc(D), t = { ...(D.p.tb || {}) }; if (c.t.sub === 'lavabo' && !Object.keys(t).length) (c.dev || []).forEach(d => { const b = c.boxes.find(q => q.fk === 'L'); let x = b.x; b.ws.forEach((w, j) => { if (Math.abs(x - d.x) < 1) t[j] = d.t; x += w; }); }); t[i] = v; D.p = { ...D.p, tb: t }; veBang(); },
  soKhoang(key, i, d) { dongModal(); const a = khoangArr(key);
    if (d > 0) a.splice(i + 1, 0, '*'); else { if (a.length <= 1) { toast('Tủ phải còn ít nhất 1 khoang'); return; } a.splice(i, 1); if (!a.some(x => x === '*')) a[a.length - 1] = '*'; }
    { const c0 = calc(D), sub = c0.t.sub, fks = key === 'upBayW' ? ['U'] : (sub === 'tuao' || !String(D.p.upBayW || '').trim()) ? ['L', 'U'] : ['L'], mt = { ...(D.p.mat || {}) };
      fks.forEach(f => { const bx = c0.boxes.find(q => q.fk === f); if (!bx) return; const m = matKhoang(sub, f, bx.ws.length, D.p); if (d > 0) m.splice(i + 1, 0, sub === 'tuao' ? 'c1' : 'canh'); else m.splice(i, 1); mt[f] = m; }); const kh = { ...(D.p.kh || {}) }; fks.forEach(f => { if (!kh[f]) return; const k = kh[f].slice(); if (d > 0) k.splice(i + 1, 0, ''); else k.splice(i, 1); kh[f] = k; }); D.p.kh = kh;
      D.p.mat = mt; if (fks.includes('L') && D.p.tb) { const t = {}; Object.keys(D.p.tb).forEach(k => { const j = +k; if (d < 0 && j === i) return; t[j > i ? j + (d > 0 ? 1 : -1) : j] = D.p.tb[k]; }); D.p.tb = t; } }
    if (key === 'bayW') { const c0 = calc(D), b0 = c0.boxes.find(q => q.bk === 'bayW'); if (b0) { const NK = nkBays(c0.t.sub, b0.ws.length, D.p.drawerBays).filter(x => d > 0 || x !== i).map(x => x > i ? x + (d > 0 ? 1 : -1) : x); D.p.drawerBays = NK.length ? NK.map(x => x + 1).join(' ') : '-'; } }
    D.p = { ...D.p, [key]: a.join(' ') }; if (key === 'bayW') { D.p.bays = a.length; if (!String(D.p.upBayW || '').trim()) D.p.upBayW = ''; } veBang();
    toast(d > 0 ? 'Đã thêm khoang ' + (i + 2) + ', các khoang chưa nhập số tự chia lại' : 'Đã bớt khoang ' + (i + 1)); },
  datP(k, v) { if (k === 'material') matF = v; D.p = { ...D.p, [k]: v }; veBang(); },
  loc(x) { kindF = x; veBang(); },
  mau(id) { const cu = tpl(D.tpl).kind; D.tpl = id; const kd = tpl(id).kind; if (D.p.frameSides == null && ['swing', 'fix', 'awning', 'tilt', 'hopper'].includes(kd)) D.p = { ...D.p, frameSides: 4 }; if (kd === 'furn' && cu !== 'furn') for (const k of ['fW', 'fH', 'fD', 'fX', 'fY', 'fZ']) delete D.p[k]; if (id === 'lavabo' && !/^Nhựa/.test(D.p.vanLoai || '')) D.p = { ...D.p, vanLoai: 'Nhựa PVC Picomat', vanDay: 18, vanHau: 8 }; veBang(); },
  datZ(vao) { const c = calc(D); D.p = { ...D.p, fZ: vao && c.F ? -c.F.D : 0 }; veBang(); },
  xoay(k) { const p = { ...DEF, ...D.p }; D.p = k === 'frame' ? { ...D.p, frameFace: p.frameDepth, frameDepth: p.frameFace } : { ...D.p, leafFace: p.leafDepth, leafDepth: p.leafFace }; veBang(); },
  cong(t) { hetTuyen(); mTool = t; veDN(); }, hetTuyen() { hetTuyen(); veDN(); },
  hoanTac() { if (mRoute) { mRoute.pts.pop(); if (!mRoute.pts.length) { D.p.routes = D.p.routes.filter(r => r !== mRoute); mRoute = null; } } else if (mTool.startsWith('r:') && D.p.routes?.length) D.p.routes.pop(); else D.p.items?.pop(); veDN(); },
  dnCfg(k, v) { D.p[k] = v; veBang(); },
  dnCo(t, v) { v = timCo(MEPR[t], v); D.p.co = { ...(D.p.co || {}), [t]: v }; if (mRoute && mRoute.t === t) mRoute.d = v; veDN(); },
  dnCoI(t, v) { D.p.coMG = { ...(D.p.coMG || {}), [t]: v }; veDN(); },
  coTB(i, v) { const it = calc(D).items[i], o = it && D.p.items.find(x => x.x === it.x && x.y === it.y && x.t === it.t) || D.p.items[i]; if (o) o.s = v; veDN(); },
  coTuyen(i, v) { const r = calc(D).routes[i], o = r && D.p.routes.find(x => x.pts === r.pts) || D.p.routes[i]; if (o) o.d = timCo(MEPR[o.t], v); veDN(); },
  get D() { return D; },
  _docAnh: img => docAnhKichThuoc(img),
  chonFit,
  datFit(key, f) { D.p.fits = D.p.fits || {}; const j = (calc(D).joints || []).find(x => x.key === key); if (j && f === j.auto) delete D.p.fits[key]; else D.p.fits[key] = f; dongModal(); veDN(); },
  xoaTB(i) { D.p.items.splice(i, 1); veDN(); }, xoaTuyen(i) { if (D.p.routes[i] === mRoute) mRoute = null; D.p.routes.splice(i, 1); veDN(); },
  datLai() { D.pts = defPts(); veStage(); },
  async anhGhep() { const c = await anhGhep(D); if (c) c.toBlob(b => guiFile(b, (D.code || 'thiet-ke') + '-anh-ghep.jpg'), 'image/jpeg', .9); },
  doiTrang() { const ds = (CT.trang || []).map((p, i) => p.kind === 'mb' ? '' : `<div class="pg" onclick="TK.doiSang(${i})"><div class="im" style="${p.thumb ? 'background-image:url(' + p.thumb + ')' : ''}"></div><div class="nm">${esc(p.ten)}</div></div>`).join(''); moModal(`<h2>Đổi trang khảo sát <button class="ib x" onclick="dongModal()">✕</button></h2><div class="muted">Thiết kế giữ nguyên, chỉ lấy lại ảnh, rộng, cao và 4 góc.</div><div class="pages" style="margin-top:10px">${ds}</div>`); },
  async doiSang(i) { dongModal(); layTuTrang(D, CT.trang[i]); await taiAnhTK(D); veBang(); },
  nhanBan() { const n = JSON.parse(JSON.stringify(D)); n.id = null; n.code = ''; moTK(n); toast('Bản sao chưa lưu'); },
  xoa() { if (!confirm('Xóa thiết kế ' + D.code + '?')) return; CT.tk = (CT.tk || []).filter(x => x.id !== D.id); CT.sua = Date.now(); luu(); dongModal(); dongTK(); },
  cfg(k, v) { const cf = cauHinh(), d = { barLen: 6000, tamW: 1220, tamH: 2440 }; cf[k] = Math.max(0, +v || d[k] || 0); luu(); moCT(CT.id); },
  cfgS(k, v) { cauHinh()[k] = String(v || ''); luu(); },
  vt(k) { VT = k; moCT(CT.id); },
  xuatVan,
  xuatVT, xuatKinh
};
})();
