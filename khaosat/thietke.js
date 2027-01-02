// MachTech Khảo sát · phần Thiết kế (TK Cửa, TK Nội thất, TK Điện nước, Vật tư)
// Gắn vào màn công trình của app khảo sát, lấy ảnh và số đo từ các trang khảo sát. Không sửa phần khảo sát gốc.
(function () {
'use strict';
const { calc, pack, project, labels, soTem, LIB, DEF, FIN, MEPI, MEPR, MAUHT, MATPHONG, caoMB, LOPHT, lopTuyen, lopTB, FIT, FITHE, HE, tenFit, tenTuyen, coTuyen, ongLuon, NHOM, kt, CAY, FACES, makeCam, homMat, tpl } = TKC;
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
.vtSeg{overflow-x:auto;margin-bottom:10px;scrollbar-width:none}.vtSeg button{flex:1 0 auto;white-space:nowrap;padding:8px 10px;font-size:13px}.tkTabs{overflow-x:auto;margin-bottom:12px}.tkTabs button{flex:1 0 auto;white-space:nowrap;padding:8px 6px;font-size:13px}
.hsItem{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer}.hsItem input{width:20px;height:20px;flex:none;margin-top:2px}.hsItem small{display:block;color:var(--muted);font-size:12px}
.hsOpt{display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:10px;font-size:13.5px}.hsOpt label{display:flex;gap:6px;align-items:center}.hsOpt input{width:18px;height:18px}
.pycTbl td{vertical-align:top}.pycTbl td:first-child{width:28px;padding-right:0}.pycTbl input[type=checkbox]{width:20px;height:20px}.pycTbl input{padding:6px 8px;font-size:14px}.pycGc{width:100%;margin-top:4px;font-size:12.5px!important;padding:4px 8px!important;background:transparent!important}
.tkMini{background:#fff;display:grid;place-items:center}.tkMini svg{width:100%;height:100%}
#tkEd{position:fixed;inset:0;z-index:11;background:var(--bg);display:none;flex-direction:column}#tkEd.on{display:flex}
#tkEd header{position:static}#tkBody{flex:1;overflow:auto;padding:0 0 calc(env(safe-area-inset-bottom) + 20px)}
#tkStage{background:#000;display:grid;place-items:center;position:relative}#tkCv{display:block;touch-action:none;max-width:100%}
#tkPanel{padding:12px;max-width:900px;margin:0 auto}#tkView{padding:12px 12px 0;max-width:900px;margin:0 auto}#tkView:empty{display:none}
@media (min-width:820px){#tkBody{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(360px,1fr);overflow:hidden;padding:0}#tkV{overflow:auto;min-height:0;border-right:1px solid var(--line);padding-bottom:16px}#tkPanel{overflow:auto;min-height:0;max-width:none;margin:0;width:100%;padding-bottom:calc(env(safe-area-inset-bottom) + 20px)}#tkView{max-width:none}}
.tkChips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.tkChips button{border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:6px;padding:7px 12px;font-size:13px;cursor:pointer}
.tkChips button.act{background:var(--acc);color:#111;border-color:var(--acc)}
.tkLib{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:6px}.tkLib button{background:var(--card2);border:1px solid var(--line);color:var(--fg);border-radius:12px;padding:6px;font-size:12px;cursor:pointer;line-height:1.25}
.tkLib button.act{border-color:var(--acc);box-shadow:0 0 0 2px var(--acc)}.tkLib svg{width:100%;height:64px;background:#fff;border-radius:8px;display:block;margin-bottom:4px}
.tk2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 10px}
#tk3Tool{display:none;position:absolute;left:8px;right:8px;bottom:50px;max-height:none;min-height:0;z-index:3;background:rgba(20,26,34,.9);--ink:#fff;--line:#4a5560}#tk3Lop{display:none;position:absolute;left:10px;right:10px;top:calc(env(safe-area-inset-top) + 52px);gap:5px;flex-wrap:wrap;z-index:3}#tk3Lop button,#tk3Lop select{border:1px solid #4a5560;background:rgba(20,26,34,.88);color:#fff;border-radius:9px;padding:6px 10px;font-size:13px}#tk3Lop select{width:auto;flex:none}#tk3Lop button.act{background:var(--acc);color:#111;border-color:var(--acc)}
#tk3Sel{display:none;position:absolute;left:10px;right:10px;bottom:110px;max-height:38vh;overflow-y:auto;background:rgba(20,26,34,.94);color:#fff;border-radius:14px;padding:10px 12px;font-size:13px;z-index:3}#tk3Sel .muted{color:#a9b4bd}
#tk3Lab{position:absolute;inset:0;pointer-events:none;overflow:hidden}#tk3Lab span{position:absolute;transform:translate(-50%,-50%);min-width:22px;height:22px;padding:0 4px;border-radius:11px;background:#ffd84d;color:#111;border:1.5px solid #222;font:700 11px/19px Arial;text-align:center}#tk3Lab span.k{background:#e0f2fb}
.tkElev{background:#fff;border-radius:12px;margin-top:10px}.tkElev svg{width:100%;max-height:420px;display:block}
.dnWrap{display:flex;gap:8px;align-items:stretch;margin-top:10px}.dnWrap .tkElev{flex:1;margin:0;min-width:0;display:flex;align-items:center}.dnWrap .tkElev svg{max-height:72vh}
.dnBar{width:46px;flex:none;display:flex;flex-direction:column;gap:5px;max-height:72vh;min-height:300px;overflow-y:auto;background:var(--card2);border-radius:12px;padding:5px}.dnBar button{width:36px;min-height:36px;border-radius:9px;border:1px solid var(--line);background:transparent;color:var(--ink,#fff);font-size:17px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px;flex:none}.dnBar button.act{background:var(--acc);border-color:var(--acc);color:#111}.dnBar hr{border:0;border-top:1px solid var(--line);margin:2px 0;width:100%}
.dnWrap{flex-direction:column}.dnWrap .dnBar{flex-wrap:wrap;overflow:visible;justify-content:flex-start}.dnWrap .tkElev svg{max-height:62vh}
.dnBar{width:auto;max-height:none;min-height:0;flex-direction:row;overflow-x:auto;overflow-y:hidden;align-items:center;scrollbar-width:none}.dnBar::-webkit-scrollbar{display:none}.dnBar button{width:auto;min-width:40px;height:44px}.dnBar hr{width:1px;height:30px;border-top:0;border-left:1px solid var(--line);margin:0 2px;flex:none}.dnBar .dot{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;color:#fff;font:700 9px Arial;font-style:normal}.dnBar .ln{display:block;width:24px;height:4px;border-radius:2px}.dnBar small{font-size:9px;line-height:1;margin-top:2px}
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
#tkSheet img{max-width:100%;display:block;margin:0 auto}#tkSheet .dvHd{position:absolute;top:9px;left:44px;right:44px;height:26px;display:flex;gap:8px;align-items:center;border-bottom:1px solid #bbb;font-size:10.5px;line-height:1.2;color:#333}#tkSheet .dvHd.a{position:static;margin:-28px 0 10px;padding-bottom:4px}#tkSheet .dvHd img{height:22px;width:auto;margin:0;flex:none}#tkSheet .dvHd span{display:block;color:#666;font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tkSheet .dvHd div{min-width:0}#tkSheet .ft{position:absolute;bottom:24px;left:44px;right:44px;font-size:11px;color:#555;display:flex;justify-content:space-between}`;
document.head.appendChild(css);
document.body.insertAdjacentHTML('beforeend', `
<div id="tkEd"><header><button class="ib" onclick="TK.dong()">‹</button><div class="title" id="tkTtl">Thiết kế</div><button class="btn sm pri" onclick="TK.luu()">💾 Lưu</button></header><div class="rib" id="tkRib"></div>
 <div id="tkBody"><div id="tkV"><div id="tkStage"><canvas id="tkCv"></canvas></div><div id="tkView"></div></div><div id="tkPanel"></div></div></div>
<div id="tk3"><div class="bar"><button class="btn" onclick="TK.dong3D()">✕</button><span style="flex:1"></span><button class="btn act" id="tk3A" onclick="TK.no3D(0)">Lắp</button><button class="btn" id="tk3X" onclick="TK.no3D(1)">Tách rời</button><button class="btn" id="tk3N" onclick="TK.nhan3D()">🏷</button><button class="btn" id="tk3M" onclick="TK.mau3D()">🎨</button><button class="btn" onclick="TK.goc3D()">⤢</button><button class="btn" onclick="TK.anh3D()">🖼</button></div><div id="tk3Box" style="position:absolute;inset:0"></div><div id="tk3Lab"></div><div id="tk3Sel"></div><div class="dnBar" id="tk3Tool"></div><div id="tk3Lop"></div><div class="leg" id="tk3Leg"></div></div>
<div id="tkSheet" aria-hidden="true"></div><input type="file" id="tkFile" accept="image/*" hidden><input type="file" id="tkDxf" accept=".dxf,.DXF,application/dxf,image/vnd.dxf" hidden>`);

// ---------------------------------------------------------------- gắn vào màn công trình
const _moCT = window.moCT;
window.moCT = function (id) {
  if (TABCT !== id) { TAB = 'ks'; TABCT = id; }
  _moCT(id);
  if (!CT) return;
  if (TAB === 'ks') $('home').insertAdjacentHTML('afterbegin', thanhTab());
  else $('home').innerHTML = thanhTab() + (TAB === 'vt' ? vatTuHtml() : TAB === 'hs' ? hsGiaoDien() : dsHtml(TAB));
};
function thanhTab() {
  return '<nav class="modNav">' + [['ks', '📷', 'Khảo sát'], ['cua', '🚪', 'Cửa'], ['nt', '🛋', 'Nội thất'], ['dn', '💡', 'Điện nước'], ['vt', '📦', 'Vật tư'], ['hs', '📤', 'Hồ sơ']].map(([k, ic, l]) => `<button class="${TAB === k ? 'act' : ''}" onclick="TK.tab('${k}')">${ic}<span>${l}</span></button>`).join('') + '</nav>';
}
function dsHtml(k) {
  const L = (CT.tk || []).filter(d => kindOf(d) === k);
  let h = `<div class="rib inl">${nutR('＋', 'Thiết kế ' + KTEN[k], `TK.moi('${k}')`, 'pri')}${SEP}${nutR('📦', 'Vật tư', "TK.tab('vt')")}</div><div class="sechd">Thiết kế ${KTEN[k]} <b>${L.length}</b></div>`;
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
    for (const f of b.fronts) { const g = Math.max(3, sw * .8), x = f.x + g, y = Y(f.y, f.h) + g, w = f.w - 2 * g, h = f.h - 2 * g;
      if (f.type === 'open') { s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000" fill-opacity=".28"/>`; continue; }
      if (f.type === 'cnc') { const hs = f.hole || 80, st = hs * 1.7; let q = ''; for (let yy = y + st / 2; yy < y + h - hs / 2; yy += st) for (let xx = x + st / 2; xx < x + w - hs / 2; xx += st) q += `M${xx} ${yy - hs / 2}L${xx + hs / 2} ${yy}L${xx} ${yy + hs / 2}L${xx - hs / 2} ${yy}Z`; s += `<path d="${q}" fill="#000" fill-opacity=".55"/>`; continue; }
      s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${col}" stroke="${ink}" stroke-width="${sw * .7}"/>`;
      if (f.type === 'door' && f.hinge) { const xh = f.hinge === 'L' ? x : x + w, xo = f.hinge === 'L' ? x + w : x; s += `<polyline points="${xo},${y} ${xh},${y + h / 2} ${xo},${y + h}" fill="none" stroke="${ink}" stroke-opacity=".35" stroke-width="${sw * .6}" stroke-dasharray="${sw * 5} ${sw * 4}"/>`; const hx = f.hinge === 'L' ? x + w - Math.min(60, w * .12) : x + Math.min(60, w * .12) - sw * 3; s += `<rect x="${hx}" y="${y + h * .45}" width="${sw * 3}" height="${Math.min(220, h * .12)}" fill="#333"/>`; }
      if (f.type === 'drawer') s += `<rect x="${x + w * .35}" y="${y + Math.min(40, h * .2)}" width="${w * .3}" height="${sw * 3}" fill="#333"/>`;
      if (f.type === 'slide') s += `<path d="M${x + w / 2 - Math.min(w * .18, M * .05)} ${y + h / 2}H${x + w / 2 + Math.min(w * .18, M * .05)}" stroke="#ff6f59" stroke-width="${sw * 1.3}"/>`;
    }
  }
  if (!o.mini && c.F) s += kichThuoc(W, H, pad, sw, ink, M, c.F);
  return s + '</svg>';
}
// ký hiệu minh họa thiết bị (lưới 24 × 24, C = màu thiết bị)
const KH = {
  oc: '<rect x="4" y="6.5" width="16" height="11" rx="3"/><circle cx="8.7" cy="12" r="2.9"/><circle cx="15.3" cy="12" r="2.9"/><circle cx="7.7" cy="12" r=".8" fill="C" stroke="none"/><circle cx="9.7" cy="12" r=".8" fill="C" stroke="none"/><circle cx="14.3" cy="12" r=".8" fill="C" stroke="none"/><circle cx="16.3" cy="12" r=".8" fill="C" stroke="none"/>',
  ct: '<rect x="5.5" y="4" width="13" height="16" rx="2.5"/><rect x="8.5" y="7" width="7" height="10" rx="1.2"/><path d="M9.6 8.1h4.8v3.9H9.6z" fill="C" stroke="none"/>',
  den: '<path d="M9.2 15.6C7.4 14.4 6.3 12.6 6.3 10.5a5.7 5.7 0 0 1 11.4 0c0 2.1-1.1 3.9-2.9 5.1v1.6H9.2z"/><path d="M9.6 19.3h4.8M10.6 21.2h2.8M12 2.2v1.2"/>',
  mang: '<path d="M5 5.5h14v9.5h-3.2v3.2H8.2V15H5z"/><path d="M8.6 5.5v3.2M10.8 5.5v3.2M13.2 5.5v3.2M15.4 5.5v3.2"/>',
  dh: '<rect x="3.5" y="5" width="17" height="8" rx="2"/><path d="M6 10.4h12"/><path d="M7.5 15.5c0 1.4 1 1.6 1 3M12 15.5c0 1.4 1 1.6 1 3M16.5 15.5c0 1.4 1 1.6 1 3"/>',
  nl: '<path d="M4.5 9.5h8.5a3 3 0 0 1 3 3v1.3"/><path d="M4.5 7v5.2M9.6 9.5V6.6M7.4 6.4h4.4"/><path d="M16 15.8c-1 1.4-1.6 2.3-1.6 3.1a1.6 1.6 0 0 0 3.2 0c0-.8-.6-1.7-1.6-3.1z" fill="C" stroke="none"/>',
  th: '<circle cx="12" cy="12" r="7.2"/><path d="M8.2 9.3h7.6M7.2 12h9.6M8.2 14.7h7.6"/>',
  mgc: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M7 7.8h10M7 10.6h10M7 13.4h10M7 16.2h10"/>',
  mgh: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 4l16 16M20 4L4 20"/>',
  sp: '<path d="M12 3.5v6M8.3 9.5h7.4"/><circle cx="12" cy="12.4" r="1.7"/><path d="M12 15.4v2.6M9 14.8l-2.1 2.6M15 14.8l2.1 2.6M7.2 12.6l-2.6 1M16.8 12.6l2.6 1"/>',
  tcc: '<rect x="4.5" y="3.5" width="15" height="17" rx="1.5"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.7"/>',
  tdien: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M13.2 6.3 9.4 12.7h3.1l-1.6 5.3 4.3-7.2h-3.2z" fill="C" stroke="none"/>'
};
KH.nn = KH.nl;
function oKH(t, x, y, s) { const it = MEPI[t], col = it ? it.col : '#666', inner = (KH[t] || `<text x="12" y="15.5" font-size="9" font-family="Arial" font-weight="700" text-anchor="middle" fill="C" stroke="none">${it ? esc(it.s) : '?'}</text>`).replace(/"C"/g, `"${col}"`);
  return `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})"><rect x="1" y="1" width="22" height="22" rx="5" fill="#fff" stroke="${col}" stroke-width="1.8"/><g fill="none" stroke="${col}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${inner}</g></g>`; }
const svgKH = (t, px) => `<svg viewBox="0 0 24 24" width="${px}" height="${px}" style="display:block">${oKH(t, 12, 12, 24)}</svg>`;
const ANH_KH = {};
function anhKH(t) { if (!ANH_KH[t]) { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96">${oKH(t, 12, 12, 24)}</svg>`); ANH_KH[t] = im; } return ANH_KH[t]; }
// bán kính chạm của thiết bị trên mặt vẽ (theo cỡ ký hiệu)
Object.keys(MEPI).forEach(t => anhKH(t));
let selTB = null;
const rTB = () => Math.max(D.W || 0, D.H || 0) / 38 * 1.55;
function mepSvg(d, c, o = {}) {
  const W = c.W, H = c.H, M = Math.max(W, H), pad = o.mini ? 40 : M * .1, sw = o.mini ? 14 : M / 450, ink = o.ink || '#1d2b28', r = o.mini ? M / 22 : M / 38;
  let s = `<svg viewBox="${-pad} ${-pad} ${W + pad * 2.2} ${H + pad * 2.3}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${W}" height="${H}" fill="#e9e5dd" stroke="${ink}" stroke-width="${sw}"/><line x1="${-pad * .3}" y1="${H}" x2="${W + pad * .3}" y2="${H}" stroke="${ink}" stroke-width="${sw * 1.4}"/>`;
  if (d.p && d.p.plan && NEN[d.p.plan.nenId]) { const np = nenPath(NEN[d.p.plan.nenId], d.p.plan.lop); s += `<g transform="translate(0 ${H})"><path d="${np.khac}" fill="none" stroke="#9a948a" stroke-width="${sw * .6}"/><path d="${np.tuong}" fill="none" stroke="#2b2b2b" stroke-width="${sw * 1.6}"/></g>`; }
  else if (d.p && d.p.plan && !o.mini) taiNen(d.p.plan.nenId).then(n => { if (n && D === d) veDN(); });
  if (o.grid && !o.mini && !(d.p && d.p.plan)) { const g = o.grid; let gl = ''; for (let x = g; x < W; x += g) gl += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${x % 500 ? '#d9d3c8' : '#c4bcae'}" stroke-width="${sw * (x % 500 ? .35 : .6)}"/>`; for (let y = g; y < H; y += g) gl += `<line x1="0" y1="${H - y}" x2="${W}" y2="${H - y}" stroke="${y % 500 ? '#d9d3c8' : '#c4bcae'}" stroke-width="${sw * (y % 500 ? .35 : .6)}"/>`; s += gl; }
  const noiDung = c2 => { let s = '';
    const ch = o.chon && c2.routes.find(x => x.pts === o.chon.pts); if (ch) { const pp = ch.pts.map(p => p[0] + ',' + (H - p[1])).join(' '), wk = ['gv', 'mc'].includes(MEPR[ch.t].k) ? kt(ch.d).w : MEPR[ch.t].k === 'gt' ? ch.d : 0; s += `<polyline points="${pp}" fill="none" stroke="#2f80ff" stroke-opacity=".45" stroke-width="${wk + sw * 9}" stroke-linejoin="round" stroke-linecap="round"/>`;
      for (let j = 1; j < ch.pts.length; j++) { const a = ch.pts[j - 1], b = ch.pts[j], mx = (a[0] + b[0]) / 2, my = H - (a[1] + b[1]) / 2, L = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])); s += `<rect x="${mx - r * 1.5}" y="${my - r * 1.35}" width="${r * 3}" height="${r * .95}" rx="${r * .2}" fill="#2f80ff"/><text x="${mx}" y="${my - r * .6}" font-size="${r * .7}" font-family="Arial" font-weight="700" text-anchor="middle" fill="#fff">${fmt(L)}</text>`; } }
  for (const rt of c2.routes.filter(x => ['gv', 'gt', 'mc'].includes(MEPR[x.t].k))) { const w = MEPR[rt.t].k === 'gv' || MEPR[rt.t].k === 'mc' ? kt(rt.d).w : rt.d, pp = rt.pts.map(p => p[0] + ',' + (H - p[1])).join(' '), jn = MEPR[rt.t].k === 'gt' ? 'round' : 'miter';
    s += `<polyline points="${pp}" fill="none" stroke="${MEPR[rt.t].col}" stroke-width="${w + sw * 2.4}" stroke-linejoin="${jn}"/><polyline points="${pp}" fill="none" stroke="${rt.t === 'gvh' ? '#d8f1da' : MEPR[rt.t].k === 'mc' ? '#d6f0f2' : MEPR[rt.t].k === 'gt' ? '#d6e7ed' : '#cfdfe6'}" stroke-width="${w}" stroke-linejoin="${jn}"/><polyline points="${pp}" fill="none" stroke="#3f6f80" stroke-width="${sw * .7}" stroke-dasharray="${sw * 10} ${sw * 4} ${sw * 2} ${sw * 4}"/>`;
    if (!o.mini) { const a = rt.pts[0], b = rt.pts[1], mx = (a[0] + b[0]) / 2, my = H - (a[1] + b[1]) / 2, ng = Math.abs(a[1] - b[1]) < 1; s += ng ? `<text x="${mx}" y="${my + w / 2 + r * 1.1}" font-size="${r * .8}" font-family="Arial" text-anchor="middle" fill="#2d5563">${esc(nhanCo(rt.t, rt.d))}</text>` : `<text x="${mx + w / 2 + r * .9}" y="${my}" font-size="${r * .8}" font-family="Arial" text-anchor="middle" fill="#2d5563" transform="rotate(-90 ${mx + w / 2 + r * .9} ${my})">${esc(nhanCo(rt.t, rt.d))}</text>`; } }
  for (const rt of c2.routes.filter(x => !['gv', 'gt', 'mc'].includes(MEPR[x.t].k))) s += `<polyline points="${rt.pts.map(p => p[0] + ',' + (H - p[1])).join(' ')}" fill="none" stroke="${MEPR[rt.t].col}" stroke-width="${sw * (MEPR[rt.t].k === 'pvc' ? 1.6 + (rt.d || 60) / 40 : MEPR[rt.t].k === 'ppr' ? 1.6 + (rt.d || 20) / 20 : 2.2)}" stroke-linejoin="round" ${rt.t.startsWith('d') || rt.t === 'lan' ? `stroke-dasharray="${sw * 8} ${sw * 5}"` : ''}/>`;
  if (!o.mini) for (const j of (c2.joints || [])) { if (j.fit === 'none') continue; const q = r * .62; s += `<rect x="${j.x - q}" y="${H - j.y - q}" width="${q * 2}" height="${q * 2}" rx="${q * .3}" fill="#fff" stroke="${MEPR[j.t].col}" stroke-width="${sw * 1.4}"/><text x="${j.x}" y="${H - j.y + q * .45}" font-size="${q * 1.25}" font-family="Arial" font-weight="700" text-anchor="middle" fill="${MEPR[j.t].col}">${FIT[j.fit].s}</text>`; }
  for (const i of c2.items.filter(x => MEPI[x.t].gio)) { const z = kt(i.s), x0 = i.x - z.w / 2, y0 = H - i.y - z.h / 2; let sl = ''; for (let k = 1; k < 6; k++) sl += `<line x1="${x0 + 25}" y1="${y0 + z.h * k / 6}" x2="${x0 + z.w - 25}" y2="${y0 + z.h * k / 6}" stroke="#5f7f8c" stroke-width="${sw * .8}"/>`;
    s += `<rect x="${x0}" y="${y0}" width="${z.w}" height="${z.h}" fill="#eef3f5" stroke="${MEPI[i.t].col}" stroke-width="${sw * 2}"/>${sl}`; }
  for (const i of c2.items) { const tc = o.chonTB, ch = tc && tc.t === i.t && +tc.x === +i.x && +tc.y === +i.y; if (ch) s += `<circle cx="${i.x}" cy="${H - i.y}" r="${r * 2.1}" fill="none" stroke="#3d8bfd" stroke-width="${sw * 2.2}"/>`; s += oKH(i.t, i.x, H - i.y, r * 2.9); if (!o.mini) s += `<text x="${i.x + r * 1.6}" y="${H - i.y - r * 1.1}" font-size="${r * .75}" font-family="Arial" fill="${ink}">${i.no}</text>`; }
  return s; };
  const hien = o.hien || null, lop = o.lop || null;
  if (!hien && !lop) s += noiDung(c);
  else { const vis = l => !hien || hien[l] !== false, sub = f => ({ ...c, routes: c.routes.filter(x => f(lopTuyen(x.t))), items: c.items.filter(x => f(lopTB(x.t))), joints: (c.joints || []).filter(x => f(lopTuyen(x.t))) });
    s += `<g opacity=".25">${noiDung(sub(l => vis(l) && lop && l !== lop))}</g>` + noiDung(sub(l => vis(l) && (!lop || l === lop))); }
  if (mRoute && d === D && mRoute.pts.length === 1) s += `<circle cx="${mRoute.pts[0][0]}" cy="${H - mRoute.pts[0][1]}" r="${r * .5}" fill="${MEPR[mRoute.t].col}"/>`;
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
    for (const i of c.items) { const [a, b] = q(i.x, i.y), it = MEPI[i.t], r = 11 * sc, im = anhKH(i.t); if (im.complete && im.naturalWidth) { ctx.drawImage(im, a - r * 1.25, b - r * 1.25, r * 2.5, r * 2.5); continue; } ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fillStyle = it.col; ctx.fill(); ctx.lineWidth = 2 * sc; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = `700 ${r * .85}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.s, a, b + 1); }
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
  if (!IMGT || (D.p && D.p.plan) || (D.p && D.p.room && (D.p.mat || 'A') !== 'A')) { st.style.display = 'none'; return; } st.style.display = '';
  const maxW = st.clientWidth || innerWidth, maxH = innerHeight * .55, k = Math.min(maxW / IMGT.naturalWidth, maxH / IMGT.naturalHeight), w = IMGT.naturalWidth * k, h = IMGT.naturalHeight * k, r = devicePixelRatio || 1;
  cvT.width = w * r; cvT.height = h * r; cvT.style.width = w + 'px'; cvT.style.height = h + 'px'; gT.setTransform(r, 0, 0, r, 0, 0); gT.drawImage(IMGT, 0, 0, w, h);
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
  D = JSON.parse(JSON.stringify(d)); if (!D.p) D.p = {}; if (!D.pts) D.pts = defPts(); mRoute = null; selT = null;
  if (kindOf(D) === 'cua') matF = D.p.material || 'Sắt hộp';
  $('tkEd').classList.add('on'); $('hdr').style.display = 'none'; $('home').style.display = 'none';
  $('tkTtl').innerHTML = esc((D.id ? D.code : 'Thiết kế ' + KTEN[kindOf(D)] + ' mới')) + '<small>' + esc(trangCua(D)?.ten || 'Không dùng ảnh') + '</small>';
  await taiAnhTK(D); veBang(); $('tkBody').scrollTop = 0;
}
function dongTK() {
  $('tkEd').classList.remove('on'); $('hdr').style.display = ''; $('home').style.display = '';
  if (IMGT) { URL.revokeObjectURL(IMGT.src); IMGT = null; } D = null; moCT(CT.id);
}
const SEC = {};
function the(t, h) { return `<details class="card sec" data-k="${esc(t)}" ${SEC[t] ? '' : 'open'} ontoggle="TK.sec(this)"><summary><h2>${t}</h2></summary>${h}</details>`; }
function veBang() {
  const k = kindOf(D), pg = trangCua(D), L = soDoTrang(pg);
  let h = '', view = '';
  if (IMGT) view += '<div class="muted" style="margin-bottom:10px">Kéo 4 điểm vàng tới 4 góc ô: 1 trên trái, 2 trên phải, 3 dưới trái, 4 dưới phải.' + (k === 'dn' ? ' Chạm chỗ khác trên ảnh để đặt thiết bị.' : '') + '</div>';
  let so = `<div class="tk2"><div><label class="f">Rộng ô (mm)</label><input type="number" inputmode="numeric" id="tk_W" value="${D.W || ''}"></div><div><label class="f">Cao ô (mm)</label><input type="number" inputmode="numeric" id="tk_H" value="${D.H || ''}"></div>
   <div><label class="f">Mã</label><input type="text" id="tk_code" value="${esc(D.code || '')}" placeholder="${k === 'cua' ? 'D01' : k === 'nt' ? 'T01' : 'DN01'}"></div><div><label class="f">${k === 'dn' ? 'Hao hụt (%)' : 'Số bộ'}</label><input type="number" inputmode="numeric" id="tk_${k === 'dn' ? 'waste' : 'sets'}" value="${k === 'dn' ? (D.p.waste ?? 10) : (D.sets || 1)}"></div></div>
   <label class="f">Vị trí</label><input type="text" id="tk_loc" value="${esc(D.loc || '')}">`;
  if (L.length) so += '<label class="f">Lấy từ số đo của trang “' + esc(pg.ten) + '”</label>' + L.map((x, i) => `<div class="row" style="justify-content:space-between;padding:4px 0;border-bottom:1px solid var(--line)"><span>${esc(x.s.name || '')} <b>${fmt(x.s.val)}</b> <span class="muted">${x.ngang ? 'ngang' : x.doc ? 'đứng' : 'xiên'}</span></span><span class="row"><button class="btn sm" onclick="TK.gan('W',${x.s.val})">Rộng</button><button class="btn sm" onclick="TK.gan('H',${x.s.val})">Cao</button>${D.tpl && tpl(D.tpl).kind === 'combo' ? `<button class="btn sm" onclick="TK.ganP('doorW',${x.s.val})">Ô đi</button><button class="btn sm" onclick="TK.ganP('winH',${x.s.val})">Cao ô bên</button>` : ''}</span></div>`).join('') + '<button class="btn sm" style="margin-top:8px" onclick="TK.layLai()">↺ Lấy lại rộng, cao và 4 góc từ trang</button>';
  else if (pg) so += '<div class="muted" style="margin-top:8px">Trang này chưa có nét kích thước nào có số đo. Nhập tay, hoặc quay lại trang khảo sát để đo.</div>';
  h += the('📏 Số đo', so);
  if (k === 'dn') { const [v2, p2] = bangDN(); view += v2; h += p2; } else { view += `<div class="card"><h2>📐 Bản vẽ · kết quả</h2><div class="tkBig" id="tkQuick"></div><div class="tkWarn" id="tkWarn"></div><div class="tkElev" id="tkElev"></div></div>`; h += bangMau(); } h += (k === 'nt' ? '<div class="card"><h2>🪵 Ván · nẹp chỉ · phụ kiện</h2><div id="tkVan"></div></div>' : '');
  $('tkView').innerHTML = view; $('tkPanel').innerHTML = h; ribTK(); ganNhap(); veKQ();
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
    + (k === 'nt' ? '<div class="tkChips">' + ['MDF chống ẩm phủ melamine', 'MFC phủ melamine', 'Plywood phủ laminate', 'Gỗ tự nhiên'].map(x => chip('vanLoai', x, x)).join('') + '</div><div class="tkChips">' + [15, 17, 18, 25].map(x => chip('vanDay', x, 'Ván ' + x + ' mm')).join('') + [3, 5, 8].map(x => chip('vanHau', x, 'Hậu ' + x)).join('') + '</div>' : '');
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
    dir += '<label class="f">Bố trí trong ô</label><div class="tk2">' + inp('fW', 'Rộng đồ', '= rộng ô') + (t.sub === 'bep' ? '' : inp('fH', 'Cao đồ', t.sub === 'ketv' ? '450' : '= cao ô')) + inp('fD', t.sub.startsWith('vach') ? 'Dày' : 'Sâu', { tuao: '600', bep: '580', ketv: '400', kesach: '300', vachlam: '40', vachcnc: '18' }[t.sub]) + inp('fX', 'Cách mép trái', '0') + (t.sub === 'bep' ? '' : inp('fY', 'Cách sàn', t.sub === 'ketv' ? '200' : '0')) + inp('fZ', 'Nhô ra (+) / lùi (−)', '0');
    if (t.sub === 'tuao') dir += inp('bays', 'Số khoang', 'tự chia') + inp('topH', 'Tủ trên cao', 'tự tính') + inp('drawers', 'Ngăn kéo', '2');
    if (t.sub === 'bep') dir += inp('bays', 'Số module', 'tự chia') + inp('drawers', 'Ngăn kéo', '2') + inp('lowH', 'Cao tủ dưới', '810') + inp('upY', 'Đáy tủ trên', '1450') + inp('upH', 'Cao tủ trên', '700');
    if (t.sub === 'kesach') dir += inp('kRows', 'Số tầng', 'tự chia') + inp('kCols', 'Số cột', 'tự chia') + inp('doorRows', 'Tầng có cánh', '0');
    if (t.sub === 'vachlam') dir += inp('slatW', 'Bản lam', '40') + inp('slatGap', 'Khe lam', '40');
    if (t.sub === 'vachcnc') dir += inp('cncHole', 'Cỡ lỗ', '80');
    const c = calc(D); dir += `</div><div class="tkChips"><span class="muted" style="align-self:center;width:62px">Đặt</span><button class="${+p.fZ === 0 ? 'act' : ''}" onclick="TK.datZ(0)">Sát mặt ô</button><button class="${c.F && +p.fZ === -c.F.D ? 'act' : ''}" onclick="TK.datZ(1)">Âm vào trong ô</button></div>`;
    if (t.sub === 'tuao') dir += `<div class="tkChips"><span class="muted" style="align-self:center;width:62px">Cánh</span>${chip('doorType', 'mo', 'Mở quay')}${chip('doorType', 'lua', 'Lùa')}</div>`; }
  h = the(k === 'cua' ? '🚪 Mẫu cửa' : '🛋 Mẫu nội thất', h + dir);
  if (k === 'cua') h += `<div class="card"><details><summary style="font-weight:600;cursor:pointer">⚙ Thông số khung, khe, kính, nẹp</summary><div class="row" style="margin:8px 0"><button class="btn sm" onclick="TK.xoay('frame')">Xoay tiết diện khung bao</button><button class="btn sm" onclick="TK.xoay('leaf')">Xoay tiết diện cánh</button></div><div class="tk2">${thongSo()}</div></details></div>`;
  return h;
}
const PARAMS = [['color', 'Màu', ''], ['frameSides', 'Khung bao', [[3, '3 cạnh'], [4, '4 cạnh']]], ['frameJoint', 'Góc khung bao', [[90, 'Thẳng 90°'], [45, 'Ghép 45°']]], ['frameFace', 'Khung: mặt', 'n'], ['frameDepth', 'Khung: sâu', 'n'], ['leafFace', 'Cánh: mặt', 'n'], ['leafDepth', 'Cánh: sâu', 'n'], ['leafJoint', 'Góc cánh', [[45, 'Ghép 45°'], [90, 'Thẳng 90°']]],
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
    else if (id.startsWith('tp_')) { const key = id.slice(3), def = DEF[key]; let v = el.type === 'checkbox' ? (el.checked ? 1 : 0) : el.value; if (el.type !== 'checkbox' && typeof def === 'number') { const n = toNum(v); v = n === '' ? def : n; } D.p = { ...D.p, [key]: v }; }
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
  if ($('tkElev')) $('tkElev').innerHTML = elevSvg(D, c, {});
  veStage();
}
// ---- điện nước
function bangDN() {
  const p = D.p, g = p.grid ?? 100, rm = p.room, mat = p.mat || 'A';
  const P = p.plan, nn = P && NEN[P.nenId];
  let h = P ? the('🗺 Mặt bằng DXF', `<div class="muted">File <b>${esc(P.ten)}</b> · ${fmt(P.L)} × ${fmt(P.S)} mm. Chọn loại ống ở thanh bên phải, <b>chạm điểm đầu rồi kéo tới điểm cuối và thả</b> (hoặc chạm tiếp từng điểm). Hai ngón để phóng to, kéo khung nhìn. Tuyến chạm thiết bị sẽ tự có ống đứng lên, xuống tới thiết bị.</div>
    <div class="tk2" style="margin-top:6px"><div><label class="f">Cao trần (mm)</label><input type="number" value="${P.H}" onchange="TK.caoMB(this.value)"></div></div>
    ${nn ? `<label class="f">Lớp dựng thành tường 3D</label><div class="tkChips">${nn.layers.map((n, i) => [n, nn.dem ? nn.dem[i] : 0]).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([n, c2]) => `<button class="${P.lop.includes(n) ? 'act' : ''}" onclick="TK.lopMB('${esc(n).replace(/'/g, "\\'")}')">${esc(n)} <small>${c2}</small></button>`).join('')}</div>` : '<div class="muted">Đang tải bản vẽ…</div>'}
    <div class="row" style="margin-top:6px"><button class="btn pri" onclick="TK.mo3D()">🧊 Thiết kế 3D</button><button class="btn sm" onclick="TK.moMB()">📂 Mở file khác</button><button class="btn sm" onclick="TK.boMB()">Bỏ mặt bằng</button></div>`) : the('🏠 Phòng', rm ? `<div class="tkChips">${Object.keys(MATPHONG).map(k => `<button class="${mat === k ? 'act' : ''}" onclick="TK.doiMat('${k}')">${k === 'T' ? 'Trần' : 'Tường ' + k}</button>`).join('')}</div>
    <div class="tk2"><div><label class="f">Dài phòng (tường A, C)</label><input type="number" value="${rm.L}" onchange="TK.phong('L',this.value)"></div><div><label class="f">Sâu phòng (tường B, D)</label><input type="number" value="${rm.S}" onchange="TK.phong('S',this.value)"></div><div><label class="f">Cao trần</label><input type="number" value="${rm.H}" onchange="TK.phong('H',this.value)"></div></div>
    <div class="muted" style="margin-top:6px">Đang vẽ: <b>${MATPHONG[mat].n}</b>. A là tường trước mặt khi đứng trong phòng, B bên phải, C phía sau, D bên trái. Trần vẽ nhìn từ dưới lên, mép dưới hình là tường A. Tuyến kéo tới mép trên tường hoặc mép trần sẽ tự nối sang mặt bên cạnh (tự thêm cút).</div>
    <div class="row" style="margin-top:6px"><button class="btn pri" onclick="TK.mo3D()">🧊 Thiết kế 3D cả phòng</button><button class="btn sm" onclick="TK.phongTat()">Chỉ vẽ 1 tường</button><button class="btn sm" onclick="TK.moMB()">📂 Mặt bằng DXF</button></div>`
    : `<div class="muted">Đang vẽ 1 bức tường. Bật thiết kế cả phòng để vẽ 4 tường + trần, ống gió, PCCC, máng cáp đi trần, xem 3D cả phòng và tự kiểm tra va chạm.</div><div class="row" style="margin-top:6px"><button class="btn" onclick="TK.phongBat()">🏠 Thiết kế cả phòng</button><button class="btn" onclick="TK.moMB()">📂 Mở mặt bằng DXF</button></div>`);
  { const l = lopHT(), hi = p.hien || {}, cc = calc(D), dem = k => cc.ok ? [...(p.routes || []).filter(r => lopTuyen(r.t) === k), ...(p.items || []).filter(i => lopTB(i.t) === k)].length : 0;
    h += `<div class="card"><h2>🗂 Lớp thiết kế</h2><div class="tkChips">${Object.entries(LOPHT).map(([k, x]) => `<button class="${l === k ? 'act' : ''}" onclick="TK.lop('${k}')">${x.ic} ${x.n}${dem(k) ? ' <small>' + dem(k) + '</small>' : ''}</button>`).join('')}</div>
      <div class="muted" style="margin:4px 0 6px">Đang vẽ lớp <b>${LOPHT[l].n}</b>: thanh công cụ, bắt điểm, xóa, danh sách chỉ áp dụng cho lớp này. Lớp khác hiện mờ.</div>
      <label class="f">Hiển thị (mặt vẽ và 3D)</label><div class="tkChips">${Object.entries(LOPHT).map(([k, x]) => `<button class="${hi[k] !== false ? 'act' : ''}" onclick="TK.hien('${k}')">${hi[k] !== false ? '☑' : '☐'} ${x.n}</button>`).join('')}<button onclick="TK.hien('*')">Tất cả</button><button onclick="TK.hien('1')">Chỉ lớp đang vẽ</button></div></div>`; }
  { const v = calc(D).p3, nv = v ? v.va.length : 0; h += the('🧱 Va chạm', `<div class="muted">${nv ? `<b style="color:var(--bad)">${nv} chỗ va chạm</b> giữa các hệ (xem khối đỏ trong 3D và danh sách cảnh báo).` : 'Chưa thấy va chạm giữa ống gió, ống nước, PCCC, máng cáp, điện.'} Tách lớp sẽ xếp mỗi hệ một độ sâu riêng: sát tường là điện, rồi nước, thoát, PCCC, máng cáp, ống gió; trên trần thì ống gió sát trần, rồi máng cáp, PCCC, nước.</div><div class="row" style="margin-top:6px"><button class="btn" onclick="TK.tachLop()">⚙ Tự tách lớp tránh va chạm</button><button class="btn sm" onclick="TK.tachLop(1)">Bỏ tách lớp</button></div>`); }
  h += the('🛠 Công cụ', `<div class="muted" id="dnMsg" style="margin-bottom:8px"></div><div id="dnSize"></div>
    <div class="tkChips">${[[0, 'Tắt lưới'], [50, 'Lưới 50'], [100, 'Lưới 100'], [250, 'Lưới 250']].map(([v, l]) => `<button class="${g === v ? 'act' : ''}" onclick="TK.dnCfg('grid',${v})">${l}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" ${p.ortho !== false ? 'checked' : ''} onchange="TK.dnCfg('ortho',this.checked)"> Vẽ vuông góc · 45°</label>
    <label class="chk"><input type="checkbox" id="dnSnap" ${p.caoChuan !== false ? 'checked' : ''} onchange="TK.dnCfg('caoChuan',this.checked)"> Gióng theo cao chuẩn (ổ cắm 300, công tắc 1250, cấp nước 600…)</label>
    <div class="muted" style="margin-top:6px">Chọn công cụ ở thanh bên phải mặt đứng. Tuyến tự bắt dính vào thiết bị, điểm nối và giữa đoạn ống cùng hệ (thành tê, khác cỡ thành tê thu). Muốn rẽ nhánh từ ống có sẵn: bấm ┳ rồi chạm vào ống. Phụ kiện tại điểm nối tự chọn theo góc; dùng 🔧 để đổi.</div>`);
  const view = `<div class="card"><h2 style="display:flex;align-items:center;gap:8px">📐 ${p.plan ? 'Mặt bằng' : 'Mặt đứng'}${p.room ? ' · ' + esc(MATPHONG[mat].n) : ''}<span style="flex:1"></span><button class="btn sm pri" onclick="TK.mo3D()">🧊 Vẽ trong 3D</button></h2><div class="dnWrap"><div class="tkElev" id="tkElev"></div><div class="dnBar" id="dnBar"></div></div><div id="dnChon" style="margin-top:10px"></div></div>`;
  h += the('📋 Danh sách', '<div style="overflow-x:auto"><table class="tkTbl" id="dnTbl"></table></div>');
  h += the('📦 Vật tư', '<table class="tkTbl" id="dnAcc"></table><div class="tkWarn" id="tkWarn"></div>');
  return [view, h];
}
const lopHT = () => LOPHT[D && D.p.lop] ? D.p.lop : 'nuoc';
const laLop = o => (o.pts ? lopTuyen(o.t) : lopTB(o.t)) === lopHT();
const DNTEN = { d25: 'Đ', d15: 'Đ', lan: 'LAN', pl: 'L', pn: 'N', t60: 'T', t90: 'T', gv: 'GC', gt: 'GT', gvh: 'GH', cc: 'CC', mc: 'MC', tc: 'TC' };
const timCo = (m, v) => { const f = m.sizes.find(x => String(x) === String(v)); return f !== undefined ? f : m.d; };
const coHT = t => timCo(MEPR[t], D.p.co && D.p.co[t]);
const coHTI = t => timCo(MEPI[t], D.p.coMG && D.p.coMG[t]);
const nhanX = v => String(v).replace('x', '×');
const nhanCo = (t, d) => { const k = MEPR[t].k; return k === 'lan' ? '' : k === 'day' ? String(d).replace('.', ',') : k === 'gv' || k === 'mc' ? nhanX(d) : k === 'gt' ? 'D' + d : k === 'cc' ? 'DN' + d : String(d); };
const nhanCoDai = (t, v) => { const k = MEPR[t].k; return k === 'day' ? nhanCo(t, v) + ' mm²' : k === 'gv' || k === 'mc' ? nhanX(v) : k === 'cc' ? 'DN' + v : 'D' + v; };
let VPX = 0;
function thanhDN(o3) {
  const b = (k, ic, tt, act, fn) => `<button class="${act ? 'act' : ''}" title="${esc(tt)}" onclick="${fn || `TK.cong('${k}')`}">${ic}</button>`;
  let h = b('sel', '✋', 'Chọn, kéo điểm', mTool === 'sel') + b('fit', '🔧', 'Phụ kiện tại điểm nối', mTool === 'fit') + b('del', '🗑', 'Xóa', mTool === 'del') + '<hr>';
  h += Object.entries(MEPI).filter(([k]) => lopTB(k) === lopHT()).map(([k, it]) => b(k, svgKH(k, 28), it.n, mTool === k)).join('') + '<hr>';
  h += b('nhanh', '<b style="font-size:19px">┳</b><small>nhánh</small>', 'Rẽ nhánh từ ống có sẵn', mTool === 'nhanh');
  h += Object.entries(MEPR).filter(([k]) => lopTuyen(k) === lopHT()).map(([k, r]) => b('r:' + k, `<i class="ln" style="background:${r.col};height:${r.k === 'gv' || r.k === 'mc' ? 10 : r.k === 'gt' ? 8 : r.k === 'pvc' ? 6 : 4}px;${r.k === 'gt' ? 'border-radius:5px' : ''}"></i><small>${DNTEN[k]}${r.k === 'lan' ? '' : ' ' + nhanCo(k, coHT(k))}</small>`, tenTuyen(k, coHT(k)), mTool === 'r:' + k)).join('') + '<hr>';
  h += b('', '✓', 'Kết thúc tuyến', 0, 'TK.hetTuyen()') + b('', '↶', 'Hoàn tác', 0, 'TK.hoanTac()') + (o3 ? '' : '<hr>' + b('', '＋', 'Phóng to', 0, 'TK.zoomDN(1.6)') + b('', '－', 'Thu nhỏ', 0, 'TK.zoomDN(1/1.6)') + b('', '⤢', 'Xem toàn bộ', 0, 'TK.zoomDN(0)'));
  return h;
}
function kichMat(k) { const r = D.p.room; return k === 'B' || k === 'D' ? [r.S, r.H] : k === 'T' ? [r.L, r.S] : [r.L, r.H]; }
function dongBoPhong() { if (D.p.plan) { D.W = D.p.plan.L; D.H = D.p.plan.S; return; } const r = D.p.room; if (!r) return; const k = D.p.mat || 'A'; if (k === 'B' || k === 'D') { r.S = D.W; r.H = D.H; } else if (k === 'T') { r.L = D.W; r.S = D.H; } else { r.L = D.W; r.H = D.H; } }
function doiMat(k) { if (!D.p.room) return; const cu = D.p.mat || 'A'; if (k === cu) return; hetTuyen(); D.p.faces = D.p.faces || {}; D.p.faces[cu] = { items: D.p.items || [], routes: D.p.routes || [] };
  const f = D.p.faces[k] || { items: [], routes: [] }; D.p.items = f.items || []; D.p.routes = f.routes || []; delete D.p.faces[k]; D.p.mat = k; selT = null; [D.W, D.H] = kichMat(k); mRoute = null; veBang(); toast('Đang vẽ ' + MATPHONG[k].n); }
function dong3DX() { const mep = m3(); $('tk3').classList.remove('on'); ['tk3Sel', 'tk3Tool', 'tk3Lop'].forEach(i => { if ($(i)) $(i).style.display = 'none'; }); V3.sel = null; if (mep) { hetTuyen(); veDN(); } }
function veDN() {
  dongBoPhong();
  if (mTool !== 'sel' && mTool !== 'fit' && mTool !== 'del' && mTool !== 'nhanh' && !(mTool.startsWith('r:') ? lopTuyen(mTool.slice(2)) === lopHT() : MEPI[mTool] && lopTB(mTool) === lopHT())) { const r1 = Object.keys(MEPR).find(t => lopTuyen(t) === lopHT()); mTool = r1 ? 'r:' + r1 : 'sel'; }
  if (m3()) lam3D();
  const c = calc(D);
  $('dnBar').innerHTML = thanhDN();
  const it = MEPI[mTool], rt = mTool.startsWith('r:') ? MEPR[mTool.slice(2)] : null;
  const tt = mRoute ? mRoute.t : rt ? mTool.slice(2) : null;
  const caoHtml = D.p.plan && tt ? `<label class="f">Cao độ tâm tuyến so với sàn (mm)</label><div class="tkChips">${[100, 300, 600, D.p.plan.H - 600, D.p.plan.H - 400, D.p.plan.H - 250].map(v => `<button class="${(mRoute && mRoute.off != null ? +mRoute.off : D.p.caoDo && D.p.caoDo[tt] != null ? +D.p.caoDo[tt] : caoMB(tt, D.p.plan.H)) === v ? 'act' : ''}" onclick="TK.dnCao('${tt}',${v})">${v}</button>`).join('')}<input type="number" style="width:90px" value="${mRoute && mRoute.off != null ? mRoute.off : D.p.caoDo && D.p.caoDo[tt] != null ? D.p.caoDo[tt] : caoMB(tt, D.p.plan.H)}" onchange="TK.dnCao('${tt}',this.value)"></div>` : '';
  $('dnSize').innerHTML = caoHtml + (tt && MEPR[tt].sizes.length ? `<label class="f">${MEPR[tt].k === 'day' ? 'Tiết diện dây (mm²)' : MEPR[tt].k === 'gv' ? 'Kích thước ống gió rộng × cao (mm)' : MEPR[tt].k === 'mc' ? 'Kích thước máng, thang cáp rộng × cao (mm)' : 'Đường kính ống (mm)'}</label><div class="tkChips">${MEPR[tt].sizes.map(v => `<button class="${String(mRoute ? coTuyen(mRoute) : coHT(tt)) === String(v) ? 'act' : ''}" onclick="TK.dnCo('${tt}','${v}')">${nhanCoDai(tt, v)}</button>`).join('')}</div>`
    : MEPI[mTool] && MEPI[mTool].sizes ? `<label class="f">Kích thước miệng gió (mm)</label><div class="tkChips">${MEPI[mTool].sizes.map(v => `<button class="${String(coHTI(mTool)) === v ? 'act' : ''}" onclick="TK.dnCoI('${mTool}','${v}')">${nhanX(v)}</button>`).join('')}</div>` : '');
  $('dnMsg').innerHTML = mRoute ? `Đang vẽ <b>${tenTuyen(mRoute.t, coTuyen(mRoute))}</b>: ${mRoute.pts.length} điểm. Bấm ✓ để kết thúc.` : rt ? `Vẽ <b>${tenTuyen(mTool.slice(2), coHT(mTool.slice(2)))}</b>: chạm điểm đầu, hoặc chạm vào ống có sẵn để rẽ nhánh.` : mTool === 'nhanh' ? '┳ Chạm vào ống hoặc dây có sẵn để chọn điểm rẽ nhánh.' : it ? `Đặt <b>${it.n}</b>: chạm lên mặt đứng hoặc ảnh.` : mTool === 'fit' ? '🔧 Chạm vào một điểm nối để chọn phụ kiện (cút, lơi, tê, van…).' : mTool === 'del' ? '🗑 Chạm thiết bị hoặc tuyến để xóa.' : '✋ Kéo thiết bị hoặc điểm của tuyến. Các tuyến nối cùng điểm đi theo.';
  $('tkElev').innerHTML = c.ok ? mepSvg(D, c, { grid: D.p.grid ?? 100, lop: lopHT(), hien: D.p.hien, chon: selT, chonTB: selTB }) : '<div class="muted" style="padding:12px;color:#555">Nhập rộng và cao ô tường để bắt đầu.</div>';
  const nf = (c.joints || []).filter(j => j.fit !== 'none');
  $('dnTbl').innerHTML = c.ok && (c.items.length || c.routes.length) ? '<tr><th>#</th><th>Hạng mục</th><th class="n">Cách trái</th><th class="n">Cách sàn</th><th></th></tr>' + c.items.map((i, k) => !laLop(i) ? '' : `<tr><td>${i.no}</td><td>${MEPI[i.t].n}${i.s ? `<br><select onchange="TK.coTB(${k},this.value)" style="margin-top:4px;padding:4px 6px">${MEPI[i.t].sizes.map(v => `<option value="${v}" ${v === i.s ? 'selected' : ''}>${nhanX(v)}</option>`).join('')}</select>` : ''}</td><td class="n"><input type="number" data-ix="${k}" data-f="x" value="${i.x}"></td><td class="n"><input type="number" data-ix="${k}" data-f="y" value="${i.y}"></td><td><button class="btn sm bad" onclick="TK.xoaTB(${k})">✕</button></td></tr>`).join('') + c.routes.map((r, k) => !laLop(r) ? '' : `<tr><td>T${r.no}</td><td>${esc(r.ten)}${MEPR[r.t].sizes.length ? `<br><select onchange="TK.coTuyen(${k},this.value)" style="margin-top:4px;padding:4px 6px">${MEPR[r.t].sizes.map(v => `<option value="${v}" ${String(v) === String(r.d) ? 'selected' : ''}>${nhanCoDai(r.t, v)}</option>`).join('')}</select>` : ''}</td><td class="n" colspan="2">${fmt(r.len / 1000, 2)} m · ${r.pts.length} điểm${D.p.plan ? `<br>cao độ <input type="number" style="width:70px" value="${r.off != null ? r.off : caoMB(r.t, D.p.plan.H)}" onchange="TK.caoTuyen(${k},this.value)">` : ''}</td><td><button class="btn sm bad" onclick="TK.xoaTuyen(${k})">✕</button></td></tr>`).join('')
    + nf.filter(j => lopTuyen(j.t) === lopHT()).map(j => `<tr><td><span style="display:inline-block;min-width:18px;text-align:center;border:1.5px solid ${MEPR[j.t].col};border-radius:4px;font-size:11px;font-weight:700">${FIT[j.fit].s}</span></td><td>${esc(tenFit(j.fit, j.t, j.sz))}${j.fit !== j.auto ? ' <span class="muted">(đổi tay)</span>' : ''}</td><td class="n">${fmt(j.x)}</td><td class="n">${fmt(j.y)}</td><td><button class="btn sm" onclick="TK.chonFit('${j.key}')">🔧</button></td></tr>`).join('') : '';
  $('dnTbl').querySelectorAll('input').forEach(el => el.onchange = () => { const v = toNum(el.value); if (v === '') return; D.p.items[+el.dataset.ix][el.dataset.f] = v; veDN(); });
  $('dnAcc').innerHTML = c.acc.length ? '<tr><th>Vật tư</th><th class="n">Số lượng</th><th>Ghi chú</th></tr>' + c.acc.map(a => `<tr><td>${esc(a.name)}</td><td class="n">${fmt(a.qty, 1)} ${a.unit}</td><td class="muted">${esc(a.note || '')}</td></tr>`).join('') : '';
  $('tkWarn').textContent = [...new Set(c.warn)].join('. ') + (!(D.W > 0 && D.H > 0) ? 'Còn thiếu rộng hoặc cao ô tường.' : '');
  if ($('dnChon')) $('dnChon').innerHTML = mTool === 'sel' || selT ? chonTuyenHtml() : '';
  const sv = $('tkElev').querySelector('svg'); if (sv) ganSvgDN(sv);
  veStage();
}
// toạ độ mm từ sự kiện chạm trên mặt đứng
function mmSvg(sv, e) { const pt = sv.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(sv.getScreenCTM().inverse()); return [q.x, D.H - q.y]; }
const tolDN = () => TOL3 ? TOL3 : VPX > 0 ? Math.max(Math.max(D.W, D.H) * .012, 30 / VPX) : Math.max(D.W, D.H) * .03;
const luoi = v => { const g = D.p.grid ?? 100; return g ? Math.round(v / g) * g : Math.round(v); };
let keoDN = null;
function ganSvgDN(sv) {
  apZoom(sv); const nghiem = mTool === 'sel' || mTool.startsWith('r:'); sv.style.touchAction = nghiem || ZB.k > 1 ? 'none' : ''; try { VPX = sv.getScreenCTM().a || 0; } catch (e) { VPX = 0; }
  const ngon = new Map(); let chum = null, boClick = false, keoT = null;
  const xem = (x, y) => { let g = sv.querySelector('#dnXem'); if (!g) { g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.id = 'dnXem'; sv.appendChild(g); } const t = mTool.slice(2), s2 = batDiem(x, y, t), lp = mRoute ? mRoute.pts[mRoute.pts.length - 1] : keoT.dau, q = s2.pt, H = D.H, k = VPX ? 1 / VPX : 1, Lh = Math.hypot(q[0] - lp[0], q[1] - lp[1]);
    g.innerHTML = `<line x1="${lp[0]}" y1="${H - lp[1]}" x2="${q[0]}" y2="${H - q[1]}" stroke="${MEPR[t].col}" stroke-width="${3 * k}" stroke-dasharray="${8 * k} ${5 * k}"/><circle cx="${q[0]}" cy="${H - q[1]}" r="${7 * k}" fill="none" stroke="${s2.dinh ? '#16a34a' : '#ff6f59'}" stroke-width="${2.5 * k}"/><rect x="${(lp[0] + q[0]) / 2 - 34 * k}" y="${H - (lp[1] + q[1]) / 2 - 24 * k}" width="${68 * k}" height="${18 * k}" rx="${4 * k}" fill="#111" opacity=".75"/><text x="${(lp[0] + q[0]) / 2}" y="${H - (lp[1] + q[1]) / 2 - 11 * k}" font-size="${12 * k}" fill="#fff" text-anchor="middle" font-family="Arial">${fmt(Lh)}</text>`; };
  sv.onclick = e => { if (boClick) { boClick = false; return; } if (mTool === 'sel') return; const [x, y] = mmSvg(sv, e); datDN(x, y); };
  sv.onpointerdown = e => { ngon.set(e.pointerId, [e.clientX, e.clientY]); try { sv.setPointerCapture(e.pointerId); } catch (er) { }
    if (ngon.size === 2) { const [a, b] = [...ngon.values()]; chum = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k: ZB.k, cx: ZB.cx, cy: ZB.cy }; keoDN = null; keoT = null; boClick = true; return; }
    const [x, y] = mmSvg(sv, e);
    if (mTool.startsWith('r:')) { keoT = { x0: e.clientX, y0: e.clientY, sx: x, sy: y, dau: mRoute ? null : batDiem(x, y, mTool.slice(2)).pt }; return; }
    if (mTool !== 'sel') return; const T = tolDN(); let best = null, bd = T * .5, bi = Math.max(bd, rTB()), tb = null;
    (D.p.items || []).forEach(i => { if (!laLop(i)) return; const d = Math.hypot(i.x - x, i.y - y); if (d < bi) { bi = d; best = { x: i.x, y: i.y }; tb = i; } });
    if (!best) (D.p.routes || []).filter(laLop).forEach(r => r.pts.forEach(p => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = { x: p[0], y: p[1] }; } }));
    selTB = tb; if (tb) selT = null;
    if (!best) { const rt = trungDoan(x, y, T); if (rt) { e.preventDefault(); selT = rt; selTB = null; keoDN = { tuyen: rt, x0: x, y0: y, p0: rt.pts.map(p => [...p]), sv, dich: 0 }; return; } if (selT || selTB) { selT = null; selTB = null; veDN(); return; } if (ZB.k > 1) keoDN = { pan: [e.clientX, e.clientY, ZB.cx, ZB.cy], sv }; return; } e.preventDefault();
    if (!tb) { const own = (D.p.routes || []).filter(laLop).find(r => r.pts.some(p => Math.abs(p[0] - best.x) < 1 && Math.abs(p[1] - best.y) < 1)); if (own) selT = own; }
    const o = best, ds = []; (D.p.items || []).forEach(i => { if (!laLop(i)) return; if (Math.abs(i.x - o.x) < 1 && Math.abs(i.y - o.y) < 1) ds.push(i); }); (D.p.routes || []).filter(laLop).forEach(r => r.pts.forEach(p => { if (Math.abs(p[0] - o.x) < 1 && Math.abs(p[1] - o.y) < 1) ds.push(p); }));
    keoDN = { ds, sv }; };
  sv.onpointermove = e => { if (ngon.has(e.pointerId)) ngon.set(e.pointerId, [e.clientX, e.clientY]);
    if (chum && ngon.size >= 2) { const [a, b] = [...ngon.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s0 = VPX || 1;
      ZB.k = Math.min(30, Math.max(1, chum.k * d / Math.max(10, chum.d))); if (chum.cx == null) { const [x, y] = mmSvg(sv, { clientX: m[0], clientY: m[1] }); chum.cx = x; chum.cy = D.H - y; }
      ZB.cx = chum.cx - (m[0] - chum.m[0]) / s0; ZB.cy = chum.cy - (m[1] - chum.m[1]) / s0; apZoom(sv); try { VPX = sv.getScreenCTM().a || 0; } catch (er) { } return; }
    if (keoDN && keoDN.tuyen) { const [x, y] = mmSvg(sv, e), dx = luoi(x - keoDN.x0), dy = luoi(y - keoDN.y0); if (!dx && !dy && !keoDN.dich) return; keoDN.dich = 1; keoDN.tuyen.pts.forEach((p, i) => { p[0] = keoDN.p0[i][0] + dx; p[1] = keoDN.p0[i][1] + dy; });
      const s = mepSvg(D, calc(D), { grid: D.p.grid ?? 100, lop: lopHT(), hien: D.p.hien, chon: selT, chonTB: selTB }); sv.innerHTML = s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''); return; }
    if (keoDN && keoDN.pan) { const s0 = VPX || 1; ZB.cx = keoDN.pan[2] - (e.clientX - keoDN.pan[0]) / s0; ZB.cy = keoDN.pan[3] - (e.clientY - keoDN.pan[1]) / s0; apZoom(sv); return; }
    if (mTool.startsWith('r:') && ((mRoute && mRoute.pts.length) || (keoT && keoT.dau))) { const [x, y] = mmSvg(sv, e); xem(x, y); return; }
    if (!keoDN) return; let [x, y] = mmSvg(sv, e); x = Math.min(D.W, Math.max(0, luoi(x))); y = Math.min(D.H, Math.max(0, luoi(y)));
    keoDN.ds.forEach(o => { if (Array.isArray(o)) { o[0] = x; o[1] = y; } else { o.x = x; o.y = y; } });
    const s = mepSvg(D, calc(D), { grid: D.p.grid ?? 100, lop: lopHT(), hien: D.p.hien, chon: selT, chonTB: selTB }); sv.innerHTML = s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, ''); };
  sv.onpointerup = sv.onpointercancel = e => { ngon.delete(e.pointerId); if (chum) { if (ngon.size < 2) chum = null; return; }
    if (keoT) { const k0 = keoT, [x, y] = mmSvg(sv, e); keoT = null; boClick = true; if (k0.dau) datDN(k0.sx, k0.sy); if (Math.hypot(e.clientX - k0.x0, e.clientY - k0.y0) > 10) datDN(x, y); else if (!k0.dau) datDN(x, y); return; }
    if (!keoDN) return; const pan = keoDN.pan; keoDN = null; if (!pan) veDN(); };
}
// ---------------------------------------------------------------- chọn tuyến đã vẽ: đổi cỡ, chiều dài từng đoạn, di chuyển, nhân bản
let selT = null;
function chonTuyenHtml() {
  if (selTB && (D.p.items || []).includes(selTB)) { const i = selTB, it = MEPI[i.t], P = D.p.plan || D.p.mat === 'T', st = D.p.grid || 100;
    return `<div style="border:2px solid #3d8bfd;border-radius:10px;padding:10px"><div class="row" style="align-items:center;gap:8px">${svgKH(i.t, 30)}<b>${esc(it.n)}</b></div>
    ${it.sizes ? `<label class="f">Cỡ</label><div class="tkChips">${it.sizes.map(v => `<button class="${v === i.s ? 'act' : ''}" onclick="TK.tbSua('s','${v}')">${v.replace('x', '×')}</button>`).join('')}</div>` : ''}
    <div class="row" style="gap:6px;margin-top:8px;align-items:center"><span>${P ? 'X' : 'Cách trái'}</span><input type="number" style="width:84px" value="${Math.round(i.x)}" onchange="TK.tbSua('x',this.value)"><span>${P ? 'Y' : 'Cách sàn'}</span><input type="number" style="width:84px" value="${Math.round(i.y)}" onchange="TK.tbSua('y',this.value)"></div>
    <label class="f">Di chuyển · bước ${st} mm (hoặc chạm giữ thiết bị rồi kéo)</label><div class="row" style="gap:6px"><button class="btn sm" onclick="TK.tbDich(-1,0)">◀</button><button class="btn sm" onclick="TK.tbDich(0,1)">▲</button><button class="btn sm" onclick="TK.tbDich(0,-1)">▼</button><button class="btn sm" onclick="TK.tbDich(1,0)">▶</button></div>
    <div class="row" style="margin-top:8px;gap:6px"><button class="btn sm" onclick="TK.tbNoi()">➕ Kéo dây từ đây</button><button class="btn sm" onclick="TK.tbNhan()">⧉ Nhân bản</button><button class="btn sm bad" onclick="TK.tbXoa()">Xóa</button><button class="btn sm" onclick="TK.tbBo()">✕ Bỏ chọn</button></div></div>`; }
  const r = selT && (D.p.routes || []).includes(selT) ? selT : (selT = null); if (!r) return `<div class="muted">Bấm ✋ rồi chạm vào một ống, dây đã vẽ để chọn. Chạm giữ trên ống rồi kéo để di chuyển cả tuyến; kéo đầu mút để đổi điểm.</div>`;
  const m = MEPR[r.t], d = coTuyen(r), st = D.p.grid || 100, seg = [];
  for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.round(Math.hypot(dx, dy)), hg = Math.abs(dy) < 1 ? (dx > 0 ? 'sang phải' : 'sang trái') : Math.abs(dx) < 1 ? (dy > 0 ? (D.p.plan || D.p.mat === 'T' ? 'lên trên' : 'đi lên') : (D.p.plan || D.p.mat === 'T' ? 'xuống dưới' : 'đi xuống')) : 'xiên';
    seg.push(`<div class="row" style="align-items:center;gap:6px;margin:3px 0"><span style="min-width:62px">Đoạn ${j}</span><input type="number" style="width:90px" value="${L}" onchange="TK.doanDai(${j},this.value)"><span class="muted">mm · ${hg}</span></div>`); }
  const tong = seg.length ? r.pts.reduce((s, p, k) => k ? s + Math.hypot(p[0] - r.pts[k - 1][0], p[1] - r.pts[k - 1][1]) : 0, 0) : 0;
  return `<div style="border:2px solid var(--acc);border-radius:12px;padding:10px"><b>${esc(tenTuyen(r.t, d))}</b> <span class="muted">· dài ${fmt(tong / 1000, 2)} m · ${r.pts.length} điểm</span>
    ${m.sizes.length ? `<label class="f">Đổi cỡ</label><div class="tkChips">${m.sizes.map(v => `<button class="${String(v) === String(d) ? 'act' : ''}" onclick="TK.chonCo('${v}')">${nhanCoDai(r.t, v)}</button>`).join('')}</div>` : ''}
    ${D.p.plan ? `<label class="f">Cao độ tâm (mm)</label><input type="number" style="width:110px" value="${r.off != null ? r.off : caoMB(r.t, D.p.plan.H)}" onchange="TK.chonCao(this.value)">` : ''}
    <label class="f">Chiều dài từng đoạn (các đoạn sau dời theo)</label>${seg.join('')}
    <label class="f">Di chuyển cả tuyến · bước ${st} mm</label><div class="row" style="gap:6px"><button class="btn sm" onclick="TK.dichTuyen(-1,0)">◀</button><button class="btn sm" onclick="TK.dichTuyen(0,1)">▲</button><button class="btn sm" onclick="TK.dichTuyen(0,-1)">▼</button><button class="btn sm" onclick="TK.dichTuyen(1,0)">▶</button>
      <span class="muted">hoặc dời</span><input type="number" id="dnDx" style="width:70px" placeholder="ngang"><input type="number" id="dnDy" style="width:70px" placeholder="đứng"><button class="btn sm" onclick="TK.dichTuyen('o')">Dời</button></div>
    <div class="row" style="margin-top:8px;gap:6px"><button class="btn sm" onclick="TK.noiTiep()">➕ Vẽ tiếp từ cuối</button><button class="btn sm" onclick="TK.nhanBanTuyen()">⧉ Nhân bản</button><button class="btn sm" onclick="TK.daoTuyen()">⇄ Đảo chiều</button><button class="btn sm bad" onclick="TK.xoaChon()">Xóa</button><button class="btn sm" onclick="TK.boChon()">✕ Bỏ chọn</button></div></div>`; }
function trungDoan(x, y, T) { let best = null, bd = T; (D.p.routes || []).filter(laLop).forEach(r => { for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), d = Math.hypot(a[0] + q * dx - x, a[1] + q * dy - y); if (d < bd) { bd = d; best = r; } } }); return best; }
const SUA_TUYEN = {
  chonCo(v) { if (selT) { selT.d = timCo(MEPR[selT.t], v); veDN(); } },
  chonCao(v) { if (selT && Number.isFinite(+v)) { selT.off = Math.round(+v); veDN(); } },
  doanDai(j, v) { const r = selT; v = +v; if (!r || !(v > 0) || !r.pts[j]) return; const a = r.pts[j - 1], b = r.pts[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, dx = Math.round(a[0] + ux * v - b[0]), dy = Math.round(a[1] + uy * v - b[1]);
    for (let k = j; k < r.pts.length; k++) { r.pts[k][0] += dx; r.pts[k][1] += dy; } veDN(); },
  dichTuyen(sx, sy) { const r = selT; if (!r) return; let dx, dy; if (sx === 'o') { dx = +($('dnDx').value || 0); dy = +($('dnDy').value || 0); } else { const st = D.p.grid || 100; dx = sx * st; dy = sy * st; }
    r.pts.forEach(p => { p[0] = Math.round(p[0] + dx); p[1] = Math.round(p[1] + dy); }); veDN(); },
  nhanBanTuyen() { const r = selT; if (!r) return; const st = D.p.grid || 100, n = JSON.parse(JSON.stringify(r)); n.pts.forEach(p => { p[0] += st * 3; p[1] += (D.p.plan || D.p.mat === 'T') ? 0 : 0; }); D.p.routes.push(n); selT = n; veDN(); toast('Đã nhân bản, bản mới dời sang phải ' + st * 3 + ' mm'); },
  daoTuyen() { if (selT) { selT.pts.reverse(); veDN(); } },
  noiTiep() { if (!selT) return; hetTuyen(); mRoute = selT; mTool = 'r:' + selT.t; selT = null; veDN(); toast('Chạm hoặc kéo để vẽ tiếp từ cuối tuyến'); },
  xoaChon() { const i = (D.p.routes || []).indexOf(selT); if (i >= 0) D.p.routes.splice(i, 1); if (mRoute === selT) mRoute = null; selT = null; veDN(); },
  boChon() { selT = null; veDN(); },
};
// ---------------------------------------------------------------- mặt bằng DXF làm nền vẽ điện nước (nét tường dựng lên 3D)
const NEN = {};
function chuanNen(o) { const L = o.L, b = {}, C = 600; L.forEach((l, i) => { [[l[0], l[1]], [l[2], l[3]]].forEach(([x, y]) => { const k = Math.floor(x / C) + ',' + Math.floor(y / C); (b[k] = b[k] || []).push([x, y]); }); }); return { ...o, xo: b, C, duong: {} }; }
async function taiNen(id) { if (!id || NEN[id]) return NEN[id]; try { const bl = await anhDoc(id); if (!bl) return null; NEN[id] = chuanNen(JSON.parse(await bl.text())); } catch (e) { return null; } return NEN[id]; }
function nenPath(n, lop) { const key = (lop || []).join('|'); if (n.duong[key]) return n.duong[key]; const tu = new Set((lop || []).map(x => n.layers.indexOf(x))); let a = '', b = '';
  n.L.forEach(l => { const s = `M${l[0]} ${-l[1]}L${l[2]} ${-l[3]}`; if (tu.has(l[4])) a += s; else b += s; }); return (n.duong[key] = { tuong: a, khac: b }); }
function batNen(x, y, T) { const P = D.p.plan, n = P && NEN[P.nenId]; if (!n) return null; let best = null, bd = T; const cx = Math.floor(x / n.C), cy = Math.floor(y / n.C);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) (n.xo[(cx + i) + ',' + (cy + j)] || []).forEach(p => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = [Math.round(p[0]), Math.round(p[1])]; } }); return best; }
async function moMB(f) {
  if (/\.dwg$/i.test(f.name)) { toast('File .dwg chưa đọc được. Trong AutoCAD: Save As → DXF rồi mở lại.', 6000); return; }
  if (typeof KS === 'undefined' || !KS.parseDxf) { toast('Thiếu bộ đọc DXF'); return; }
  try { toast('Đang đọc bản vẽ…'); const Dx = KS.parseDxf(await f.text()); if (!Dx.lines.length && !Dx.arcs.length) throw new Error('không thấy nét vẽ nào');
    const b = Dx.box, k = Math.max(b.x1 - b.x0, b.y1 - b.y0) < 300 ? 1000 : 1, layers = [], li = n => { let i = layers.indexOf(n); if (i < 0) { layers.push(n); i = layers.length - 1; } return i; }, r1 = v => Math.round(v * 10) / 10, L = [];
    Dx.lines.forEach(l => { const a = [r1((l.x1 - b.x0) * k), r1((l.y1 - b.y0) * k), r1((l.x2 - b.x0) * k), r1((l.y2 - b.y0) * k)]; if (Math.hypot(a[2] - a[0], a[3] - a[1]) > 5) L.push([...a, li(l.layer)]); });
    Dx.arcs.forEach(a => { let s = a.a1, e = a.a2; if (e <= s) e += 360; const n = Math.max(4, Math.ceil((e - s) / 15)), q = t => [r1((a.x + a.r * Math.cos(t * Math.PI / 180) - b.x0) * k), r1((a.y + a.r * Math.sin(t * Math.PI / 180) - b.y0) * k)]; let p0 = q(s); for (let i = 1; i <= n; i++) { const p1 = q(s + (e - s) * i / n); L.push([...p0, ...p1, li(a.layer)]); p0 = p1; } });
    const dem = layers.map(() => 0); L.forEach(l => dem[l[4]]++);
    let lop = layers.filter(n => /tuong|tường|wall|t-ng|vach|vách|cot|cột|column/i.test(n)); if (!lop.length) lop = [layers[dem.indexOf(Math.max(...dem))]];
    const id = uid(); await anhLuu(id, new Blob([JSON.stringify({ L, layers, dem })], { type: 'application/json' })); NEN[id] = chuanNen({ L, layers, dem });
    hetTuyen(); D.p.faces = D.p.faces || {}; if ((D.p.items || []).length || (D.p.routes || []).length) D.p.faces[D.p.room ? (D.p.mat || 'A') : 'A'] = { items: D.p.items, routes: D.p.routes };
    D.p.planCu = { W: D.W, H: D.H, room: D.p.room || null, mat: D.p.mat || 'A' }; D.p.items = []; D.p.routes = []; D.p.room = null; D.p.mat = 'P';
    D.p.plan = { nenId: id, ten: f.name, L: Math.round((b.x1 - b.x0) * k), S: Math.round((b.y1 - b.y0) * k), H: 3000, lop }; D.W = D.p.plan.L; D.H = D.p.plan.S; ZB.k = 1; mRoute = null; mTool = 'r:pl';
    veBang(); toast(`Đã mở ${L.length} nét, ${layers.length} lớp. Chọn loại ống rồi chạm điểm đầu, kéo tới điểm cuối.`, 5000);
  } catch (e) { toast('Không đọc được DXF: ' + e.message, 5000); } }
function boMB() { const P = D.p.plan; if (!P) return; hetTuyen(); D.p.faces = D.p.faces || {}; D.p.faces.P = { items: D.p.items, routes: D.p.routes, plan: P }; const cu = D.p.planCu || { W: 3000, H: 2700, room: null, mat: 'A' };
  D.p.plan = null; D.p.room = cu.room; D.p.mat = cu.mat; const f = D.p.faces[cu.room ? cu.mat : 'A'] || { items: [], routes: [] }; D.p.items = f.items || []; D.p.routes = f.routes || []; delete D.p.faces[cu.room ? cu.mat : 'A']; D.W = cu.W; D.H = cu.H; ZB.k = 1; veBang(); }
// phóng to, kéo khung nhìn mặt vẽ (hai ngón: thu phóng, kéo)
const ZB = { k: 1, cx: null, cy: null };
function apZoom(sv) { const vb = sv.getAttribute('data-vb0') || sv.getAttribute('viewBox'); sv.setAttribute('data-vb0', vb); const [x, y, w, h] = vb.split(/\s+/).map(Number); if (ZB.k <= 1.001) { sv.setAttribute('viewBox', vb); return; }
  const w2 = w / ZB.k, h2 = h / ZB.k; if (ZB.cx == null) { ZB.cx = x + w / 2; ZB.cy = y + h / 2; } ZB.cx = Math.min(x + w - w2 / 2, Math.max(x + w2 / 2, ZB.cx)); ZB.cy = Math.min(y + h - h2 / 2, Math.max(y + h2 / 2, ZB.cy)); sv.setAttribute('viewBox', `${ZB.cx - w2 / 2} ${ZB.cy - h2 / 2} ${w2} ${h2}`); }
function zoomDN(f) { ZB.k = f === 0 ? 1 : Math.min(30, Math.max(1, ZB.k * f)); if (f === 0) ZB.cx = ZB.cy = null; const sv = $('tkElev').querySelector('svg'); if (sv) { apZoom(sv); try { VPX = sv.getScreenCTM().a || 0; } catch (e) { } } }
// bắt điểm: thiết bị → điểm nối → giữa đoạn cùng loại (tê) → vuông góc/45° → lưới
function batDiem(x, y, t) {
  const T = tolDN(), lp = mRoute && mRoute.pts.length ? mRoute.pts[mRoute.pts.length - 1] : null; let best = null, bd = T, bi = Math.max(T, rTB());
  (D.p.items || []).forEach(i => { if (!laLop(i)) return; const d = Math.hypot(i.x - x, i.y - y); if (d < bi) { bi = d; best = [i.x, i.y]; } });
  if (!best) (D.p.routes || []).filter(laLop).forEach(r => r.pts.forEach(p => { if (r === mRoute && p === lp) return; const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = [p[0], p[1]]; } }));
  if (best) return { pt: best, dinh: 1 };
  { const q = batNen(x, y, T * .8); if (q) return { pt: q, dinh: 0 }; }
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
    D.p.routes.filter(laLop).forEach(r => { r.pts.forEach(p => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; best = [p[0], p[1]]; rr = r; } });
      for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy; if (!L2) continue; const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), px = a[0] + k * dx, py = a[1] + k * dy, d = Math.hypot(px - x, py - y);
        if (d < bd * .999) { bd = d; best = [Math.abs(dy) < 1 ? Math.min(Math.max(a[0], b[0]), Math.max(Math.min(a[0], b[0]), luoi(px))) : Math.round(px), Math.abs(dx) < 1 ? Math.min(Math.max(a[1], b[1]), Math.max(Math.min(a[1], b[1]), luoi(py))) : Math.round(py)]; rr = r; } } });
    if (!rr) { toast('Chạm gần ống hoặc dây có sẵn'); return; }
    hetTuyen(); mRoute = { t: rr.t, d: coHT(rr.t), pts: [best], ...(rr.off != null ? { off: rr.off } : {}) }; D.p.routes.push(mRoute); mTool = 'r:' + rr.t; toast('Đã chọn điểm rẽ nhánh. Chạm điểm tiếp theo.'); veDN(); return; }
  if (mTool === 'fit') { const c = calc(D), T = tolDN(); let b = null, bd = T; (c.joints || []).forEach(j => { if (lopTuyen(j.t) !== lopHT()) return; const d = Math.hypot(j.x - x, j.y - y); if (d < bd) { bd = d; b = j; } }); if (b) chonFit(b.key); else toast('Chạm gần một điểm nối'); return; }
  if (mTool === 'del') { const T = tolDN(); let ii = -1, bd = Math.max(T, rTB()); D.p.items.forEach((i, k) => { if (!laLop(i)) return; const d = Math.hypot(i.x - x, i.y - y); if (d < bd) { bd = d; ii = k; } });
    if (ii >= 0) { if (D.p.items[ii] === selTB) selTB = null; D.p.items.splice(ii, 1); veDN(); return; }
    bd = T;
    let ri = -1; D.p.routes.forEach((r, k) => { if (!laLop(r)) return; for (let j = 1; j < r.pts.length; j++) { const a = r.pts[j - 1], b = r.pts[j], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, q = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2)), d = Math.hypot(a[0] + q * dx - x, a[1] + q * dy - y); if (d < bd) { bd = d; ri = k; } } });
    if (ri >= 0) { if (D.p.routes[ri] === mRoute) mRoute = null; D.p.routes.splice(ri, 1); veDN(); } else toast('Chạm gần thiết bị hoặc tuyến'); return; }
  if (mTool.startsWith('r:')) { const t = mTool.slice(2), s = batDiem(x, y, t); let [px, py] = s.pt; px = Math.min(D.W, Math.max(0, px)); py = Math.min(D.H, Math.max(0, py));
    if (!mRoute) { mRoute = { t, d: coHT(t), pts: [], ...(D.p.plan && D.p.caoDo && D.p.caoDo[t] != null ? { off: D.p.caoDo[t] } : {}) }; D.p.routes.push(mRoute); }
    const lp = mRoute.pts[mRoute.pts.length - 1]; if (lp && lp[0] === px && lp[1] === py) return;
    mRoute.pts.push([px, py]);
    // chạm vào điểm đã có của tuyến khác (không phải điểm đầu) thì kết thúc tuyến luôn
    if (s.dinh && mRoute.pts.length > 1) { hetTuyen(); toast('Đã nối tuyến'); } }
  else if (MEPI[mTool]) { const it = MEPI[mTool]; let yy = luoi(y); if (D.p.caoChuan !== false && !D.p.plan && !(D.p.room && D.p.mat === 'T')) yy = it.h < 0 ? D.H + it.h : it.h; D.p.items.push({ t: mTool, x: luoi(x), y: Math.round(yy), ...(it.gio ? { s: coHTI(mTool) } : {}) }); }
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
function ribTK() { const k = kindOf(D), el = $('tkRib'); if (!el) return;
  el.innerHTML = nutR('📄', 'Bản vẽ PDF', 'TK.pdf()', 'pri') + nutR('🧊', k === 'dn' ? 'Thiết kế 3D' : 'Mô hình 3D', 'TK.mo3D()') + (k === 'cua' ? nutR('🏷', 'Tem 40×60', 'TK.tem(0)', '', 'Tem nhiệt 40 × 60') + nutR('🏷', 'Tem A4', 'TK.tem(1)', '', 'Tem A4 · 27 tem 64 × 30') : '')
    + SEP + (IMGT ? nutR('🔍', 'Đọc số ảnh', 'TK.docLai()', '', 'Đọc lại số ghi trên ảnh') + nutR('🖼', 'Ảnh ghép', 'TK.anhGhep()') + nutR('↺', '4 điểm', 'TK.datLai()', '', 'Đặt lại 4 điểm') : '') + nutR('🔁', 'Đổi trang', 'TK.doiTrang()', '', 'Đổi trang khảo sát')
    + (D.id ? SEP + nutR('⎘', 'Nhân bản', 'TK.nhanBan()') + nutR('🗑', 'Xóa', 'TK.xoa()', 'bad', 'Xóa thiết kế') : ''); }
function menuTK() {
  const k = kindOf(D);
  moModal('<h2>' + esc(D.code || 'Thiết kế') + ' <button class="ib x" onclick="dongModal()">✕</button></h2><div class="menu">' +
    '<button onclick="dongModal();TK.pdf()">📄 Xuất bản vẽ PDF</button>' + '<button onclick="dongModal();TK.mo3D()">🧊 Mô hình 3D</button>' +
    (k === 'cua' ? '<button onclick="dongModal();TK.tem(0)">🏷 Tem nhiệt 40 × 60</button><button onclick="dongModal();TK.tem(1)">🏷 Tem A4 · 27 tem 64 × 30</button>' : '') +
    (IMGT ? '<button onclick="dongModal();TK.docLai()">🔍 Đọc lại số ghi trên ảnh</button><button onclick="dongModal();TK.anhGhep()">🖼 Tải ảnh ghép</button><button onclick="dongModal();TK.datLai()">↺ Đặt lại 4 điểm</button>' : '') +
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
  for (const html of pages) { sh.innerHTML = html; const el = sh.firstElementChild; if (el && !el.querySelector('.dvHd')) { const h = dauDV(el.classList.contains('auto')); if (h) { el.insertAdjacentHTML('afterbegin', h); if (el.classList.contains('pg')) el.style.paddingTop = '52px'; } } await Promise.all([...el.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    const c = await html2canvas(el, { scale: 2, backgroundColor: '#fff' }), pxP = c.width * 297 / 210;
    for (let y = 0; y < c.height - 2; y += pxP) { const p = document.createElement('canvas'); p.width = c.width; p.height = Math.min(pxP, c.height - y); p.getContext('2d').drawImage(c, 0, -y); if (!dau) doc.addPage(); dau = false; doc.addImage(p.toDataURL('image/jpeg', .9), 'JPEG', 0, 0, 210, p.height * 210 / c.width); } }
  sh.innerHTML = ''; guiFile(doc.output('blob'), ten); toast('Đã xuất ' + ten);
}
async function svgPng(svg, w = 1500) { const im = await taiAnh('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)); const c = document.createElement('canvas'), vb = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number); c.width = w; c.height = w * vb[3] / vb[2]; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }
async function anhGhep(d, maxW) { const pg = trangCua(d); if (!pg || !pg.anh) return null; const b = await anhDoc(pg.anh); if (!b) return null; const u = URL.createObjectURL(b), im = await taiAnh(u), k = Math.min(1, (maxW || 1e9) / im.naturalWidth), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k; const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); veGhep(x, d, calc(d), d.pts, c.width, c.height, c.width / 900); URL.revokeObjectURL(u); return c; }
const bangCat = c => `<table><tr><th>Chi tiết</th><th>Mặt × sâu</th><th>Dài</th><th>SL/bộ</th><th>Hai đầu</th></tr>${c.pieces.map(p => `<tr><td>${p.name}${p.zone ? ' · ' + esc(p.zone) : ''}</td><td>${p.prof}</td><td>${fmt(p.len, 1)}</td><td>${p.qty}</td><td>${p.a1}° / ${p.a2}°</td></tr>`).join('')}</table>`;
const GCOL = { frame: '#4b5a56', leaf: '#2f8f6f', bead: '#3b7f9a', div: '#c97c2a', nan: '#c97c2a', glass: '#8fc9e8', pano: '#9aa5a1' }, GTEN = { frame: 'Khung bao', leaf: 'Khung cánh', bead: 'Nẹp kính', div: 'Thanh chia', nan: 'Nan', glass: 'Kính', pano: 'Pano' };
async function pdfTK() {
  if (!(await luuTK())) return; const ten = `ban-ve-${slug(D.code)}-${slug(CT.ten)}.pdf`;
  toast('Đang dựng bản vẽ…', 8000);
  await taoPDF(await trangBanVe(D), ten);
}
// các trang bản vẽ sản xuất của một thiết kế (o.anh = false: bỏ ảnh ghép và 3D cho nhanh)
async function trangBanVe(d, o = {}) {
  const c = calc(d), p = c.p, sets = +d.sets || 1, coAnh = o.anh !== false;
  const el = await svgPng(elevSvg(d, c, { ink: '#111' })), comp = coAnh ? await anhGhep(d, 1600).catch(() => null) : null, compU = comp ? comp.toDataURL('image/jpeg', .88) : null;
  const a3 = coAnh ? await chup3D(d, 0).catch(() => null) : null, x3 = c.mep || !coAnh ? null : await chup3D(d, 1, !c.furn).catch(() => null);
  const tong = c.mep ? 3 : 4;
  const hd = t => `<h1>${t}</h1><p>Công trình: <b>${esc(CT.ten)}</b>${CT.diaChi ? ' · ' + esc(CT.diaChi) : ''} · Mã: <b>${esc(d.code)}</b>${d.loc ? ' · Vị trí: <b>' + esc(d.loc) + '</b>' : ''} · ${sets} bộ · Đơn vị mm · ${new Date().toLocaleDateString('vi-VN')}</p>`;
  const ft = n => `<div class="ft"><span>${esc(chanTen())} · ${esc(CT.ten)} · ${esc(d.code)}</span><span>Trang ${n}/${tong}</span></div>`;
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
    const info = [['Mẫu', c.t.name], ['Kích thước tổng', `${fmt(d.W)} × ${fmt(d.H)}`], ...c.dims.map(x => [(x.zone ? x.zone + ' – ' : '') + 'Cánh', `${x.n} × (${fmt(x.leafW, 1)} × ${fmt(x.leafH, 1)})`]), ['Khung bao', `${c.sides} cạnh, ${c.fj || p.frameJoint}°, ${p.frameFace} × ${p.frameDepth}`], ['Khung cánh', `${p.leafJoint}°, ${p.leafFace} × ${p.leafDepth}`], ['Vật liệu', `${p.material} · ${p.color}`]];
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
  return pages;
}

// ---------------------------------------------------------------- 3D
const V3 = {};
async function init3D() {
  if (V3.ok) return true;
  try { await can('three'); await can('orbit'); } catch (e) { toast('Cần mạng để tải bộ 3D lần đầu'); return false; }
  V3.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }); V3.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); $('tk3Box').appendChild(V3.r.domElement);
  V3.scene = new THREE.Scene(); V3.cam = new THREE.PerspectiveCamera(35, 1, 10, 1e5);
  V3.scene.add(new THREE.HemisphereLight(0xffffff, 0x88908d, .9)); const dl = new THREE.DirectionalLight(0xffffff, .7); dl.position.set(1, 1.4, 2); V3.scene.add(dl);
  V3.ctl = new THREE.OrbitControls(V3.cam, V3.r.domElement); V3.ctl.addEventListener('change', ve3);
  let p0 = null; V3.r.domElement.addEventListener('pointerdown', e => { p0 = [e.clientX, e.clientY]; }); V3.r.domElement.addEventListener('pointerup', e => { if (p0 && Math.hypot(e.clientX - p0[0], e.clientY - p0[1]) < 6) chon3D(e); p0 = null; });
  keo3Bat(); V3.ok = true; return true;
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
  const c = calc(d); V3.c = c; V3.grp = new THREE.Group(); V3.items = []; V3.chon = []; if (!c.ok) return;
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

// 3D điện nước, ống gió, PCCC, máng cáp theo không gian phòng (một tường: chỉ mặt A)
function dung3DMep(c, mk) {
  const P3 = c.p3, Rm = P3.room, L = Rm.L, S = Rm.S, H = Rm.H, laPhong = P3.laPhong, mauHT = V3.mauHT !== false;
  const sy = P3.laMB ? -1 : 1, V = q => new THREE.Vector3(q[0] - L / 2, q[2] - H / 2, sy * (q[1] - S / 2)), DV = d => new THREE.Vector3(d[0], d[2], sy * d[1]).normalize(), UPv = new THREE.Vector3(0, 1, 0);
  const MC = {}, M = (col, met = .05, rou = .42, o) => { const k = col + '|' + met + '|' + rou + '|' + (o || 1); return MC[k] || (MC[k] = new THREE.MeshStandardMaterial({ color: col, roughness: rou, metalness: met, side: THREE.DoubleSide, transparent: !!o, opacity: o || 1 })); };
  let nhom = null; const add = g => { V3.grp.add(g); if (nhom) { g.userData.sel = nhom.sel; nhom.list.push(g); V3.chon.push(g); } return g; };
  const cyl = (A, B, R, m, seg = 24) => { const Lh = A.distanceTo(B); if (Lh < .5) return; const g = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Lh, seg), m); g.position.copy(A).add(B).multiplyScalar(.5); g.quaternion.setFromUnitVectors(UPv, B.clone().sub(A).normalize()); return add(g); };
  const cone = (A, B, Ra, Rb, m) => { const Lh = A.distanceTo(B); if (Lh < .5) return; const g = new THREE.Mesh(new THREE.CylinderGeometry(Rb, Ra, Lh, 24), m); g.position.copy(A).add(B).multiplyScalar(.5); g.quaternion.setFromUnitVectors(UPv, B.clone().sub(A).normalize()); add(g); };
  const ball = (P, R, m) => { const g = new THREE.Mesh(new THREE.SphereGeometry(R, 20, 14), m); g.position.copy(P); return add(g); };
  const coso = (T, N) => { T = T.clone().normalize(); let n = N.clone().addScaledVector(T, -N.dot(T)); if (n.lengthSq() < 1e-6) n = Math.abs(T.y) < .9 ? UPv.clone().addScaledVector(T, -T.y) : new THREE.Vector3(1, 0, 0).addScaledVector(T, -T.x); n.normalize(); const w = T.clone().cross(n); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(w, T, n)); };
  const hopCN = (A, B, w, h, N, m) => { const Lh = A.distanceTo(B); if (Lh < .5) return; const g = new THREE.Mesh(new THREE.BoxGeometry(w, Lh, h), m); g.position.copy(A).add(B).multiplyScalar(.5); g.quaternion.copy(coso(B.clone().sub(A), N)); return add(g); };
  const quet = (Pts, F, wO, wF, m) => { const pos = [], idx = [], n = Pts.length, T = Pts.map((p, i) => Pts[Math.min(n - 1, i + 1)].clone().sub(Pts[Math.max(0, i - 1)]).normalize());
    for (let k = 0; k < 4; k++) { const base = pos.length / 3; for (let i = 0; i < n; i++) { const O = F.clone().cross(T[i]).normalize(), a = wO[i] / 2, b = wF[i] / 2, C = [[-a, -b], [a, -b], [a, b], [-a, b]]; [C[k], C[(k + 1) % 4]].forEach(([x, y]) => { const q = Pts[i].clone().addScaledVector(O, x).addScaledVector(F, y); pos.push(q.x, q.y, q.z); }); }
      for (let i = 0; i < n - 1; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(new THREE.Mesh(g, m)); };
  // vỏ phòng
  if (P3.laMB) { const n = c.p.plan && NEN[c.p.plan.nenId], san = new THREE.Mesh(new THREE.BoxGeometry(L + 400, 60, S + 400), M(0xe9e4da, 0, .9)); san.position.copy(V([L / 2, S / 2, -30])); V3.grp.add(san); V3.items.push({ mesh: san, base: san.position.clone(), off: new THREE.Vector3(), kind: 'wall', mat: san.material, col: 0 });
    if (n) { const tu = new Set((c.p.plan.lop || []).map(x => n.layers.indexOf(x))), pos = [], ed = [], ed2 = []; n.L.forEach(l => { const A0 = V([l[0], l[1], 0]), B0 = V([l[2], l[3], 0]);
        if (tu.has(l[4])) { const A1 = V([l[0], l[1], H]), B1 = V([l[2], l[3], H]); pos.push(A0.x, A0.y, A0.z, B0.x, B0.y, B0.z, B1.x, B1.y, B1.z, A0.x, A0.y, A0.z, B1.x, B1.y, B1.z, A1.x, A1.y, A1.z); ed.push(A1.x, A1.y, A1.z, B1.x, B1.y, B1.z, A0.x, A0.y, A0.z, B0.x, B0.y, B0.z); }
        else ed2.push(A0.x, A0.y + 2, A0.z, B0.x, B0.y + 2, B0.z); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); V3.grp.add(new THREE.Mesh(g, M(0xdcd7ce, 0, .9, .35)));
      const e1 = new THREE.BufferGeometry(); e1.setAttribute('position', new THREE.Float32BufferAttribute(ed, 3)); V3.grp.add(new THREE.LineSegments(e1, new THREE.LineBasicMaterial({ color: 0x55504a })));
      const e2 = new THREE.BufferGeometry(); e2.setAttribute('position', new THREE.Float32BufferAttribute(ed2, 3)); V3.grp.add(new THREE.LineSegments(e2, new THREE.LineBasicMaterial({ color: 0x9a948a }))); } }
  else if (laPhong) { const tw = M(0xf1ede6, 0, .9, .13); [[0, 0, L, 0], [L, 0, L, S], [L, S, 0, S], [0, S, 0, 0]].forEach(([x1, y1, x2, y2]) => { const A = V([x1, y1, H / 2]), B = V([x2, y2, H / 2]), g = new THREE.Mesh(new THREE.BoxGeometry(A.distanceTo(B) + 200, H, 100), tw); g.position.copy(A).add(B).multiplyScalar(.5); g.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x); g.position.add(new THREE.Vector3(0, 0, 0)); V3.grp.add(g); V3.items.push({ mesh: g, base: g.position.clone(), off: new THREE.Vector3(), kind: 'wall', mat: tw, col: 0xf1ede6 }); });
    const san = new THREE.Mesh(new THREE.BoxGeometry(L + 200, 60, S + 200), M(0xcfc8bc, 0, .9)); san.position.copy(V([L / 2, S / 2, -30])); V3.grp.add(san); V3.items.push({ mesh: san, base: san.position.clone(), off: new THREE.Vector3(), kind: 'wall', mat: san.material, col: 0 });
    const tran = new THREE.Mesh(new THREE.BoxGeometry(L + 200, 120, S + 200), M(0xe8e4dc, 0, .9, .08)); tran.position.copy(V([L / 2, S / 2, H + 60])); V3.grp.add(tran); V3.items.push({ mesh: tran, base: tran.position.clone(), off: new THREE.Vector3(), kind: 'wall', mat: tran.material, col: 0 }); }
  else { mk(0, 0, -80, c.W, c.H, 80, 0xf1ede6, 'wall', null, .6); mk(-150, -40, -80, c.W + 300, 40, 700, 0xcfc8bc, 'wall', null, .7); }
  // thông số từng tuyến
  const TT = r => { const k = MEPR[r.t].k, ht = mauHT ? new THREE.Color(MAUHT[r.t] || MEPR[r.t].col) : null, sang = col => new THREE.Color(col).lerp(new THREE.Color(0xffffff), .25).getHex(), N = DV(r.nrm);
    if (k === 'gv') { const b = { k, rect: 1, w: r.w, h: r.h, half: r.h / 2, bend: r.w * .9 + 50, N }; b.m = ht ? M(ht.getHex(), .1, .5) : M(0xbfc8cd, .35, .35); b.mf = ht ? M(sang(ht.getHex()), .1, .5) : M(0x8f9aa1, .4, .4); return b; }
    if (k === 'mc') { const b = { k, rect: 1, khay: 1, w: r.w, h: r.h, half: r.h / 2, bend: r.w * .7 + 50, N }; b.m = ht ? M(ht.getHex(), .2, .45) : M(0xa9b3b8, .45, .35); b.mf = b.m; return b; }
    if (k === 'gt') return { k, R: r.R, half: r.R, bend: r.R * 3, N, m: ht ? M(ht.getHex(), .1, .5) : M(0xc3ccd1, .35, .35), mf: ht ? M(sang(ht.getHex()), .1, .5) : M(0x8f9aa1, .4, .4) };
    if (k === 'ppr') return { k, R: r.R, half: r.R * 1.24, bend: r.R * 1.7, hub: 1.22, N, m: ht ? M(ht.getHex()) : M(0x3f9a4f), mf: ht ? M(sang(ht.getHex())) : M(0x4aad5b), stripe: ht ? null : M(r.t === 'pn' ? 0xd62828 : 0x1f5fd6) };
    if (k === 'pvc') return { k, R: r.R, half: r.R * 1.24, bend: r.R * 1.8, hub: 1.2, N, m: ht ? M(ht.getHex()) : M(0x8c959c), mf: ht ? M(sang(ht.getHex())) : M(0x9aa3a9) };
    if (k === 'cc') return { k, R: r.R, half: r.R * 1.2, bend: r.R * 1.5, hub: 1.18, N, m: M(ht ? ht.getHex() : 0xd42a2a, .3, .4), mf: M(ht ? sang(ht.getHex()) : 0xb52020, .3, .4) };
    return { k, R: r.R, half: r.R, bend: r.R * 6, N, m: ht ? M(ht.getHex()) : M(0xeeeeea), mf: ht ? M(sang(ht.getHex())) : M(0xf6f6f2), luon: 1 }; };
  const hi = c.p.hien || {}, thay = l => hi[l] !== false, R3 = P3.routes3.filter(r => thay(lopTuyen(r.t))), J = (c.joints3 || []).filter(j => thay(lopTuyen(j.t))), d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), TTc = new Map(R3.map(r => [r, TT(r)]));
  // các nhánh tại một điểm nối
  const nhanh = j => { const g = NHOM(j.t), out = [];
    R3.forEach(r => { if (NHOM(r.t) !== g) return; const p = r.pts3; for (let i = 0; i < p.length; i++) if (d3(p[i], j.q) < 3) { if (i > 0) out.push({ r, d: DV([p[i - 1][0] - p[i][0], p[i - 1][1] - p[i][1], p[i - 1][2] - p[i][2]]), len: d3(p[i], p[i - 1]) }); if (i < p.length - 1) out.push({ r, d: DV([p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1], p[i + 1][2] - p[i][2]]), len: d3(p[i], p[i + 1]) }); }
      for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], dv = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = dv[0] ** 2 + dv[1] ** 2 + dv[2] ** 2; if (!L2) continue; const k = ((j.q[0] - a[0]) * dv[0] + (j.q[1] - a[1]) * dv[1] + (j.q[2] - a[2]) * dv[2]) / L2; if (k <= .001 || k >= .999) continue; if (d3([a[0] + k * dv[0], a[1] + k * dv[1], a[2] + k * dv[2]], j.q) > 3) continue; const d = DV(dv), Ls = Math.sqrt(L2); out.push({ r, d, len: Ls * (1 - k) }, { r, d: d.clone().negate(), len: Ls * k }); } });
    return out.map(o => ({ ...o, t: TTc.get(o.r) })); };
  // cắt ngắn ống tại cút để chừa chỗ cho thân cút
  const cat = new Map(), catKey = (r, q) => R3.indexOf(r) + '|' + q.map(Math.round).join(',');
  const cut = [];
  J.forEach(j => { const A = nhanh(j);
    if (j.n === 2 && j.deg > 3 && A.length === 2) { const t = A[0].t, dev = Math.PI - A[0].d.angleTo(A[1].d), tc = Math.min(t.bend * Math.tan(dev / 2), A[0].len * .45, A[1].len * .45); A.forEach(a => cat.set(catKey(a.r, j.q), tc)); cut.push({ j, A, tc }); }
    if ((j.fit === 'ren' || j.fit === 'co90' || j.fit === 'co45') && A.length === 1 && A[0].t.R && !A[0].t.rect && !A[0].t.luon) cat.set(catKey(A[0].r, j.q), A[0].t.R * 1.8); });
  const vanh = (P, d, t, N) => { if (t.khay) return; if (t.rect) hopCN(P.clone().addScaledVector(d, -14), P.clone().addScaledVector(d, 14), t.w + 50, t.h + 50, N || t.N, t.mf); else cyl(P.clone().addScaledVector(d, -12), P.clone().addScaledVector(d, 12), t.R + 22, t.mf); };
  const ongNoi = (P, d, t) => { const Lh = t.R * 2.4 + 24; cyl(P.clone().addScaledVector(d, -Lh / 2), P.clone().addScaledVector(d, Lh / 2), t.R * (t.hub || 1.25), t.mf); };
  const khay = (A, B, t) => { const d = B.clone().sub(A).normalize(), q = coso(d, t.N), Wd = new THREE.Vector3(1, 0, 0).applyQuaternion(q), Nn = new THREE.Vector3(0, 0, 1).applyQuaternion(q), day = 2;
    hopCN(A.clone().addScaledVector(Nn, -t.h / 2 + day / 2), B.clone().addScaledVector(Nn, -t.h / 2 + day / 2), t.w, day, t.N, t.m);
    [-1, 1].forEach(sg => hopCN(A.clone().addScaledVector(Wd, sg * (t.w / 2 - day / 2)), B.clone().addScaledVector(Wd, sg * (t.w / 2 - day / 2)), day, t.h, t.N, t.m)); };
  // ống thẳng
  R3.forEach((r, ri) => { const t = TTc.get(r), P = r.pts3.map(V), n = P.length; nhom = { sel: { kind: 'route', face: r.face, src: r.src }, list: [] }; r._list = nhom.list;
    for (let j = 1; j < n; j++) { const u = P[j].clone().sub(P[j - 1]).normalize(), L0 = P[j - 1].distanceTo(P[j]), c0 = cat.get(catKey(r, r.pts3[j - 1])) || 0, c1 = cat.get(catKey(r, r.pts3[j])) || 0, A = P[j - 1].clone().addScaledVector(u, c0), B = P[j].clone().addScaledVector(u, -c1);
      if (t.khay) khay(A, B, t); else if (t.rect) hopCN(A, B, t.w, t.h, t.N, t.m); else cyl(A, B, t.R, t.m);
      if (t.stripe && A.distanceTo(B) > 1) { const o = t.N.clone().multiplyScalar(t.R * .97); hopCN(A.clone().add(o), B.clone().add(o), t.R * .32, 1.2, t.N, t.stripe); }
      for (let s2 = CAY[r.t]; s2 < L0 - 60; s2 += CAY[r.t]) { if (s2 < c0 || s2 > L0 - c1) continue; const Q = P[j - 1].clone().addScaledVector(u, s2); if (t.rect || t.k === 'gt') vanh(Q, u, t); else if (!t.luon) ongNoi(Q, u, t); } } });
  nhom = null;
  // cút cong (cả cút nối hai mặt tường, trần)
  cut.forEach(({ j, A, tc }) => { const t = A[0].t, P = V(j.q), a1 = A[0].d, a2 = A[1].d, S1 = P.clone().addScaledVector(a1, tc), S2 = P.clone().addScaledVector(a2, tc), cv = new THREE.QuadraticBezierCurve3(S1, P, S2), pts = cv.getPoints(20);
    nhom = { sel: { kind: 'route', face: A[0].r.face, src: A[0].r.src }, list: A[0].r._list || [] };
    if (t.rect) { const F = a1.clone().cross(a2).normalize(), sau = Math.abs(t.N.dot(F)) > .7; if (t.khay) quet(pts, F, pts.map(() => sau ? t.w : t.h), pts.map(() => 3), t.m); else { quet(pts, F, pts.map(() => sau ? t.w : t.h), pts.map(() => sau ? t.h : t.w), t.m); vanh(S1, a1, t); vanh(S2, a2, t); } }
    else { add(new THREE.Mesh(new THREE.TubeGeometry(cv, 20, t.R * (t.hub ? 1.12 : 1), 22, false), t.hub ? t.mf : t.m)); if (t.hub) { const hl = t.R * 1.5 + 10; cyl(S1, S1.clone().addScaledVector(a1, hl), t.R * t.hub, t.mf); cyl(S2, S2.clone().addScaledVector(a2, hl), t.R * t.hub, t.mf); } if (t.k === 'gt') { vanh(S1, a1, t); vanh(S2, a2, t); } }
    nhom = null; });
  // phụ kiện tại điểm nối
  J.forEach(j => { if (j.fit === 'none') return; const A = nhanh(j); if (!A.length) return; if ((j.fit === 'co90' || j.fit === 'co45') && A.length !== 1) return; const C = V(j.q), dt = t => t.rect ? t.w * t.h : t.R * t.R * 3.14, big = A.reduce((a, b) => dt(b.t) > dt(a.t) ? b : a), tb = big.t;
    if (j.fit === 'te' || j.fit === 'thap' || j.fit === 'y') {
      if (tb.luon) { const Rb = Math.max(32, tb.R * 3); cyl(C.clone().addScaledVector(tb.N, -tb.R), C.clone().addScaledVector(tb.N, tb.R * 1.6), Rb, M(0xf4f4f0)); return; }
      if (tb.rect) { if (!tb.khay) hopCN(C.clone().addScaledVector(big.d, -tb.w / 2 - 2), C.clone().addScaledVector(big.d, tb.w / 2 + 2), tb.w + 4, tb.h + 4, tb.N, tb.m); A.forEach(a => { const E = C.clone().addScaledVector(a.d, tb.w / 2 + 120); if (a.t.khay) khay(C, E, a.t); else if (a.t.rect) { hopCN(C, E, a.t.w + 2, a.t.h + 2, a.t.N, a.t.m); vanh(E, a.d, a.t); } else { cyl(C, E, a.t.R + 1, a.t.m); vanh(E, a.d, a.t); } }); return; }
      if (tb.k === 'gt') { ball(C, tb.R, tb.m); A.forEach(a => { const E = C.clone().addScaledVector(a.d, tb.R + 120); cyl(C, E, a.t.R + 1, a.t.m); vanh(E, a.d, a.t); }); return; }
      ball(C, tb.R * 1.2, tb.mf); A.forEach(a => { const Lh = tb.R * 1.25 + a.t.R * 1.6 + 8; cyl(C, C.clone().addScaledVector(a.d, Lh), a.t.R * 1.16, a.t.mf); cyl(C.clone().addScaledVector(a.d, Lh - a.t.R * .9), C.clone().addScaledVector(a.d, Lh), a.t.R * 1.26, a.t.mf); }); return; }
    if (j.fit === 'giam' && A.length >= 2) { const s2 = A.slice().sort((a, b) => dt(b.t) - dt(a.t)), a1 = s2[0], a2 = s2[s2.length - 1];
      if (a1.t.rect || a1.t.k === 'gt') { const Lh = 300, P1 = C.clone().addScaledVector(a1.d, Lh / 2), P2 = C.clone().addScaledVector(a2.d, Lh / 2), wh = t => t.rect ? [t.w, t.h] : [t.R * 2, t.R * 2];
        if (!a1.t.rect && !a2.t.rect) cone(P1, P2, a1.t.R, a2.t.R, a1.t.m); else { const [w1, h1] = wh(a1.t), [w2, h2] = wh(a2.t), F = a1.t.N.clone().addScaledVector(a1.d, -a1.t.N.dot(a1.d)).normalize(); quet([P1, C, P2], F, [w1, (w1 + w2) / 2, w2], [h1, (h1 + h2) / 2, h2], a1.t.m); } vanh(P1, a1.d, a1.t); vanh(P2, a2.d, a2.t); return; }
      const Lh = a1.t.R * 2.5 + 20; cone(C.clone().addScaledVector(a1.d, Lh / 2), C.clone().addScaledVector(a2.d, Lh / 2), a1.t.R * 1.2, a2.t.R * 1.2, a1.t.mf); return; }
    if (j.fit === 'van') { const d = A[0].d, Nn = tb.N;
      if (tb.rect || tb.k === 'gt') { const w = tb.rect ? tb.w : tb.R * 2, h = tb.rect ? tb.h : tb.R * 2; hopCN(C.clone().addScaledVector(d, -80), C.clone().addScaledVector(d, 80), w + 30, h + 30, Nn, M(0x8a949a, .4)); const Wd = d.clone().cross(Nn).normalize(), S2 = C.clone().addScaledVector(Wd, w / 2 + 40); ball(S2, 22, M(0x333333)); cyl(S2, S2.clone().addScaledVector(Wd, 110), 9, M(0xd62828)); return; }
      const Rr = tb.R; cyl(C.clone().addScaledVector(d, -Rr * 2.6), C.clone().addScaledVector(d, Rr * 2.6), Rr * 1.38, tb.mf); ball(C, Rr * 1.75, tb.mf); cyl(C, C.clone().addScaledVector(Nn, Rr * 3), Rr * .45, M(0xb08d3a, .7, .3)); hopCN(C.clone().addScaledVector(Nn, Rr * 3).addScaledVector(d, -Rr * 2.5), C.clone().addScaledVector(Nn, Rr * 3).addScaledVector(d, Rr * 2.5), Rr * .9, Rr * .7, Nn, M(0xd62828)); return; }
    if ((j.fit === 'co90' || j.fit === 'co45') && tb.R && !tb.rect && !tb.luon) { const a = A[0].d, Rr = tb.R, t = Rr * 1.8, ra = j.fit === 'co90' ? tb.N.clone() : tb.N.clone().sub(a).normalize(), S1 = C.clone().addScaledVector(a, t), E = C.clone().addScaledVector(ra, t), cv = new THREE.QuadraticBezierCurve3(S1, C, E), hl = Rr * 1.5 + 8;
      add(new THREE.Mesh(new THREE.TubeGeometry(cv, 16, Rr * (tb.hub ? 1.12 : 1), 22, false), tb.hub ? tb.mf : tb.m)); cyl(S1, S1.clone().addScaledVector(a, hl), Rr * (tb.hub || 1.2), tb.mf); cyl(E, E.clone().addScaledVector(ra, hl), Rr * (tb.hub || 1.2), tb.mf); return; }
    if (j.fit === 'ren' && tb.R && !tb.luon) { const a = A[0].d, Rr = tb.R, t = Rr * 1.8, Nn = tb.N, S1 = C.clone().addScaledVector(a, t), E = C.clone().addScaledVector(Nn, t), cv = new THREE.QuadraticBezierCurve3(S1, C, E);
      add(new THREE.Mesh(new THREE.TubeGeometry(cv, 16, Rr * 1.15, 22, false), tb.mf)); cyl(S1, S1.clone().addScaledVector(a, Rr * 1.5 + 8), Rr * 1.24, tb.mf);
      cyl(E.clone().addScaledVector(Nn, -Rr * .3), E.clone().addScaledVector(Nn, Rr * .7), Rr * 1.2, M(0xc9a54a, .75, .3), 6); cyl(E, E.clone().addScaledVector(Nn, Rr * .75), Rr * .62, M(0x2a2a2a)); return; }
    if (j.fit === 'bit') { const d = A[0].d.clone().negate(); if (tb.rect) { hopCN(C, C.clone().addScaledVector(d, 3), tb.w + 4, tb.h + 4, tb.N, tb.mf); return; } cyl(C, C.clone().addScaledVector(d, (tb.R || 10) * .9), (tb.R || 10) * 1.22, tb.mf); ball(C.clone().addScaledVector(d, (tb.R || 10) * .9), (tb.R || 10) * 1.22, tb.mf); return; }
    if (j.fit === 'mang') { if (tb.rect || tb.k === 'gt') vanh(C, A[0].d, tb); else ongNoi(C, A[0].d, tb); } });
  // mặt phẳng để chạm vẽ trong 3D (ẩn), và hàm đổi toạ độ ngược
  V3.nguoc = p => [p.x + L / 2, sy * p.z + S / 2, p.y + H / 2]; V3.V = V; V3.DV = DV; V3.matPhang = [];
  if (V3.sel && V3.sel.kind === 'dau') { const s0 = V3.sel; if (s0.src) { const r0 = R3.find(r => r.src === s0.src); if (r0) s0.q = s0.dau ? r0.pts3[r0.pts3.length - 1] : r0.pts3[0]; } const j0 = s0.q && (c.joints3 || []).find(j => Math.hypot(j.q[0] - s0.q[0], j.q[1] - s0.q[1], j.q[2] - s0.q[2]) < 5); s0.key = j0 ? j0.key : s0.key; }
  { const ds = P3.laMB ? ['P'] : laPhong ? ['A', 'B', 'C', 'D', 'T'] : ['A'], dai = k => k === 'B' || k === 'D' ? [S, H] : k === 'T' || k === 'P' ? [L, S] : [L, H];
    ds.forEach(k => { const F = MATPHONG[k], [lu, lv] = dai(k), o = [k === 'B' || k === 'C' ? L : 0, k === 'C' || k === 'D' ? S : 0, k === 'T' ? H : k === 'P' ? (mTool.startsWith('r:') ? (D.p.caoDo && D.p.caoDo[mTool.slice(2)] != null ? +D.p.caoDo[mTool.slice(2)] : caoMB(mTool.slice(2), H)) : 0) : 0];
      const c0 = [0, 1, 2].map(i => o[i] + F.U[i] * lu / 2 + F.V[i] * lv / 2), g = new THREE.Mesh(new THREE.PlaneGeometry(lu, lv), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), U3 = DV(F.U), N3 = DV(F.N);
      g.position.copy(V(c0)); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(U3, N3.clone().cross(U3).normalize(), N3)); g.visible = false; g.userData.face = k; V3.grp.add(g); V3.matPhang.push({ mesh: g, face: k }); }); }
  if (mRoute && mRoute.pts.length) { const r0 = R3.find(r => r.src === mRoute), q = r0 ? r0.pts3[r0.pts3.length - 1] : null; if (q) { const g = new THREE.Mesh(new THREE.SphereGeometry(Math.max(40, (r0.R || 30) * 2), 18, 12), new THREE.MeshBasicMaterial({ color: 0x16a34a })); g.position.copy(V(q)); V3.grp.add(g); } }
  if (V3.sel && V3.sel.kind === 'dau' && V3.sel.q) { const g = new THREE.Mesh(new THREE.SphereGeometry(60, 18, 12), new THREE.MeshBasicMaterial({ color: 0x2f80ff, transparent: true, opacity: .55, depthWrite: false })); g.position.copy(V(V3.sel.q)); V3.grp.add(g); }
  // thiết bị: dựng trong khung riêng của mặt (x theo mặt, y lên, z hướng vào phòng)
  const trang = M(0xf7f7f4, 0, .5), toi = M(0x3a3a3a, 0, .6), al = M(0xdfe3e6, .5, .3);
  P3.items3.filter(i => thay(lopTB(i.t))).forEach(i => { const G = new THREE.Group(); G.position.copy(V(i.pos)); { const U3 = DV(i.U), N3 = DV(i.N), V3x = N3.clone().cross(U3).normalize(); G.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(U3, V3x, N3)); }
    const h = (x, y, z, sx, sy, sz, m, rx = 0) => { const g = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); g.position.set(x, y, z); g.rotation.x = rx; G.add(g); return g; };
    const tru = (x, y, z1, z2, R, m, seg = 20) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Math.abs(z2 - z1), seg), m); g.position.set(x, y, (z1 + z2) / 2); g.rotation.x = Math.PI / 2; G.add(g); return g; };
    const it = MEPI[i.t];
    if (it.gio) { const s2 = kt(i.s), gr = R3.find(r => NHOM(r.t).startsWith('gio') && r.face === i.face && r.pts.some(p => Math.hypot(p[0] - i.u, p[1] - i.v) < 60)), zf = gr ? gr.off + gr.h / 2 + 15 : 20;
      if (gr) h(0, 0, (zf - 10) / 2 + 5, s2.w + 40, s2.h + 40, zf - 10, M(0xbfc8cd, .35, .35));
      h(0, s2.h / 2 - 15, zf, s2.w, 30, 30, al); h(0, -s2.h / 2 + 15, zf, s2.w, 30, 30, al); h(s2.w / 2 - 15, 0, zf, 30, s2.h, 30, al); h(-s2.w / 2 + 15, 0, zf, 30, s2.h, 30, al);
      const nl = Math.max(3, Math.floor((s2.h - 60) / 25)); for (let k = 0; k < nl; k++) h(0, -s2.h / 2 + 30 + (k + .5) * (s2.h - 60) / nl, zf, s2.w - 60, 5, 26, al, i.t === 'mgh' ? -.6 : .45);
      h(0, 0, zf - 16, s2.w - 60, s2.h - 60, 2, toi); }
    else if (i.t === 'sp') { const cr = R3.find(r => r.t === 'cc' && r.face === i.face && r.pts.some((p, k) => k && (() => { const a = r.pts[k - 1], dx = p[0] - a[0], dy = p[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((i.u - a[0]) * dx + (i.v - a[1]) * dy) / L2)); return Math.hypot(a[0] + t * dx - i.u, a[1] + t * dy - i.v) < 400; })())), z0 = cr ? cr.off : 20, zh = z0 + 120;
      if (cr) tru(0, 0, z0, zh - 20, 12, M(0xd42a2a, .3, .4)); tru(0, 0, zh - 22, zh - 4, 16, M(0xc9a54a, .75, .3), 6); tru(0, 0, zh + 22, zh + 25, 22, M(0xc9a54a, .75, .3)); h(-10, 0, zh + 10, 4, 4, 30, M(0xc9a54a, .75, .3)); h(10, 0, zh + 10, 4, 4, 30, M(0xc9a54a, .75, .3)); const bu = new THREE.Mesh(new THREE.SphereGeometry(5, 10, 8), M(0xff2020, 0, .2)); bu.position.set(0, 0, zh + 10); G.add(bu); }
    else if (it.tu) { const [w, hh, dd] = it.tu; h(0, 0, dd / 2, w, hh, dd, M(i.t === 'tcc' ? 0xd42a2a : 0xc9d2d6, .3, .45)); if (i.t === 'tcc') { h(0, hh * .12, dd + 1, w * .7, hh * .45, 2, M(0xbfe3f2, .1, .1, .6)); h(w * .38, 0, dd + 6, 12, 80, 10, M(0xdddddd, .6)); } else { h(w * .38, 0, dd + 6, 10, 70, 10, M(0x333333)); h(0, hh * .3, dd + 1, w * .5, 40, 2, M(0xffffff)); } }
    else if (i.t === 'den') { const g = new THREE.Mesh(new THREE.CylinderGeometry(110, 110, 35, 28), new THREE.MeshStandardMaterial({ color: 0xfff6d6, emissive: 0xffe9a8, emissiveIntensity: .6, roughness: .3 })); g.position.set(0, 0, 18); g.rotation.x = Math.PI / 2; G.add(g); }
    else if (i.t === 'nl' || i.t === 'nn') { tru(0, 0, 0, 40, 30, M(0xdfe3e6, .8, .2)); tru(0, 0, 40, 48, 32, M(i.t === 'nn' ? 0xd62828 : 0x1f5fd6)); }
    else if (i.t === 'th') { tru(0, 0, 0, 25, 60, M(0xc9ced2, .8, .25)); for (let k = -2; k <= 2; k++) h(k * 20, 0, 26, 8, 90, 2, toi); }
    else { h(0, 0, 6, 120, 75, 12, trang); if (i.t === 'oc') [-28, 28].forEach(dx => { tru(dx, 0, 11, 14, 17, M(0xe6e6e2, 0, .5)); [-6, 6].forEach(o => h(dx + o, 0, 15, 3, 8, 1, toi)); }); else if (i.t === 'ct') h(0, 0, 15, 46, 54, 6, M(0xededE8, 0, .4), .12); else if (i.t === 'mang') h(0, 0, 13, 16, 14, 2, toi); else if (i.t === 'dh') { h(0, 0, 13, 40, 34, 2, M(0xe6e6e2)); h(0, 0, 14, 6, 14, 1, toi); } }
    G.userData.sel = { kind: 'item', face: i.face, src: i.src }; V3.grp.add(G); V3.chon.push(G); });
  // chỗ va chạm
  const VA = (P3.va || []).filter(v => thay(v.ha) && thay(v.hb)); VA.forEach(v => { const g = new THREE.Mesh(new THREE.SphereGeometry(140, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: .35, depthWrite: false })); g.position.copy(V(v.p)); V3.grp.add(g); });
  const gl = {}; R3.forEach(r => { gl[r.ten] = gl[r.ten] || { col: mauHT ? MAUHT[r.t] : MEPR[r.t].col, L: 0 }; gl[r.ten].L += r.pts.reduce((s2, p, k) => k ? s2 + Math.hypot(p[0] - r.pts[k - 1][0], p[1] - r.pts[k - 1][1]) : 0, 0); });
  const nf = J.filter(j => j.fit !== 'none').length;
  $('tk3Leg').innerHTML = Object.entries(gl).map(([n, x]) => `<span><i style="background:${x.col}"></i>${esc(n)}: ${fmt(x.L / 1000, 2)} m</span>`).join('') + (nf ? `<span>Phụ kiện nối: ${nf}</span>` : '') + (VA.length ? `<span style="color:#d62828;font-weight:700">⚠ ${VA.length} chỗ va chạm (khối đỏ)</span><button class="btn sm" style="background:#d62828;color:#fff;border:0;padding:4px 10px" onclick="TK.tachLop()">Tự tránh va chạm</button>` : '') + '<span>Chạm vào ống hoặc thiết bị để sửa</span>' + `<span style="pointer-events:auto">${Object.entries(LOPHT).map(([k, x]) => `<button class="btn sm${thay(k) ? ' act' : ''}" style="margin:2px" onclick="TK.hien('${k}')">${thay(k) ? '☑' : '☐'} ${x.n}</button>`).join('')}<button class="btn sm" style="margin:2px" onclick="TK.hien('*')">Tất cả</button></span>`;
}
// chọn ống, thiết bị trong 3D
// chọn ống, đầu ống, thiết bị trong 3D; chế độ ✏ vẽ thẳng trên tường, trần, mặt bằng
function tia3D(e) { const r = V3.r.domElement.getBoundingClientRect(), m = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(m, V3.cam); return rc; }
function uvMat(k, q) { const P3 = V3.c.p3, R = P3.room, F = MATPHONG[k], o = [k === 'B' || k === 'C' ? R.L : 0, k === 'C' || k === 'D' ? R.S : 0, k === 'T' ? R.H : 0], d = [0, 1, 2].map(i => q[i] - o[i]); return [d[0] * F.U[0] + d[1] * F.U[1] + d[2] * F.U[2], d[0] * F.V[0] + d[1] * F.V[1] + d[2] * F.V[2]]; }
// ===== Thiết kế điện nước trong 3D: thanh công cụ, đặt, vẽ, chọn, kéo, sửa, xóa
let TOL3 = 0;
const m3 = () => !!(V3.c && V3.c.mep && $('tk3') && $('tk3').classList.contains('on'));
const matHT = () => D.p.plan ? 'P' : D.p.room ? (D.p.mat || 'A') : 'A';
const dsMat = f => f === matHT() ? D.p : (D.p.faces && D.p.faces[f]) || {};
const conSel = s => s && (s.kind === 'dau' && !s.src ? true : (s.kind === 'item' ? (dsMat(s.face).items || []) : (dsMat(s.face).routes || [])).includes(s.src));
function lam3D() { if (!m3()) return; if (V3.sel && !conSel(V3.sel)) V3.sel = null; dung3D(D); ap3(); if (V3.sel && V3.sel.src) datMau3D(V3.sel, 1); ve3(); bang3D(); }
function hit3D(rc) { const hit = rc.intersectObjects(V3.chon || [], true)[0]; let o = hit && hit.object; while (o && !o.userData.sel) o = o.parent; return o ? { hit, s: o.userData.sel } : null; }
function tol3(p) { const d = V3.cam.position.distanceTo(p), h = V3.r.domElement.clientHeight || 600; return Math.max(20, d * Math.tan(V3.cam.fov * Math.PI / 360) * 2 / h * 24); }
function chon3D(e) { if (!V3.c || !V3.c.mep) return; const rc = tia3D(e), ho = hit3D(rc);
  if (mTool === 'sel') { let s = ho ? ho.s : null;
    if (s && s.kind === 'route') { const r3 = V3.c.p3.routes3.find(r => r.src === s.src), p = V3.nguoc(ho.hit.point); if (r3) { const e0 = r3.pts3[0], e1 = r3.pts3[r3.pts3.length - 1], d0 = Math.hypot(p[0] - e0[0], p[1] - e0[1], p[2] - e0[2]), d1 = Math.hypot(p[0] - e1[0], p[1] - e1[1], p[2] - e1[2]), lim = Math.max(150, (r3.R || 20) * 4);
        if (Math.min(d0, d1) < lim) { const q = d0 <= d1 ? e0 : e1, j = (V3.c.joints3 || []).find(j => Math.hypot(j.q[0] - q[0], j.q[1] - q[1], j.q[2] - q[2]) < 5); s = { kind: 'dau', face: s.face, src: s.src, dau: d0 <= d1 ? 0 : 1, key: j && j.key, q }; } } }
    V3.sel = s; hetTuyen(); selT = null;
    if (s && s.src && D.p.room && s.face !== matHT()) doiMat(s.face);
    if (s && s.kind !== 'item') selT = s.src; V3.sel = s; veDN(); return; }
  if (mTool === 'del') { if (ho) xoa3D(ho.s); else toast('Chạm vào ống hoặc thiết bị cần xóa'); return; }
  let k, q, pt;
  if (ho && ho.s.face) { k = ho.s.face; pt = ho.hit.point; }
  else { const hs = rc.intersectObjects((V3.matPhang || []).map(x => x.mesh)), hp = hs.find(h => V3.DV(MATPHONG[h.object.userData.face].N).dot(rc.ray.direction) < 0) || hs[0]; if (!hp) return; k = hp.object.userData.face; pt = hp.point; }
  q = V3.nguoc(pt);
  if (mTool === 'fit') { let b = null, bd = Math.max(200, tol3(pt) * 1.5); (V3.c.joints3 || []).forEach(j => { if (lopTuyen(j.t) !== lopHT()) return; const d = Math.hypot(j.q[0] - q[0], j.q[1] - q[1], j.q[2] - q[2]); if (d < bd) { bd = d; b = j; } });
    if (!b) { toast('Chạm gần một điểm nối hoặc đầu ống'); return; } V3.sel = { kind: 'dau', key: b.key, q: b.q, face: k }; lam3D(); return; }
  if (D.p.room && k !== matHT()) doiMat(k);
  const [u, v] = uvMat(k, q); TOL3 = tol3(pt); try { datDN(u, v); } finally { TOL3 = 0; } }
function xoa3D(s) { const ds = dsMat(s.face), a = s.kind === 'item' ? ds.items : ds.routes, ix = a ? a.indexOf(s.src) : -1; if (ix < 0) return; a.splice(ix, 1); if (mRoute === s.src) mRoute = null; if (selT === s.src) selT = null; if (V3.sel && V3.sel.src === s.src) V3.sel = null; veDN(); toast('Đã xóa'); }
function bang3D() { const el = $('tk3Sel'), tb = $('tk3Tool'), lp = $('tk3Lop'); if (!el || !m3()) return;
  tb.style.display = 'flex'; tb.innerHTML = thanhDN(1); lp.style.display = 'flex';
  const l = lopHT(), vw = D.p.plan ? [['', 'Phối cảnh'], ['P', 'Nhìn từ trên']] : D.p.room ? [['', 'Phối cảnh'], ['A', 'Tường A'], ['B', 'Tường B'], ['C', 'Tường C'], ['D', 'Tường D'], ['T', 'Trần']] : [['', 'Phối cảnh'], ['A', 'Chính diện']];
  lp.innerHTML = Object.entries(LOPHT).map(([k, x]) => `<button class="${k === l ? 'act' : ''}" onclick="TK.lop('${k}')">${esc(x.n)}</button>`).join('') + `<select onchange="TK.nhin3D(this.value)">${vw.map(([k, n]) => `<option value="${k}" ${V3.nhin === k ? 'selected' : ''}>👁 ${n}</option>`).join('')}</select>`;
  const s = V3.sel, nut = (fn, t, c) => `<button class="btn sm ${c || ''}" onclick="${fn}">${t}</button>`; let h = '';
  if (s && s.kind === 'dau') { const j = (V3.c.joints3 || []).find(x => x.key === s.key), ds = j ? FITHE[HE(j.t)] : [];
    h = `<b>${s.src ? 'Đầu ống ' + (s.dau ? 'cuối' : 'đầu') : 'Điểm nối'}${j ? ' · ' + esc(tenTuyen(j.t, Math.max(...j.sz))) : ''}</b><div class="muted">Chọn phụ kiện lắp tại điểm này${s.src && mTool === 'sel' ? '. Chạm giữ quả cầu xanh rồi kéo để dời đầu ống.' : ''}</div>${j ? `<div class="tkChips" style="margin-top:6px">${ds.map(f => `<button class="${j.fit === f ? 'act' : ''}" onclick="TK.fit3D('${f}')">${esc(f === 'none' ? 'Để trống' : tenFit(f, j.t, j.sz))}${f === j.auto ? ' ·tự' : ''}</button>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:6px">${s.src ? nut('TK.veTiep3D()', '✏ Vẽ tiếp từ đầu này') : ''}${nut('TK.boChon3D()', '✕')}</div>`; }
  else if (s && s.kind === 'route' && selT === s.src) { const r = s.src;
    h = chonTuyenHtml() + (!D.p.plan ? `<label class="f">${s.face === 'T' ? 'Cách trần' : 'Cách tường'} (mm): <b id="tk3Off">${r.off != null ? r.off : 'tự động'}</b></label><input type="range" min="0" max="${s.face === 'T' ? 1500 : 600}" step="10" value="${r.off != null ? r.off : 30}" oninput="TK.sua3D('off',this.value,1)" onchange="TK.sua3D('off',this.value)" style="width:100%"><div class="muted">Chạm giữ trên ống đang chọn rồi kéo để di chuyển cả tuyến.</div>` : `<div class="muted">Chạm giữ trên ống đang chọn rồi kéo để di chuyển cả tuyến.</div>`); }
  else if (s && s.kind === 'item') { const i = s.src, it = MEPI[i.t], P = s.face === 'P' || s.face === 'T';
    h = `<b>${esc(it.n)}</b> <span class="muted">· ${esc(MATPHONG[s.face] ? MATPHONG[s.face].n : '')}</span>${it.sizes ? `<div class="tkChips" style="margin-top:6px">${it.sizes.map(v => `<button class="${v === i.s ? 'act' : ''}" onclick="TK.sua3D('s','${v}')">${v.replace('x', '×')}</button>`).join('')}</div>` : ''}
      <div class="row" style="gap:6px;margin-top:6px;align-items:center"><span>${P ? 'X' : 'Cách trái'}</span><input type="number" style="width:84px" value="${Math.round(i.x)}" onchange="TK.tb3('x',this.value)"><span>${P ? 'Y' : 'Cách sàn'}</span><input type="number" style="width:84px" value="${Math.round(i.y)}" onchange="TK.tb3('y',this.value)"></div>
      <div class="muted">Chạm giữ thiết bị rồi kéo để di chuyển.</div><div class="row" style="margin-top:6px">${nut('TK.nhanBan3D()', '⧉ Nhân bản')}${nut("TK.xoa3DSel()", 'Xóa', 'bad')}${nut('TK.boChon3D()', '✕')}</div>`; }
  else if (mTool !== 'sel') { const tt = mTool.startsWith('r:') ? mTool.slice(2) : null, m = tt && MEPR[tt], it = MEPI[mTool], mat = D.p.plan ? 'mặt bằng' : D.p.room ? 'tường hoặc trần' : 'tường';
    const ten = mTool === 'del' ? '🗑 Xóa' : mTool === 'fit' ? '🔧 Phụ kiện' : mTool === 'nhanh' ? '┳ Rẽ nhánh' : m ? tenTuyen(tt, mRoute && mRoute.t === tt ? coTuyen(mRoute) : coHT(tt)) : it ? it.n : '';
    const hd = mTool === 'del' ? 'Chạm vào ống hoặc thiết bị để xóa.' : mTool === 'fit' ? 'Chạm vào điểm nối, co, tê hoặc đầu ống để chọn phụ kiện.' : mTool === 'nhanh' ? 'Chạm vào ống có sẵn để lấy điểm rẽ, rồi chạm các điểm tiếp theo.' : m ? (mRoute ? `Đang vẽ: ${mRoute.pts.length} điểm. Chạm tiếp để thêm điểm, ✓ để kết thúc.` : `Chạm lên ${mat} để đặt điểm đầu, chạm tiếp các điểm sau. Chạm trúng thiết bị hoặc ống thì tự nối.`) : `Chạm lên ${mat} để đặt. Thiết bị tự lấy cao độ chuẩn.`;
    h = `<b>${esc(ten)}</b><div class="muted">${hd}</div>${m && m.sizes.length ? `<div class="tkChips" style="margin-top:6px">${m.sizes.map(v => `<button class="${String(mRoute && mRoute.t === tt ? coTuyen(mRoute) : coHT(tt)) === String(v) ? 'act' : ''}" onclick="TK.dnCo('${tt}','${v}')">${nhanCoDai(tt, v)}</button>`).join('')}</div>` : ''}${it && it.sizes ? `<div class="tkChips" style="margin-top:6px">${it.sizes.map(v => `<button class="${coHTI(mTool) === v ? 'act' : ''}" onclick="TK.dnCoI('${mTool}','${v}')">${v.replace('x', '×')}</button>`).join('')}</div>` : ''}
      ${m || mTool === 'nhanh' ? `<div class="row" style="margin-top:6px">${nut('TK.hetTuyen()', '✓ Kết thúc tuyến')}${nut('TK.hoanTac()', '↶ Hoàn tác')}</div>` : ''}`; }
  else h = `<div class="muted">✋ Chạm chọn ống, đầu ống hoặc thiết bị để sửa. Chạm lại rồi kéo để di chuyển. Kéo vùng trống để xoay, hai ngón để phóng to.</div>`;
  el.innerHTML = h; el.style.display = h ? 'block' : 'none'; const lg = $('tk3Leg'), lgH = (lg && lg.offsetHeight) || 30, tbB = lgH + 16; tb.style.bottom = `calc(env(safe-area-inset-bottom) + ${tbB}px)`; el.style.bottom = `calc(env(safe-area-inset-bottom) + ${tbB + tb.offsetHeight + 8}px)`; }
function nhin3D(k) { V3.nhin = k; if (!k) { V3.cam.fov = 35; goc3(); return; } const R = V3.c.p3.room, F = MATPHONG[k], L = R.L, S = R.S, H = R.H;
  const [lu, lv] = k === 'B' || k === 'D' ? [S, H] : k === 'T' || k === 'P' ? [L, S] : [L, H], o = [k === 'B' || k === 'C' ? L : 0, k === 'C' || k === 'D' ? S : 0, k === 'T' ? H : 0], c0 = [0, 1, 2].map(i => o[i] + F.U[i] * lu / 2 + F.V[i] * lv / 2);
  const ctr = V3.V(c0), n = V3.DV(F.N), ph = V3.c.p3.laPhong; V3.cam.fov = ph ? 70 : 35; const f = V3.cam.fov * Math.PI / 360, hf = Math.atan(Math.tan(f) * V3.cam.aspect);
  let d = Math.max(lv / 2 / Math.tan(f), lu / 2 / Math.tan(hf)) * 1.08; if (ph) d = Math.min(d, (k === 'A' || k === 'C' ? S : k === 'T' ? H : L) * .96);
  if (k === 'T' || k === 'P') { const up = V3.DV(F.V); V3.cam.position.copy(ctr).addScaledVector(n, d).addScaledVector(up, -d * .002); } else V3.cam.position.copy(ctr).addScaledVector(n, d);
  V3.ctl.target.copy(ctr); V3.cam.updateProjectionMatrix(); V3.ctl.update(); ve3(); }
function keo3Bat() { const box = $('tk3Box'); let K = null;
  box.addEventListener('pointerdown', e => { if (!m3() || mTool !== 'sel' || !V3.sel || !V3.sel.src || e.button > 0) return; const rc = tia3D(e), ho = hit3D(rc); if (!ho || ho.s.src !== V3.sel.src) return; const s = V3.sel;
    if (s.kind === 'dau') { const p = V3.nguoc(ho.hit.point); if (Math.hypot(p[0] - s.q[0], p[1] - s.q[1], p[2] - s.q[2]) > Math.max(200, tol3(ho.hit.point) * 1.5)) return; }
    K = { pl: new THREE.Plane().setFromNormalAndCoplanarPoint(V3.DV(MATPHONG[s.face].N), ho.hit.point), p0: uvMat(s.face, V3.nguoc(ho.hit.point)), s, id: e.pointerId, goc: s.kind === 'item' ? [s.src.x, s.src.y] : s.src.pts.map(p => [p[0], p[1]]), mv: 0 };
    V3.ctl.enabled = false; e.stopPropagation(); }, true);
  addEventListener('pointermove', e => { if (!K || e.pointerId !== K.id) return; const p = new THREE.Vector3(); if (!tia3D(e).ray.intersectPlane(K.pl, p)) return; const [u, v] = uvMat(K.s.face, V3.nguoc(p)), g = D.p.grid ?? 100;
    let du = u - K.p0[0], dv = v - K.p0[1]; if (g) { du = Math.round(du / g) * g; dv = Math.round(dv / g) * g; } else { du = Math.round(du); dv = Math.round(dv); }
    const s = K.s; if (s.kind === 'item') { s.src.x = K.goc[0] + du; s.src.y = K.goc[1] + dv; } else if (s.kind === 'dau') { const n = s.src.pts.length, i = s.dau ? n - 1 : 0, nb = K.goc[s.dau ? n - 2 : 1]; let x = K.goc[i][0] + du, y = K.goc[i][1] + dv;
      if (nb && D.p.ortho !== false) { const a = Math.round(Math.atan2(y - nb[1], x - nb[0]) / (Math.PI / 4)) * (Math.PI / 4); if (Math.abs(Math.cos(a)) < 1e-6) x = nb[0]; else if (Math.abs(Math.sin(a)) < 1e-6) y = nb[1]; else { const Lp = Math.hypot(x - nb[0], y - nb[1]) * Math.SQRT1_2; x = nb[0] + Math.sign(Math.cos(a)) * Math.round(Lp); y = nb[1] + Math.sign(Math.sin(a)) * Math.round(Lp); } }
      s.src.pts[i] = [x, y]; } else s.src.pts.forEach((q, i) => { q[0] = K.goc[i][0] + du; q[1] = K.goc[i][1] + dv; });
    K.mv = 1; if (!K.raf) K.raf = requestAnimationFrame(() => { if (K) K.raf = 0; dung3D(D); ap3(); datMau3D(V3.sel, 1); ve3(); }); });
  const het = e => { if (!K || (e.pointerId != null && e.pointerId !== K.id)) return; const mv = K.mv; K = null; V3.ctl.enabled = true; if (mv) veDN(); };
  addEventListener('pointerup', het); addEventListener('pointercancel', het); }
function datMau3D(sel, on) { (V3.chon || []).forEach(g => { if (g.userData.sel && g.userData.sel.src === sel.src) g.traverse(x => { if (x.material && x.material.emissive) { if (on) { x.material = x.material.clone(); x.material.emissive = new THREE.Color(0x0a4cff); x.material.emissiveIntensity = .4; } } }); }); }
function veChon3D() { lam3D(); }
function sua3D(k, v, nhanh) { const s = V3.sel; if (!s) return; const src = s.src;
  const ds = s.face === (D.p.plan ? 'P' : D.p.room ? (D.p.mat || 'A') : 'A') ? D.p : (D.p.faces && D.p.faces[s.face]) || {};
  if (k === 'bo') { V3.sel = null; selT = null; veDN(); return; }
  if (k === 'xoa') { xoa3D(s); return; }
  if (k === 'mat') { V3.sel = null; dong3DX(); if (D.p.room) doiMat(s.face); return; }
  if (k === 'd') src.d = timCo(MEPR[src.t], v); if (k === 's') src.s = v; if (k === 'off') { src.off = +v; if ($('tk3Off')) $('tk3Off').textContent = v; } if (k === 'tudong') delete src.off;
  if (nhanh) { dung3D(D); ap3(); datMau3D(s, 1); ve3(); return; } veDN(); }
function ap3() { const t = V3.t || 0; for (const it of V3.items || []) { it.mesh.position.copy(it.base).addScaledVector(it.off, t); if (!V3.c.furn && !V3.c.mep && it.kind !== 'glass' && it.kind !== 'pano') it.mat.color.set(it.col); } ve3(); }
// ống, thiết bị điện nước: canh khung theo phần đã vẽ, không theo cả bức tường
function hopMep() { if (V3.c.p3 && V3.c.p3.laPhong) { const b = new THREE.Box3().setFromObject(V3.grp); return b; } const b = new THREE.Box3(), tuong = new Set((V3.items || []).filter(i => i.kind === 'wall').map(i => i.mesh)); V3.grp.children.forEach(o => { if (!tuong.has(o)) b.expandByObject(o); }); if (b.isEmpty()) b.setFromObject(V3.grp); const s = b.getSize(new THREE.Vector3()), m = Math.max(s.x, s.y) * .15 + 150; b.expandByVector(new THREE.Vector3(m, m, 0)); return b; }
function goc3() { if (!V3.grp || !V3.c?.ok) return; const M = V3.c.p3 && V3.c.p3.laPhong ? Math.max(V3.c.p3.room.L, V3.c.p3.room.S, V3.c.p3.room.H) : Math.max(V3.c.W, V3.c.H), bx = V3.c.mep ? hopMep() : new THREE.Box3().setFromObject(V3.grp), ctr = bx.getCenter(new THREE.Vector3()), r = bx.getBoundingSphere(new THREE.Sphere()).radius, dir = (V3.c.p3 && V3.c.p3.laPhong ? new THREE.Vector3(.35, 1.25, .8) : V3.t > .5 ? new THREE.Vector3(.85, .3, 1) : new THREE.Vector3(.45, .2, 1)).normalize(), fov = V3.cam.fov * Math.PI / 180, asp = Math.max(.5, Math.min(1, V3.cam.aspect));
  V3.cam.position.copy(ctr).addScaledVector(dir, r / Math.sin(fov / 2) / asp * .92); V3.ctl.target.copy(ctr); V3.cam.near = M / 100; V3.cam.far = M * 30; V3.cam.updateProjectionMatrix(); V3.ctl.update(); ve3(); }
async function chup3D(d, x, nhan) { if (!(await init3D())) return null; dung3D(d); V3.t = x; ap3(); co3(1400 / V3.r.getPixelRatio(), 1000 / V3.r.getPixelRatio()); goc3();
  if (!nhan) return V3.r.domElement.toDataURL('image/png');
  const src = V3.r.domElement, cv = document.createElement('canvas'); cv.width = src.width; cv.height = src.height; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(src, 0, 0);
  const k = cv.width / 1400; g.font = `700 ${Math.round(17 * k)}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle';
  diemNhan(cv.width, cv.height).forEach(n => { const r = (String(n.so).length > 2 ? 17 : 14) * k; g.beginPath(); g.arc(n.x, n.y, r, 0, 7); g.fillStyle = String(n.so)[0] === 'K' ? '#e0f2fb' : '#ffd84d'; g.fill(); g.lineWidth = 2 * k; g.strokeStyle = '#222'; g.stroke(); g.fillStyle = '#111'; g.fillText(n.so, n.x, n.y + k); });
  return cv.toDataURL('image/jpeg', .92); }
async function mo3D() {
  if (D && D.p.plan) await taiNen(D.p.plan.nenId);
  if (!(await init3D())) return; $('tk3').classList.add('on'); $('tk3X').style.display = kindOf(D) === 'dn' ? 'none' : ''; const b = $('tk3Box'); co3(b.clientWidth, b.clientHeight); dung3D(D); V3.t = 0; V3.dich = 0; if (V3.nhan == null) V3.nhan = true; nut3(); ap3(); V3.cam.fov = 35; V3.nhin = ''; goc3(); if (V3.c && V3.c.mep) { V3.sel = null; selT = null; lam3D(); } else { $('tk3Tool').style.display = 'none'; $('tk3Lop').style.display = 'none'; }
}
function nhan3D() { V3.nhan = !V3.nhan; if (V3.nhan && !V3.dich) no3D(1); else { nut3(); ve3(); } }
function no3D(to) { const s = V3.t || 0, t0 = performance.now(); V3.dich = to; nut3(); const st = n => { const k = Math.min(1, (n - t0) / 600); V3.t = s + (to - s) * (1 - Math.pow(1 - k, 3)); ap3(); if (k < 1) requestAnimationFrame(st); else goc3(); }; requestAnimationFrame(st); }
function nut3() { $('tk3A').classList.toggle('act', !V3.dich); $('tk3X').classList.toggle('act', !!V3.dich); $('tk3N').classList.toggle('act', !!V3.nhan); $('tk3N').style.display = V3.c && !V3.c.mep && !V3.c.furn ? '' : 'none'; $('tk3M').style.display = V3.c && V3.c.mep ? '' : 'none'; $('tk3A').style.display = V3.c && V3.c.mep ? 'none' : ''; $('tk3M').classList.toggle('act', V3.mauHT !== false); }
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
const tenDV = () => (window.dvTen && dvTen()) || NCC, dongDV = () => (window.dvDong && dvDong()) || NCC, chanTen = () => (window.dvTen && dvTen()) || 'MachTech Khảo sát';
// tiêu đề đơn vị ở đầu mỗi trang PDF
function dauDV(auto) { const d = window.DV ? DV() : {}; if (!d.ten) return ''; const ct = [d.dc, d.sdt ? 'ĐT ' + d.sdt : '', d.email, d.mst ? 'MST ' + d.mst : '', d.web].filter(Boolean).join(' · ');
  return `<div class="dvHd${auto ? ' a' : ''}">${d.logo ? `<img src="${d.logo}">` : ''}<div><b>${esc(d.ten)}</b><span>${esc(ct)}</span></div></div>`; }
function cauHinh() { const cf = DB.cfg.tk = DB.cfg.tk || {}; const d = { barLen: 6000, kerf: 3, tamW: 1220, tamH: 2440, machVan: 4, vien: 10, giaCongKinh: 'Mài cạnh' }; for (const k in d) if (cf[k] == null) cf[k] = d[k]; return cf; }
let VT = 'th';
const byTxt = by => Object.entries(by || {}).map(([k, v]) => esc(k) + ': ' + fmt(v, 1)).join(', ');
const laDN = a => a.grp === 'mep' || /dây|ống|ổ cắm|công tắc|đèn|aptomat|vòi|lavabo|bồn|thoát|co |tê |cút|hộp nối/i.test(a.name);
function nhomPK(P) { const nt = [], dn = [], cua = []; P.acc.forEach(a => (a.grp === 'ntpk' ? nt : laDN(a) ? dn : cua).push(a)); return { cua, nt, dn }; }
function tongKinh(P) { return { n: P.glass.reduce((s, g) => s + g.qty, 0), m2: P.glass.reduce((s, g) => s + g.area, 0) }; }
function tongVan(P) { return { tam: P.van.reduce((s, v) => s + v.xep.sheets.length, 0), ct: P.van.reduce((s, v) => s + v.qty, 0), nep: P.van.reduce((s, v) => s + v.band, 0) / 1000 * 1.1 }; }
const tenVan = v => `${v.mat} ${fmt(v.t)} mm · ${v.mau}`;
// gộp chi tiết ván cùng tên + khổ để in bảng cắt
function bangVan(v) { const g = {}; v.items.forEach(it => { const k = it.name + '|' + it.w + '|' + it.h; const e = g[k] || (g[k] = { name: it.name, w: it.w, h: it.h, qty: 0, by: {} }); e.qty += it.qty; e.by[it.code] = (e.by[it.code] || 0) + it.qty; }); return Object.values(g).sort((a, b) => b.w * b.h - a.w * a.h); }
const MAUCT = { 'Hông': '#c9a97a', 'Nóc': '#b8925e', 'Đáy': '#b8925e', 'Hậu': '#e5e0d6', 'Vách ngăn': '#d4b98c', 'Đợt': '#e2c99c', 'Cánh': '#8fb7a5', 'Cánh lùa': '#8fb7a5', 'Mặt hộc kéo': '#9cc0d0', 'Ván chân': '#a08870', 'Tấm CNC': '#c6a1c9', 'Kệ treo': '#e2c99c' };
function svgTam(s, X) { const k = 0.25, W = X.SW * k, H = X.SH * k; return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg" style="background:#f7f3ea;border:1px solid #888"><rect x="0" y="0" width="${W}" height="${H}" fill="#f7f3ea" stroke="#666"/>${s.used.map(u => { const c = MAUCT[u.name.replace(/ \(ghép.*$/, '')] || '#d9c7a3', fs = Math.min(13, Math.max(6, Math.min(u.w, u.h) * k / 3.2)); return `<rect x="${u.x * k}" y="${u.y * k}" width="${u.w * k}" height="${u.h * k}" fill="${c}" stroke="#333" stroke-width=".6"/>${Math.min(u.w, u.h) * k > 14 ? `<text x="${(u.x + u.w / 2) * k}" y="${(u.y + u.h / 2) * k}" font-size="${fs}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" fill="#111">${esc(u.name.replace(/ \(ghép.*$/, ''))} ${Math.round(u.rot ? u.h : u.w)}×${Math.round(u.rot ? u.w : u.h)}</text>` : ''}`; }).join('')}</svg>`; }
function vatTuHtml() {
  const cf = cauHinh(), L = CT.tk || [];
  if (!L.length) return '<div class="empty">Chưa có thiết kế nào. Vào TK Cửa, TK Nội thất hoặc TK Điện nước để tạo.</div>';
  const P = project(L, cf), K = tongKinh(P), V = tongVan(P), G = nhomPK(P), tot = P.mats.reduce((s, m) => s + m.nBars, 0);
  const chips = [['th', 'Tổng hợp'], ['sat', 'Sắt · nẹp'], ['kinh', 'Kính'], ['van', 'Ván'], ['pk', 'Phụ kiện & điện nước']];
  let h = '<div class="seg vtSeg">' + chips.map(([k, l]) => `<button class="${VT === k ? 'act' : ''}" onclick="TK.vt('${k}')">${l}</button>`).join('') + '</div>';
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
  const P = duAnVan(D), V = tongVan(P), sets = +D.sets || 1, cf = cauHinh();
  if (!P.van.length) { el.innerHTML = '<div class="muted">Nhập rộng × cao để tính ván.</div>'; return; }
  const pk = P.acc.filter(a => a.grp === 'ntpk' && !/^Nẹp chỉ/.test(a.name));
  let h = '<div class="tkCards">' + P.van.map(v => `<div style="border-top-color:#c9a97a"><span>${esc(v.mat)} ${fmt(v.t)} mm</span><b>${v.xep.sheets.length} tấm</b><span>${v.qty} chi tiết · ${fmt(v.area, 2)} m² · dùng ${fmt(v.area / (v.xep.sheets.length * v.xep.SW * v.xep.SH / 1e6) * 100)}%${v.xep.qua.length ? ' · <span style="color:var(--bad)">' + v.xep.qua.length + ' quá khổ</span>' : ''}</span></div>`).join('')
    + `<div style="border-top-color:#c97c2a"><span>Nẹp chỉ cạnh</span><b>${fmt(V.nep, 1)} m</b><span>đã cộng hao hụt 10%</span></div></div>`;
  h += `<div class="muted" style="margin-bottom:6px">Tính cho ${sets} bộ · tấm ${cf.tamW} × ${cf.tamH} · mạch cưa ${cf.machVan} · viền ${cf.vien} (đổi ở tab Vật tư → Ván)</div>`;
  if (pk.length) h += `<table class="tkTbl"><tr><th>Phụ kiện</th><th class="n">Số lượng</th></tr>${pk.map(a => `<tr><td>${esc(a.name)}${a.size ? ' <span class="muted">' + esc(a.size) + '</span>' : ''}</td><td class="n"><b>${fmt(a.qty, 1)}</b> ${esc(a.unit)}</td></tr>`).join('')}</table>`;
  P.van.forEach(v => { h += `<details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Bảng cắt · ${esc(v.mat)} ${fmt(v.t)} mm</summary><table class="tkTbl"><tr><th>Chi tiết</th><th class="n">Dài × Rộng</th><th class="n">SL</th><th class="n">Nẹp</th></tr>${bangVan(v).map(r => { const pn = (calc(D).panels || []).find(x => x.name === r.name && x.w === r.w && x.h === r.h); return `<tr><td>${esc(r.name)}</td><td class="n"><b>${fmt(r.w)} × ${fmt(r.h)}</b></td><td class="n">${r.qty}</td><td class="n muted">${pn && pn.band ? (pn.band >= 2 * (r.w + r.h) - 2 ? '4 cạnh' : '1 cạnh') : '–'}</td></tr>`; }).join('')}</table></details>
    <details><summary class="muted" style="cursor:pointer">Sơ đồ xếp tấm (${v.xep.sheets.length})</summary><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">${v.xep.sheets.map((s, i) => `<div style="text-align:center;font-size:12px">${svgTam(s, v.xep).replace(/width="[\d.]+" height="[\d.]+"/, 'width="96"')}<br>Tấm ${i + 1} · ${fmt(s.fill * 100)}%</div>`).join('')}</div></details>`; });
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
      + P.van.map(v => `<h2>${esc(tenVan(v))} · bảng cắt</h2>` + tb(['Chi tiết', '<b>Dài × Rộng</b>', 'SL', 'Mã'], bangVan(v).map(x => [esc(x.name), `<b>${fmt(x.w)} × ${fmt(x.h)}</b>`, x.qty, byTxt(x.by)])) + (v.xep.qua.length ? `<p style="color:#b00">${v.xep.qua.length} chi tiết lớn hơn khổ tấm.</p>` : '')
).join('')
      + `<p>Mạch cưa ${cf.machVan} mm, chừa viền ${cf.vien} mm. Tổng nẹp chỉ ${fmt(V.nep, 1)} m (đã cộng 10%). Sơ đồ xếp tấm ở các trang sau.</p>`;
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
  if (!laPdf) { const r = [['Công trình', CT.ten], ['Địa chỉ', CT.diaChi || ''], ['Ngày', ngay], ['Đơn vị đặt', dongDV()], []]; ds.forEach(x => { if (k === 'th') r.push([TEN_PHAN[x]]); r.push(...phan(P, x, cf).r, []); }); guiFile(new Blob([csv(r)], { type: 'text/csv' }), ten + '.csv'); return; }
  const hd = t => `<h1>${t}</h1><p>Công trình: <b>${esc(CT.ten)}</b>${CT.diaChi ? ' · ' + esc(CT.diaChi) : ''} · Ngày ${ngay} · Đơn vị mm · Bên đặt: <b>${esc(dongDV())}</b></p>`;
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
$('tkDxf').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f && D) moMB(f); };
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
// ---------------------------------------------------------------- HỒ SƠ GỬI ĐI: bản vẽ sản xuất – lắp dựng cho thợ, phiếu yêu cầu vật tư
const HS = { loai: 'all', anh: false, lap: true, vt: true };
function hsCf() { const g = DB.cfg.hs = DB.cfg.hs || {}; return g; }
function hsCT() { const h = CT.hs = CT.hs || {}; h.bo = h.bo || {}; return h; }
function hsDs() { const h = hsCT(); return (CT.tk || []).filter(d => (HS.loai === 'all' || kindOf(d) === HS.loai)); }
function hsChon() { const h = hsCT(); return hsDs().filter(d => !h.bo[d.id]); }
const KIEU_TEN = d => { const c = calc(d); return c.t ? c.t.name : ''; };
const NHOM_TEN = { cua: 'Cửa', nt: 'Nội thất', dn: 'Điện nước' };
const NGAY = () => new Date().toLocaleDateString('vi-VN');
const LAP = {
  cua: ['Đo lại ô chờ: rộng, cao và 2 đường chéo. Lệch quá 5 mm thì báo lại trước khi lắp.', 'Đặt khung, căn thẳng đứng và thăng bằng (nivo hoặc máy laser), chèn nêm giữ.', 'Bắt vít nở hoặc pát liên kết: cách góc 150–200 mm, khoảng cách giữa các điểm không quá 600 mm.', 'Chèn foam hoặc vữa khe hở, bắn silicon chống thấm mặt ngoài.', 'Lắp cánh, kính, phụ kiện; chỉnh khe hở đều, cánh đóng mở êm, khóa vào ngàm.', 'Vệ sinh, bóc màng bảo vệ, chụp ảnh hoàn thiện, bàn giao.'],
  nt: ['Kiểm tra tường, sàn phẳng; vị trí ổ điện, ống nước phía sau tủ.', 'Lắp thùng theo thứ tự trên bản vẽ, cân chỉnh chân cho thăng bằng.', 'Liên kết các thùng với nhau, bắt vít vào tường (tủ treo dùng ke hoặc ray treo chịu lực).', 'Lắp mặt đá hoặc nóc, ván chân, nẹp kết thúc.', 'Lắp cánh, ngăn kéo, tay nắm; chỉnh bản lề cho khe đều 2–3 mm.', 'Bắn silicon khe sát tường, vệ sinh, chụp ảnh hoàn thiện, bàn giao.'],
  dn: ['Đánh dấu tuyến ống, dây và vị trí thiết bị theo cao độ trên bản vẽ.', 'Cắt rãnh, đi ống và dây đúng chủng loại, tiết diện; không nối dây trong ống.', 'Cố định ống, hộp đế. Ống cấp nước thử áp 1,5 lần áp làm việc, giữ ít nhất 30 phút trước khi trát.', 'Kiểm tra thông mạch, cách điện; đánh số dây tại tủ điện.', 'Chụp ảnh toàn bộ tuyến trước khi trát để lưu hồ sơ.', 'Lắp thiết bị, thử vận hành, bàn giao.']
};
function hsGiaoDien() {
  const h = hsCT(), cf = hsCf(), ds = hsDs(), chon = hsChon(), all = CT.tk || [];
  if (!all.length) return '<div class="empty">Chưa có thiết kế nào.<br>Vào <b>Cửa</b>, <b>Nội thất</b> hoặc <b>Điện nước</b> để thiết kế, xong quay lại đây để gửi bản vẽ cho thợ và phiếu vật tư.</div>';
  const dem = k => all.filter(d => kindOf(d) === k).length;
  const chips = [['all', 'Tất cả ' + all.length], ...['cua', 'nt', 'dn'].filter(k => dem(k)).map(k => [k, NHOM_TEN[k] + ' ' + dem(k)])];
  let s = `<div class="rib inl">${nutR('📐', 'Bản vẽ gửi thợ', 'TK.hsXuat()', 'pri', 'Bản vẽ sản xuất + lắp dựng, một file PDF')}${nutR('📋', 'Phiếu vật tư', 'TK.pycXuat(1)', '', 'Phiếu yêu cầu vật tư PDF')}${SEP}${nutR('💾', 'Sao lưu', 'xuatSaoLuu(0)')}</div>`;
  s += `<div class="tkChips">${chips.map(([k, l]) => `<button class="${HS.loai === k ? 'act' : ''}" onclick="TK.hsLoai('${k}')">${l}</button>`).join('')}</div>`;
  s += `<div class="card"><h2>Chọn hạng mục <span class="muted" style="font-weight:400">${chon.length}/${ds.length}</span> <button class="btn sm" style="float:right" onclick="TK.hsTatCa()">${chon.length === ds.length ? 'Bỏ chọn hết' : 'Chọn hết'}</button></h2>`
    + ds.map(d => `<label class="hsItem"><input type="checkbox" ${h.bo[d.id] ? '' : 'checked'} onchange="TK.hsBo('${d.id}',!this.checked)"><span><b>${esc(d.code || '?')}</b> ${esc(KIEU_TEN(d))}<small>${esc(NHOM_TEN[kindOf(d)])}${d.loc ? ' · ' + esc(d.loc) : ''} · ${fmt(d.W)} × ${fmt(d.H)} · ${+d.sets || 1} bộ</small></span></label>`).join('') + '</div>';
  s += `<details class="card sec" open><summary><h2>📐 Bản vẽ sản xuất – lắp dựng</h2></summary>
    <div class="tk2"><div><label class="f">Gửi cho</label><input type="text" value="${esc(h.guiCho || '')}" placeholder="Tổ thợ / xưởng" onchange="TK.hsSet('guiCho',this.value)"></div><div><label class="f">Người lập</label><input type="text" value="${esc(cf.nguoi || '')}" onchange="TK.hsCfg('nguoi',this.value)"></div></div>
    <label class="f">Ghi chú cho thợ</label><input type="text" value="${esc(h.ghiChu || '')}" placeholder="VD: lắp xong trước 15/1, màu theo mẫu đã duyệt" onchange="TK.hsSet('ghiChu',this.value)">
    <div class="hsOpt"><label><input type="checkbox" ${HS.lap ? 'checked' : ''} onchange="TK.hsOpt('lap',this.checked)"> Trang lắp dựng</label><label><input type="checkbox" ${HS.vt ? 'checked' : ''} onchange="TK.hsOpt('vt',this.checked)"> Kèm phiếu cắt, vật tư</label><label><input type="checkbox" ${HS.anh ? 'checked' : ''} onchange="TK.hsOpt('anh',this.checked)"> Ảnh hiện trạng + 3D ${info('Thêm ảnh ghép và mô hình 3D mỗi hạng mục. File nặng và xuất chậm hơn.')}</label></div>
    <div class="row" style="margin-top:10px"><button class="btn pri" onclick="TK.hsXuat()">📄 Xuất PDF gửi thợ</button><button class="btn" onclick="TK.hsTin()">💬 Tin nhắn kèm</button></div>
    <div class="muted" style="font-size:12px;margin-top:6px">${h.lan ? 'Đã phát hành ' + h.lan + ' lần, lần gần nhất ' + new Date(h.ngay).toLocaleString('vi-VN') + '. Lần tới ghi “Lần ' + (h.lan + 1) + '”.' : 'Chưa phát hành lần nào.'}</div></details>`;
  s += pycGiaoDien();
  return s;
}
// ---- bản vẽ sản xuất – lắp dựng
function trangLap(d, n, thumb) {
  const k = kindOf(d), c = calc(d), p = c.p || {}, sets = +d.sets || 1, pg = trangCua(d);
  const info = [['Vị trí', d.loc || '—'], ['Trang khảo sát', pg ? pg.ten : '—'], ['Kích thước theo số đo', `${fmt(d.W)} × ${fmt(d.H)} mm`], ['Số bộ', sets]];
  if (k === 'nt' && c.F) info.push(['Vị trí đặt', `cách trái ${fmt(c.F.X)}, cách sàn ${fmt(c.F.Y)}${c.F.Z ? ', nhô/lùi ' + fmt(c.F.Z) : ''}`]);
  if (k === 'cua' && (c.t.kind === 'swing' || c.t.kind === 'combo')) info.push(['Hướng mở (ngoài nhìn vào)', `bản lề ${p.hinge === 'L' ? 'trái' : 'phải'}, ${p.swing === 'in' ? 'mở vào trong' : 'mở ra ngoài'}`]);
  if (k === 'dn') info.push(['Khối lượng tuyến', (c.routes || []).map(r => `${MEPR[r.t].n} ${fmt(r.len / 1000, 2)} m`).join('; ') || '—']);
  return `<div class="pg"><h1>LẮP DỰNG · ${esc(d.code)}</h1><p>Công trình: <b>${esc(CT.ten)}</b>${CT.diaChi ? ' · ' + esc(CT.diaChi) : ''} · ${esc(KIEU_TEN(d))} · Đơn vị mm</p>
    <table>${info.map(([a, b]) => `<tr><td style="width:190px;color:#555">${esc(a)}</td><td><b>${esc(String(b))}</b></td></tr>`).join('')}</table>
    ${thumb ? `<h2>Hiện trạng tại vị trí lắp</h2><img src="${thumb}" style="max-height:330px">` : ''}
    <h2>Trình tự lắp</h2><ol style="margin:0;padding-left:20px">${LAP[k].map(x => `<li style="margin:3px 0">${esc(x)}</li>`).join('')}</ol>
    <p style="margin-top:8px"><b>Lưu ý:</b> sai khác giữa bản vẽ và hiện trạng phải báo lại trước khi gia công, lắp đặt.</p>
    <table style="margin-top:22px;border:0"><tr>${['Thợ nhận bản vẽ', 'Ngày lắp xong', 'Nghiệm thu'].map(t => `<td style="border:0;text-align:center;width:33%">${t}<br><br><br><br>…………………………</td>`).join('')}</tr></table>
    <div class="ft"><span>${esc(chanTen())} · ${esc(CT.ten)} · ${esc(d.code)}</span><span>Trang ${n}</span></div></div>`;
}
async function hsXuat() {
  const L = hsChon(); if (!L.length) { toast('Chưa chọn hạng mục nào'); return; }
  const h = hsCT(), cf = hsCf(), lan = (h.lan || 0) + 1, ngay = NGAY();
  toast('Đang dựng hồ sơ ' + L.length + ' hạng mục…', 15000);
  const giu = D, pages = [];
  try {
    for (const d of L) {
      D = d; if (d.p && d.p.plan) { try { await taiNen(d.p.plan.nenId); } catch (e) { } }
      let pp = await trangBanVe(d, { anh: HS.anh });
      if (!HS.anh) pp = pp.filter(x => !/· (PHỐI CẢNH|ẢNH GHÉP · 3D)<\/h1>|3 · TÁCH RỜI<\/h1>/.test(x));
      pages.push(...pp);
      if (HS.lap) { const pg = trangCua(d); pages.push(trangLap(d, 0, pg && pg.thumb)); }
    }
  } finally { D = giu; }
  if (HS.vt) { const kc = cauHinh(), P = project(L, kc), hd = t => `<h1>${t}</h1><p>Công trình: <b>${esc(CT.ten)}</b> · Ngày ${ngay} · Đơn vị mm</p>`;
    ['sat', 'kinh', 'van', 'pk'].filter(x => x === 'sat' ? P.mats.length : x === 'kinh' ? P.glass.length : x === 'van' ? P.van.length : P.acc.length).forEach(x => { const q = phan(P, x, kc); pages.push(`<div class="auto">${hd(TEN_PHAN[x])}${q.html}</div>`, ...q.extra); }); }
  // đánh số trang liên tục, trang 1 là bìa
  let so = 1; const tong = pages.length + 1;
  const ds = pages.map(x => { so++; return x.replace(/<span>Trang [^<]*<\/span><\/div>/, `<span>Trang ${so}</span></div>`); });
  const tt = {}; so = 1; pages.forEach(x => { so++; const m = x.match(/<h1>([^<]*)<\/h1>/); const code = L.find(d => m && m[1].includes(' ' + d.code) || (m && m[1].endsWith(d.code))); if (code && !tt[code.id]) tt[code.id] = so; });
  const bia = `<div class="pg"><div style="display:flex;justify-content:space-between;font-size:12px;color:#555"><span>${window.DV && DV().ten ? '' : esc(tenDV())}</span><span>Lần ${lan} · ${ngay}</span></div>
    <h1 style="font-size:26px;margin-top:26px;text-align:center">HỒ SƠ SẢN XUẤT – LẮP DỰNG</h1><p style="text-align:center;font-size:15px;margin:4px 0 18px"><b>${esc(CT.ten)}</b>${CT.diaChi ? '<br>' + esc(CT.diaChi) : ''}</p>
    <table><tr><td style="width:150px;color:#555">Gửi cho</td><td><b>${esc(h.guiCho || '')}</b></td></tr><tr><td style="color:#555">Người lập</td><td>${esc(cf.nguoi || '')}</td></tr><tr><td style="color:#555">Ngày phát hành</td><td>${ngay} · lần ${lan}</td></tr>${h.ghiChu ? `<tr><td style="color:#555">Ghi chú</td><td><b>${esc(h.ghiChu)}</b></td></tr>` : ''}</table>
    <h2>Danh mục hạng mục (${L.length})</h2><table><tr><th>STT</th><th>Mã</th><th>Hạng mục</th><th>Vị trí</th><th>Kích thước</th><th>Bộ</th></tr>${L.map((d, i) => `<tr><td>${i + 1}</td><td><b>${esc(d.code)}</b></td><td>${esc(NHOM_TEN[kindOf(d)])} · ${esc(KIEU_TEN(d))}</td><td>${esc(d.loc || '')}</td><td>${fmt(d.W)} × ${fmt(d.H)}</td><td>${+d.sets || 1}</td></tr>`).join('')}</table>
    <h2>Quy định chung</h2><ol style="margin:0;padding-left:20px;font-size:12.5px"><li>Kích thước ghi bằng mm, đo tại hiện trạng. Kiểm tra lại ô chờ trước khi gia công.</li><li>Sai khác giữa bản vẽ và hiện trạng phải báo người lập trước khi làm.</li><li>Vật liệu, màu sắc, phụ kiện theo bản vẽ; thay đổi phải được đồng ý.</li><li>Bản vẽ lần mới thay thế lần trước. Hủy bản cũ tránh nhầm.</li></ol>
    <table style="margin-top:30px;border:0"><tr><td style="border:0;text-align:center;width:50%">Người lập<br><br><br><br>${esc(cf.nguoi || '…………………………')}</td><td style="border:0;text-align:center">Thợ / xưởng nhận<br><br><br><br>…………………………</td></tr></table>
    <div class="ft"><span>${esc(chanTen())} · ${esc(CT.ten)}</span><span>Trang 1</span></div></div>`;
  await taoPDF([bia, ...ds], `ho-so-sx-lap-dung-${slug(CT.ten)}-lan${lan}.pdf`);
  h.lan = lan; h.ngay = Date.now(); CT.sua = Date.now(); luu(); if (TAB === 'hs') moCT(CT.id);
}
function hsTinText() {
  const h = hsCT(), L = hsChon(), lan = h.lan || 1;
  return `${h.guiCho ? 'Gửi ' + h.guiCho + ',\n' : ''}Hồ sơ sản xuất – lắp dựng công trình ${CT.ten}${CT.diaChi ? ' (' + CT.diaChi + ')' : ''}, lần ${lan}, ngày ${NGAY()}:\n` + L.map((d, i) => `${i + 1}. ${d.code} ${KIEU_TEN(d)}${d.loc ? ' – ' + d.loc : ''}: ${fmt(d.W)}×${fmt(d.H)} mm, ${+d.sets || 1} bộ`).join('\n') + (h.ghiChu ? '\nGhi chú: ' + h.ghiChu : '') + '\nKiểm tra lại ô chờ trước khi gia công, sai khác báo lại. Nhận được vui lòng xác nhận.';
}
async function chiaSeChu(t) { try { if (navigator.share) { await navigator.share({ text: t }); return; } } catch (e) { if (e && e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(t); toast('Đã chép tin nhắn, dán vào Zalo'); } catch (e) { moModal('<h2>Tin nhắn <button class="ib x" onclick="dongModal()">✕</button></h2><textarea style="width:100%;height:260px">' + esc(t) + '</textarea>'); } }
// ---- phiếu yêu cầu vật tư
function pycDongTuDong(L) {
  const kc = cauHinh(), P = project(L, kc), G = nhomPK(P), out = [];
  P.mats.forEach(m => out.push({ key: 'sat|' + tenNhom(m) + '|' + m.color, nhom: 'Sắt hộp, nhôm, nẹp', ten: tenNhom(m), qc: `${m.color || ''} · cây ${fmt(P.L)} mm`.replace(/^ · /, ''), dvt: 'cây', sl: m.nBars, dung: '', gc: `${m.count} đoạn, ${fmt(m.total / 1000, 1)} m` }));
  P.glass.forEach(g => out.push({ key: 'kinh|' + g.type + g.color + g.thk + '|' + g.w + 'x' + g.h, nhom: 'Kính', ten: `${/^kính/i.test(g.type) ? '' : 'Kính '}${g.type} ${g.color} ${fmt(g.thk, 1)} mm`, qc: `${fmt(g.w, 1)} × ${fmt(g.h, 1)}`, dvt: 'tấm', sl: g.qty, dung: byCsvT(g.by), gc: `${fmt(g.area, 2)} m² · ${kc.giaCongKinh || ''}` }));
  P.van.forEach(v => out.push({ key: 'van|' + v.mat + v.t + v.mau, nhom: 'Ván', ten: `Ván ${v.mat} ${fmt(v.t)} mm`, qc: `${v.mau} · ${kc.tamW} × ${kc.tamH}`, dvt: 'tấm', sl: v.xep.sheets.length, dung: '', gc: `${v.qty} chi tiết, ${fmt(v.area, 1)} m²` }));
  const V = tongVan(P); if (V.nep > 0) out.push({ key: 'nep', nhom: 'Ván', ten: 'Nẹp chỉ cạnh', qc: 'theo màu ván', dvt: 'm', sl: Math.ceil(V.nep), dung: '', gc: 'đã cộng hao hụt 10%' });
  [['Phụ kiện cửa', G.cua], ['Phụ kiện nội thất', G.nt], ['Vật tư điện nước', G.dn]].forEach(([t, A]) => A.forEach(a => { if (/^Nẹp chỉ/.test(a.name)) return; out.push({ key: 'pk|' + a.name + '|' + (a.len || a.size || ''), nhom: t, ten: a.name, qc: a.len ? 'dài ' + fmt(a.len, 1) : (a.size || ''), dvt: a.unit, sl: Math.round(a.qty * 100) / 100, dung: byCsvT(a.by), gc: a.note || '' }); }));
  return out;
}
const byCsvT = by => Object.keys(by || {}).join(', ');
function pycCT() { const q = CT.pyc = CT.pyc || {}; q.sua = q.sua || {}; q.them = q.them || []; CT.pycDs = CT.pycDs || []; return q; }
function pycSo() { const d = new Date(), y = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); return 'PYC-' + y + '-' + String((CT.pycDs || []).length + 1).padStart(2, '0'); }
function pycDong() { const q = pycCT(); return [...pycDongTuDong(hsChon()).map(r => ({ ...r, ...(q.sua[r.key] || {}) })), ...q.them.map((r, i) => ({ nhom: 'Khác', dung: '', gc: '', ...r, key: 'them|' + i, them: i }))]; }
let PYCK = [];
function pycGiaoDien() {
  const q = pycCT(), cf = hsCf(), R = pycDong(), dem = R.filter(r => !r.bo).length; PYCK = R.map(r => r.key);
  let nhom = '';
  const rows = R.map(r => { const hd = r.nhom !== nhom ? `<tr><td colspan="3" class="muted" style="padding-top:8px;font-weight:600">${esc(nhom = r.nhom)}</td></tr>` : '';
    return hd + `<tr style="${r.bo ? 'opacity:.4' : ''}"><td style="width:26px"><input type="checkbox" ${r.bo ? '' : 'checked'} onchange="TK.pycSua(${PYCK.indexOf(r.key)},'bo',!this.checked)"></td><td>${r.them != null ? `<input type="text" value="${esc(r.ten || '')}" placeholder="Tên vật tư" onchange="TK.pycSua(${PYCK.indexOf(r.key)},'ten',this.value)"><input type="text" value="${esc(r.qc || '')}" placeholder="Quy cách" style="margin-top:4px" onchange="TK.pycSua(${PYCK.indexOf(r.key)},'qc',this.value)">` : `<b>${esc(r.ten)}</b><small class="muted" style="display:block">${esc([r.qc, r.gc].filter(Boolean).join(' · '))}</small>`}<input type="text" class="pycGc" value="${esc(r.ghi || '')}" placeholder="Ghi chú" onchange="TK.pycSua(${PYCK.indexOf(r.key)},'ghi',this.value)"></td><td style="width:108px"><div style="display:flex;gap:4px;align-items:center"><input type="number" inputmode="decimal" value="${r.sl}" style="width:64px;text-align:right" onchange="TK.pycSua(${PYCK.indexOf(r.key)},'sl',this.value)">${r.them != null ? `<input type="text" value="${esc(r.dvt || '')}" placeholder="ĐVT" style="width:40px" onchange="TK.pycSua(${PYCK.indexOf(r.key)},'dvt',this.value)">` : `<span class="muted">${esc(r.dvt)}</span>`}</div></td></tr>`; }).join('');
  return `<details class="card sec" open><summary><h2>📋 Phiếu yêu cầu vật tư</h2></summary>
    <div class="tk2"><div><label class="f">Số phiếu</label><input type="text" value="${esc(q.so || pycSo())}" onchange="TK.pycSet('so',this.value)"></div><div><label class="f">Ngày cần có</label><input type="date" value="${esc(q.ngayCan || '')}" onchange="TK.pycSet('ngayCan',this.value)"></div>
    <div><label class="f">Người đề nghị</label><input type="text" value="${esc(q.nguoi || cf.nguoi || (window.DV ? DV().nguoi : '') || '')}" onchange="TK.pycSet('nguoi',this.value)"></div><div><label class="f">Gửi tới</label><input type="text" value="${esc(q.guiToi || cf.guiToi || '')}" placeholder="Kho / phòng vật tư / NCC" onchange="TK.pycSet('guiToi',this.value)"></div></div>
    <label class="f">Giao tại</label><input type="text" value="${esc(q.giaoTai != null ? q.giaoTai : CT.diaChi || '')}" onchange="TK.pycSet('giaoTai',this.value)">
    <label class="f">Số lượng theo ${hsChon().length} hạng mục đã chọn · ${dem} dòng ${info('Số lượng tự tính từ thiết kế. Sửa số, bỏ tick dòng đã có trong kho, thêm dòng vật tư khác. Bấm ↺ để tính lại.')}</label>
    ${R.length ? `<div style="overflow-x:auto"><table class="tkTbl pycTbl">${rows}</table></div>` : '<div class="muted">Các hạng mục đã chọn chưa có vật tư.</div>'}
    <div class="row" style="margin-top:8px"><button class="btn sm" onclick="TK.pycThem()">＋ Thêm dòng</button><button class="btn sm" onclick="TK.pycLai()">↺ Tính lại</button></div>
    <div class="row" style="margin-top:10px"><button class="btn pri" onclick="TK.pycXuat(1)">📄 Phiếu PDF</button><button class="btn" onclick="TK.pycXuat(0)">📊 Excel</button><button class="btn" onclick="TK.pycTin()">💬 Tin nhắn</button></div>
    ${CT.pycDs.length ? '<label class="f">Phiếu đã xuất</label>' + CT.pycDs.slice().reverse().map((x, j) => { const i = CT.pycDs.length - 1 - j; return `<div class="slRow"><div style="flex:1;min-width:0"><b>${esc(x.so)}</b><span class="muted">${new Date(x.ngay).toLocaleString('vi-VN')} · ${x.dong.length} dòng${x.guiToi ? ' · ' + esc(x.guiToi) : ''}</span></div><button class="btn sm" onclick="TK.pycCu(${i},1)">📄</button><button class="btn sm" onclick="TK.pycCu(${i},0)">📊</button></div>`; }).join('') : ''}</details>`;
}
function pycBan() { const q = pycCT(), cf = hsCf(); return { so: q.so || pycSo(), ngay: Date.now(), ngayCan: q.ngayCan || '', nguoi: q.nguoi || cf.nguoi || (window.DV ? DV().nguoi : '') || '', guiToi: q.guiToi || cf.guiToi || '', giaoTai: q.giaoTai != null ? q.giaoTai : CT.diaChi || '', dong: pycDong().filter(r => !r.bo && (r.ten || '').trim() && +r.sl > 0).map(r => ({ nhom: r.nhom, ten: r.ten, qc: r.qc || '', dvt: r.dvt || '', sl: +r.sl, dung: r.dung || '', gc: [r.ghi, r.gc].filter(Boolean).join(' · ') })) }; }
const ngayVN = s => s ? s.split('-').reverse().join('/') : '';
async function pycIn(b, laPdf) {
  const cf = hsCf(), ten = slug(b.so) + '-' + slug(CT.ten);
  if (!b.dong.length) { toast('Phiếu chưa có dòng vật tư nào'); return false; }
  if (!laPdf) { const r = [['PHIẾU YÊU CẦU VẬT TƯ'], ['Số', b.so], ['Ngày', new Date(b.ngay).toLocaleDateString('vi-VN')], ['Công trình', CT.ten], ['Giao tại', b.giaoTai], ['Người đề nghị', b.nguoi], ['Gửi tới', b.guiToi], ['Ngày cần có', ngayVN(b.ngayCan)], [], ['STT', 'Nhóm', 'Tên vật tư', 'Quy cách', 'ĐVT', 'Số lượng', 'Dùng cho', 'Ghi chú']];
    b.dong.forEach((x, i) => r.push([i + 1, x.nhom, x.ten, x.qc, x.dvt, phay(x.sl), x.dung, x.gc])); await guiFile(new Blob([csv(r)], { type: 'text/csv' }), ten + '.csv'); return true; }
  let nhom = '', i = 0;
  const rows = b.dong.map(x => (x.nhom !== nhom ? `<tr><td colspan="7" style="background:#f1f1f1;font-weight:700">${esc(nhom = x.nhom)}</td></tr>` : '') + `<tr><td style="text-align:center">${++i}</td><td><b>${esc(x.ten)}</b></td><td>${esc(x.qc)}</td><td style="text-align:center">${esc(x.dvt)}</td><td style="text-align:right;font-size:14px"><b>${fmt(x.sl, 2)}</b></td><td>${esc(x.dung)}</td><td>${esc(x.gc)}</td></tr>`).join('');
  const page = `<div class="auto"><div style="display:flex;justify-content:space-between;font-size:12px"><span><b>${esc(tenDV())}</b></span><span>Số: <b>${esc(b.so)}</b><br>Ngày: ${new Date(b.ngay).toLocaleDateString('vi-VN')}</span></div>
    <h1 style="text-align:center;margin:14px 0 10px">PHIẾU YÊU CẦU VẬT TƯ</h1>
    <table style="margin-bottom:10px"><tr><td style="width:120px;color:#555">Công trình</td><td><b>${esc(CT.ten)}</b></td><td style="width:110px;color:#555">Người đề nghị</td><td><b>${esc(b.nguoi)}</b></td></tr><tr><td style="color:#555">Giao tại</td><td>${esc(b.giaoTai)}</td><td style="color:#555">Gửi tới</td><td>${esc(b.guiToi)}</td></tr><tr><td style="color:#555">Ngày cần có</td><td><b>${ngayVN(b.ngayCan) || '…………'}</b></td><td style="color:#555">Số dòng</td><td>${b.dong.length}</td></tr></table>
    <table style="border:1px solid #999"><tr style="background:#e8e8e8"><th style="width:32px">STT</th><th>Tên vật tư</th><th>Quy cách</th><th style="width:44px">ĐVT</th><th style="width:70px;text-align:right">Số lượng</th><th>Dùng cho</th><th>Ghi chú</th></tr>${rows}</table>
    <p style="margin-top:8px;font-size:12px">Số lượng tính từ thiết kế, đã làm tròn lên theo cây, tấm nguyên. Kho/NCC kiểm tra tồn và báo lại nếu thiếu hoặc thay thế chủng loại.</p>
    <table style="margin-top:22px;border:0"><tr>${['Người đề nghị', 'Kỹ thuật / giám sát', 'Thủ kho', 'Duyệt'].map((t, j) => `<td style="border:0;text-align:center;width:25%">${t}<br><span style="font-size:11px;color:#777">(ký, ghi rõ họ tên)</span><br><br><br><br>${j === 0 ? esc(b.nguoi) : ''}</td>`).join('')}</tr></table></div>`;
  await taoPDF([page], ten + '.pdf'); return true;
}
async function pycXuat(laPdf) {
  const b = pycBan(); if (!(await pycIn(b, laPdf))) return;
  const q = pycCT(), cu = CT.pycDs.find(x => x.so === b.so); if (cu) Object.assign(cu, b); else CT.pycDs.push(b);
  q.so = ''; q.sua = {}; q.them = []; CT.sua = Date.now(); luu(); if (TAB === 'hs') moCT(CT.id);
}
function pycTinText(b) { return `PHIẾU YÊU CẦU VẬT TƯ ${b.so}\nCông trình: ${CT.ten}${b.giaoTai ? '\nGiao tại: ' + b.giaoTai : ''}${b.ngayCan ? '\nCần có: ' + ngayVN(b.ngayCan) : ''}${b.nguoi ? '\nNgười đề nghị: ' + b.nguoi : ''}\n` + b.dong.map((x, i) => `${i + 1}. ${x.ten}${x.qc ? ' (' + x.qc + ')' : ''}: ${fmt(x.sl, 2)} ${x.dvt}`).join('\n'); }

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
  anhMoi(k) { const f = $('tkFile'); f.dataset.k = k; f.click(); },
  async docLai() { const pg = trangCua(D); if (!pg || !IMGT) { toast('Thiết kế này chưa có ảnh'); return; } toast('Đang đọc kích thước trên ảnh…', 20000);
    try { const daCo = (pg.segs || []).some(s => s.val > 0), r = await docVaoTrang(pg, IMGT); pg.tkDaDoc = 1; luu();
      if (r.W) D.W = r.W; if (r.H) D.H = r.H; if (r.goc) D.pts = r.goc.map(p => [p[0], p[1]]); const gc = apGhiChu(D, r.ghiChu); veBang();
      toast('Đọc ảnh: ' + tomTat(r) + (gc.length ? ' · ' + gc.join(', ') : '') + (daCo ? ' · nét đo cũ của trang giữ nguyên' : ''), 7000); } catch (e) { toast('Không đọc được số trên ảnh (cần mạng lần đầu)'); } },
  mo(id) { const d = (CT.tk || []).find(x => x.id === id); if (d) moTK(d); },
  dong() { if (!D) return; const goc = D.id ? JSON.stringify((CT.tk || []).find(x => x.id === D.id)) : null; hetTuyen(); if ((D.id ? goc !== JSON.stringify(D) : (D.W || D.H)) && confirm('Lưu thay đổi trước khi đóng?')) { luuTK().then(ok => { if (ok) dongTK(); }); return; } dongTK(); },
  sec(el) { SEC[el.dataset.k] = !el.open; },
  tbSua(k, v) { const i = selTB; if (!i) return; if (k === 's') i.s = v; else if (Number.isFinite(+v)) i[k] = Math.round(+v); veDN(); },
  tbDich(dx, dy) { const i = selTB; if (!i) return; const st = D.p.grid || 100; i.x = Math.min(D.W, Math.max(0, i.x + dx * st)); i.y = Math.min(D.H, Math.max(0, i.y + dy * st)); veDN(); },
  tbNhan() { const i = selTB; if (!i) return; const n = { ...i, x: Math.min(D.W, i.x + (D.p.grid || 100) * 3) }; delete n.no; D.p.items.push(n); selTB = n; veDN(); toast('Đã nhân bản'); },
  tbXoa() { const a = D.p.items || [], k = a.indexOf(selTB); if (k >= 0) a.splice(k, 1); selTB = null; veDN(); },
  tbBo() { selTB = null; veDN(); },
  tbNoi() { const i = selTB; if (!i) return; const t = ({ nl: 'pl', nn: 'pn', th: 't60', mang: 'lan', ct: 'd15', den: 'd15', mgc: 'gv', mgh: 'gv', sp: 'cc', tcc: 'cc' })[i.t] || Object.keys(MEPR).find(r => lopTuyen(r) === lopTB(i.t)); hetTuyen(); selTB = null; mTool = 'r:' + t; mRoute = { t, d: coHT(t), pts: [[i.x, i.y]] }; D.p.routes = D.p.routes || []; D.p.routes.push(mRoute); toast('Chạm các điểm tiếp theo để kéo dây'); veDN(); },
  luu: luuTK, menu: menuTK, pdf: pdfTK, tem: temTK,
  lam3D, nhin3D, boChon3D() { V3.sel = null; selT = null; veDN(); }, xoa3DSel() { if (V3.sel) xoa3D(V3.sel); },
  tb3(k, v) { const s = V3.sel; if (!s || s.kind !== 'item' || !Number.isFinite(+v)) return; s.src[k] = Math.round(+v); veDN(); },
  nhanBan3D() { const s = V3.sel; if (!s || s.kind !== 'item') return; const ds = dsMat(s.face), n = { ...s.src, x: s.src.x + (D.p.grid || 100) * 3 }; ds.items.push(n); V3.sel = { ...s, src: n }; veDN(); toast('Đã nhân bản, kéo để đặt lại vị trí'); },
  fit3D(f) { const s = V3.sel; if (!s || !s.key) return; const j = (V3.c.joints3 || []).find(x => x.key === s.key); D.p.fits = D.p.fits || {}; if (j && f === j.auto) delete D.p.fits[s.key]; else D.p.fits[s.key] = f; veDN(); },
  veTiep3D() { const s = V3.sel; if (!s || !s.src) return; if (D.p.room && s.face !== matHT()) doiMat(s.face); const r = (D.p.routes || []).find(x => x === s.src); if (!r) return; hetTuyen(); if (s.dau === 0) r.pts.reverse(); V3.sel = null; selT = null; mTool = 'r:' + r.t; mRoute = r; veDN(); },
  nhan3D, mo3D, dong3D: dong3DX, sua3D, doiMat, mau3D() { V3.mauHT = V3.mauHT === false; nut3(); dung3D(D); ap3(); if (V3.sel) datMau3D(V3.sel, 1); ve3(); },
  lop(k) { if (!LOPHT[k]) return; hetTuyen(); selT = null; D.p.lop = k; D.p.hien = { ...(D.p.hien || {}), [k]: true }; const r1 = Object.keys(MEPR).find(t => lopTuyen(t) === k); mTool = r1 ? 'r:' + r1 : 'sel'; veBang(); },
  hien(k) { const h = { ...(D.p.hien || {}) }; if (k === '*') Object.keys(LOPHT).forEach(x => h[x] = true); else if (k === '1') Object.keys(LOPHT).forEach(x => h[x] = x === lopHT()); else h[k] = h[k] === false; D.p.hien = h; veBang(); if ($('tk3').classList.contains('on')) { dung3D(D); ap3(); ve3(); } },
  tachLop(bo) { const cur = D.p.room ? (D.p.mat || 'A') : 'A', faces = { [cur]: D.p }; if (D.p.room) for (const k in (D.p.faces || {})) faces[k] = D.p.faces[k];
    const TUONG = ['dien', 'lan', 'pl', 'pn', 'thoat', 'cc', 'mc', 'gio', 'gvh'], TRAN = ['gio', 'gvh', 'mc', 'cc', 'thoat', 'pn', 'pl', 'dien', 'lan'], nua = r => { const m = MEPR[r.t], d = coTuyen(r); return m.k === 'gv' || m.k === 'mc' ? kt(d).h / 2 : m.k === 'day' || m.k === 'lan' ? ongLuon(r) / 2 : (+d / 2) * 1.25; };
    for (const k in faces) { const rs = (faces[k].routes || []); if (bo) { rs.forEach(r => delete r.off); continue; } const th = k === 'T' ? TRAN : TUONG; let acc = k === 'T' ? 60 : 4;
      th.forEach(g => { const a = rs.filter(r => NHOM(r.t) === g); if (!a.length) return; const h2 = Math.max(...a.map(nua)); a.forEach(r => r.off = Math.round(acc + h2)); acc += 2 * h2 + (k === 'T' ? 40 : 15); }); }
    veBang(); const n = calc(D).p3.va.length; toast(bo ? 'Đã trả về cách mặt tự động' : n ? 'Đã tách lớp, còn ' + n + ' chỗ va chạm (thường do hai ống cùng hệ cắt nhau)' : 'Đã tách lớp, hết va chạm'); },
  moMB() { $('tkDxf').click(); }, boMB, zoomDN,
  lopMB(n) { const P = D.p.plan; if (!P) return; const i = P.lop.indexOf(n); if (i >= 0) P.lop.splice(i, 1); else P.lop.push(n); veBang(); },
  caoMB(v) { if (D.p.plan && +v > 0) { D.p.plan.H = +v; veBang(); } },
  dnCao(t, v) { v = Math.round(+v); if (!Number.isFinite(v)) return; D.p.caoDo = { ...(D.p.caoDo || {}), [t]: v }; if (mRoute && mRoute.t === t) mRoute.off = v; veDN(); },
  caoTuyen(i, v) { const r = calc(D).routes[i], o = r && D.p.routes.find(x => x.pts === r.pts) || D.p.routes[i]; if (o) o.off = Math.round(+v); veDN(); },
  ...SUA_TUYEN,
  phongBat() { D.p.room = { L: +D.W || 3000, S: 3000, H: +D.H || 2700 }; D.p.mat = 'A'; D.p.faces = D.p.faces || {}; veBang(); toast('Đã bật thiết kế cả phòng: chọn Tường A, B, C, D hoặc Trần để vẽ'); },
  phongTat() { if (!D.p.room) return; doiMat('A'); D.p.room = null; veBang(); },
  phong(k, v) { if (!D.p.room || !(+v > 0)) return; D.p.room[k] = +v; [D.W, D.H] = kichMat(D.p.mat || 'A'); veBang(); }, no3D, goc3D: goc3, anh3D() { ve3(); V3.r.domElement.toBlob(b => guiFile(b, (D?.code || 'thiet-ke') + '-3d.png')); },
  gan(k, v) { D[k] = Math.round(v); const el = $('tk_' + k); if (el) el.value = D[k]; veKQ(); },
  ganP(k, v) { D.p = { ...D.p, [k]: Math.round(v) }; veBang(); },
  layLai() { const pg = trangCua(D); if (pg) { layTuTrang(D, pg); veBang(); toast('Đã lấy lại từ trang ' + pg.ten); } },
  datP(k, v) { if (k === 'material') matF = v; D.p = { ...D.p, [k]: v }; veBang(); },
  loc(x) { kindF = x; veBang(); },
  mau(id) { const cu = tpl(D.tpl).kind; D.tpl = id; const kd = tpl(id).kind; if (D.p.frameSides == null && ['swing', 'fix', 'awning', 'tilt', 'hopper'].includes(kd)) D.p = { ...D.p, frameSides: 4 }; if (kd === 'furn' && cu !== 'furn') for (const k of ['fW', 'fH', 'fD', 'fX', 'fY', 'fZ']) delete D.p[k]; veBang(); },
  datZ(vao) { const c = calc(D); D.p = { ...D.p, fZ: vao && c.F ? -c.F.D : 0 }; veBang(); },
  xoay(k) { const p = { ...DEF, ...D.p }; D.p = k === 'frame' ? { ...D.p, frameFace: p.frameDepth, frameDepth: p.frameFace } : { ...D.p, leafFace: p.leafDepth, leafDepth: p.leafFace }; veBang(); },
  cong(t) { hetTuyen(); mTool = t; if (t !== 'sel') { selT = null; if (V3.sel && !(t === 'fit' && V3.sel.kind === 'dau')) V3.sel = null; } veDN(); }, hetTuyen() { hetTuyen(); veDN(); },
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
  xuatVT, xuatKinh,
  hsLoai(k) { HS.loai = k; moCT(CT.id); }, hsBo(id, v) { const h = hsCT(); if (v) h.bo[id] = 1; else delete h.bo[id]; luu(); moCT(CT.id); },
  hsTatCa() { const h = hsCT(), ds = hsDs(), het = hsChon().length === ds.length; ds.forEach(d => { if (het) h.bo[d.id] = 1; else delete h.bo[d.id]; }); luu(); moCT(CT.id); },
  hsSet(k, v) { hsCT()[k] = v; luu(); }, hsCfg(k, v) { hsCf()[k] = v; luu(); }, hsOpt(k, v) { HS[k] = v; },
  hsXuat, hsTin() { chiaSeChu(hsTinText()); },
  pycSet(k, v) { pycCT()[k] = v; if (k === 'nguoi' || k === 'guiToi') hsCf()[k] = v; luu(); },
  pycSua(key, k, v) { if (typeof key === 'number') key = PYCK[key]; if (!key) return; const q = pycCT(); if (key.startsWith('them|')) { const r = q.them[+key.slice(5)]; if (!r) return; if (k === 'bo' && v) { q.them.splice(+key.slice(5), 1); } else r[k] = k === 'sl' ? +v : v; } else { const o = q.sua[key] = q.sua[key] || {}; o[k] = k === 'sl' ? +v : v; } luu(); if (k === 'bo') moCT(CT.id); },
  pycThem() { pycCT().them.push({ ten: '', qc: '', dvt: '', sl: 1 }); luu(); moCT(CT.id); },
  pycLai() { const q = pycCT(); q.sua = {}; luu(); moCT(CT.id); toast('Đã tính lại số lượng theo thiết kế'); },
  pycXuat, pycTin() { const b = pycBan(); if (!b.dong.length) { toast('Phiếu chưa có dòng vật tư nào'); return; } chiaSeChu(pycTinText(b)); },
  pycCu(i, laPdf) { const b = CT.pycDs[i]; if (b) pycIn(b, laPdf); }
};
})();
