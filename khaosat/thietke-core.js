// MachTech Khảo sát · phần Thiết kế: tính cửa, nội thất, điện nước, bảng cắt, xếp cây, phiếu kính, tem, phối cảnh
// Dùng chung cho trình duyệt và kiểm thử: node khaosat/test/thietke-core.test.js
(function(G){'use strict';
// ===== SắtForm core v2: tính toán cửa, bảng cắt, xếp cây, phiếu kính, tem =====
const LIB=[
 {id:'quay1',name:'Mở quay 1 cánh',kind:'swing',n:1},
 {id:'quay2',name:'Mở quay 2 cánh',kind:'swing',n:2},
 {id:'quay4',name:'Mở quay 4 cánh',kind:'swing',n:4},
 {id:'quay2l',name:'Mở quay 2 cánh lệch (mẹ con)',kind:'swing',n:2,lech:1},
 {id:'quaylat1',name:'Cửa sổ quay lật 1 cánh',kind:'tilt',n:1},
 {id:'quaylat2',name:'Cửa sổ quay lật 2 cánh',kind:'tilt',n:2},
 {id:'xoay1',name:'Cửa xoay trục (pivot)',kind:'pivot',n:1},
 {id:'hat1',name:'Cửa sổ mở hất 1 cánh',kind:'awning',n:1},
 {id:'hat2',name:'Cửa sổ mở hất 2 cánh',kind:'awning',n:2},
 {id:'lat1',name:'Cửa sổ mở lật vào trong',kind:'hopper',n:1},
 {id:'hat_fix',name:'Mở hất trên + fix dưới',kind:'awning',n:1,fix:1},
 {id:'hat2_fix',name:'Hất 2 cánh trên + fix dưới',kind:'awning',n:2,fix:1},
 {id:'xep3',name:'Lùa xếp 3 cánh',kind:'fold',n:3},
 {id:'xep4',name:'Lùa xếp 4 cánh',kind:'fold',n:4},
 {id:'xep5',name:'Lùa xếp 5 cánh',kind:'fold',n:5},
 {id:'xep6',name:'Lùa xếp 6 cánh',kind:'fold',n:6},
 {id:'xep22',name:'Lùa xếp 4 cánh (2 + 2 về hai bên)',kind:'fold',n:4,meet:true},
 {id:'xep33',name:'Lùa xếp 6 cánh (3 + 3 về hai bên)',kind:'fold',n:6,meet:true},
 {id:'luanang2',name:'Lùa nâng trượt 2 cánh',kind:'slide',n:2,tracks:2,meet:false,lift:1},
 {id:'lua2',name:'Lùa 2 ray 2 cánh',kind:'slide',n:2,tracks:2,meet:false},
 {id:'lua4',name:'Lùa 2 ray 4 cánh',kind:'slide',n:4,tracks:2,meet:true},
 {id:'lua3x3',name:'Lùa 3 ray 3 cánh',kind:'slide',n:3,tracks:3,meet:false},
 {id:'lua3x4',name:'Lùa 3 ray 4 cánh',kind:'slide',n:4,tracks:3,meet:false},
 {id:'lua3x6',name:'Lùa 3 ray 6 cánh',kind:'slide',n:6,tracks:3,meet:true},
 {id:'fix',name:'Ô kính cố định',kind:'fix',n:0},
 {id:'chung_fix',name:'Khung chung: cửa đi + ô fix',kind:'combo',part:'fix'},
 {id:'chung_lua',name:'Khung chung: cửa đi + sổ lùa 2 cánh',kind:'combo',part:'win2'},
 {id:'tuao',name:'Tủ áo',kind:'furn',sub:'tuao'},
 {id:'bep',name:'Tủ bếp trên + dưới',kind:'furn',sub:'bep'},
 {id:'ketv',name:'Kệ tivi',kind:'furn',sub:'ketv'},
 {id:'kesach',name:'Kệ sách',kind:'furn',sub:'kesach'},
 {id:'vachlam',name:'Vách lam',kind:'furn',sub:'vachlam'},
 {id:'vachcnc',name:'Vách CNC',kind:'furn',sub:'vachcnc'},
 {id:'mep',name:'Điện nước',kind:'mep'}
];
const FIN={'Gỗ sồi':'#c79f6e','Óc chó':'#6e4b33','Trắng':'#efeeea','Xám':'#8b9090','Đen':'#2c2d2d'};
const FACES=[['kinh','Khung cánh kính'],['chiao','Chia ô kính'],['nan','Nan'],['pano','Pano đặc']];
const DEF={material:'Sắt hộp',color:'Sơn tĩnh điện đen',
 frameFace:30,frameDepth:60,frameSides:3,frameJoint:90,
 leafFace:60,leafDepth:30,leafJoint:45,
 face:'kinh',rows:2,cols:1,divW:20,divD:40,nanW:20,nanD:20,nanGap:100,panoThk:1.2,
 beadW:20,beadD:20,beadFaces:1,beadJoint:45,
 glassGap:2,glassType:'Kính cường lực',glassColor:'Trắng trong',glassThk:8,
 overlap:60,hDeduct:20,sideGap:0,midGap:0,slideDir:'R',
 gapSide:3,gapTop:3,gapBottom:5,gapMid:3,
 hinge:'R',swing:'in',
 doorW:827,mullionIncl:1,doorSide:'L',winH:1385,hatH:600,foldSide:'L',leafRatio:62,pivotOff:200,
 fin:'Gỗ sồi',vanLoai:'MDF chống ẩm phủ melamine',vanDay:17,vanHau:5,fW:0,fH:0,fD:0,fX:0,fY:-1,fZ:0,bays:0,doorType:'mo',slide:2,drawers:2,topH:-1,bayW:'',upBayW:'',drawerBays:'',lowH:810,upY:1450,upH:700,kRows:0,kCols:0,doorRows:0,slatW:40,slatGap:40,slatD:40,cncHole:80};
const tpl=id=>LIB.find(t=>t.id===id)||LIB[4];
const num=v=>{const x=+v;return isFinite(x)?x:0};
const r1=x=>Math.round(x*10)/10;
const SW={'trái':'phải','phải':'trái'};

function calc(d){
 const p={...DEF,...(d.p||{})}, t=tpl(d.tpl), W=num(d.W), H=num(d.H);
 if(t.kind==='furn') return calcFurn(d,t,p,W,H);
 if(t.kind==='mep') return calcMep(d,t,p,W,H);
 const ff=num(p.frameFace), fd=num(p.frameDepth), lf=num(p.leafFace), ld=num(p.leafDepth);
 const sides=t.kind==='combo'?3:(+p.frameSides===4?4:3);
 const out={ok:W>0&&H>0,t,p,W,H,sides,parts:[],pieces:[],glass:[],acc:[],bars:[],fills:[],leaves:[],warn:[],dims:[]};
 if(!out.ok) return out;
 const fprof=`${ff} × ${fd}`, lprof=`${lf} × ${ld}`, bw=num(p.beadW), bd=num(p.beadD), bprof=`${bw} × ${bd}`;
 // Một thanh: phần cắt + hình học (x,y,w,h trên mặt đứng; z = độ lệch theo chiều sâu, d = sâu)
 const bar=(o)=>{out.parts.push({name:o.name,zone:o.zone||'',group:o.group,prof:o.prof,len:r1(o.len),a1:o.a1,a2:o.a2,leaf:o.leaf||null,edge:o.edge||''});
  out.bars.push({x:o.x,y:o.y,w:o.w,h:o.h,d:o.d,z:o.z||0,kind:o.kind,leaf:o.leaf||null,edge:o.edge,name:o.name,len:r1(o.len),a1:o.a1,a2:o.a2,prof:o.prof,pi:out.parts.length-1})};
 const acc=(name,qty,unit,extra={})=>{if(qty>0)out.acc.push({name,qty,unit,...extra})};
 const fbar=(name,len,a1,a2,edge,x,y,w,h)=>bar({name,group:'hop',prof:fprof,len,a1,a2,edge,x,y,w,h,d:fd,z:0,kind:'frame'});

 // ----- mặt cửa trong 1 ô lọt lòng -----
 function fillCell(cell,zone,leaf,z){
  const g=num(p.glassGap), bj=+p.beadJoint===90?90:45, bf=Math.max(1,Math.min(2,num(p.beadFaces)));
  const beads=(c)=>{for(let f=0;f<bf;f++){const fz=z+(f?-1:1)*(ld/2-bd/2), tag=bf>1?(f?' (mặt trong)':' (mặt ngoài)'):'';
    bar({name:'Nẹp đứng',zone,group:'nep',prof:bprof,len:c.h,a1:bj,a2:bj,leaf,edge:'trái'+tag,x:c.x,y:c.y,w:bw,h:c.h,d:bd,z:fz,kind:'bead'});
    bar({name:'Nẹp đứng',zone,group:'nep',prof:bprof,len:c.h,a1:bj,a2:bj,leaf,edge:'phải'+tag,x:c.x+c.w-bw,y:c.y,w:bw,h:c.h,d:bd,z:fz,kind:'bead'});
    const hl=bj===45?c.w:c.w-2*bw;
    bar({name:'Nẹp ngang',zone,group:'nep',prof:bprof,len:hl,a1:bj,a2:bj,leaf,edge:'trên'+tag,x:c.x,y:c.y,w:c.w,h:bw,d:bd,z:fz,kind:'bead'});
    bar({name:'Nẹp ngang',zone,group:'nep',prof:bprof,len:hl,a1:bj,a2:bj,leaf,edge:'dưới'+tag,x:c.x,y:c.y+c.h-bw,w:c.w,h:bw,d:bd,z:fz,kind:'bead'});}};
  const glass=(c)=>{out.glass.push({type:p.glassType,color:p.glassColor,thk:num(p.glassThk),w:r1(c.w-2*g),h:r1(c.h-2*g),qty:1,leaf,zone});
   out.fills.push({k:'glass',x:c.x,y:c.y,w:c.w,h:c.h,z,leaf,gw:r1(c.w-2*g),gh:r1(c.h-2*g)})};
  if(cell.w<=0||cell.h<=0){out.warn.push('Ô kính âm, kiểm tra kích thước');return}
  if(p.face==='nan'){
   const nw=num(p.nanW), gap=Math.max(10,num(p.nanGap)), k=Math.max(1,Math.round((cell.w-gap)/(nw+gap)));
   const s=(cell.w-k*nw)/(k+1);
   for(let i=0;i<k;i++) bar({name:'Nan đứng',zone,group:'nan',prof:`${nw} × ${num(p.nanD)}`,len:cell.h,a1:90,a2:90,leaf,edge:'nan '+(i+1),x:cell.x+s+i*(nw+s),y:cell.y,w:nw,h:cell.h,d:num(p.nanD),z,kind:'nan'});
   out.fills.push({k:'open',x:cell.x,y:cell.y,w:cell.w,h:cell.h,z,leaf});
   return;
  }
  if(p.face==='pano'){beads(cell);acc('Tấm pano '+num(p.panoThk)+' mm',1,'tấm',{size:`${r1(cell.w-2*g)} × ${r1(cell.h-2*g)}`});out.fills.push({k:'pano',x:cell.x,y:cell.y,w:cell.w,h:cell.h,z,leaf});return}
  if(p.face==='chiao'){
   const R=Math.max(1,Math.round(num(p.rows))), C=Math.max(1,Math.round(num(p.cols))), dw=num(p.divW), dp=`${dw} × ${num(p.divD)}`;
   const cw=(cell.w-(C-1)*dw)/C, chh=(cell.h-(R-1)*dw)/R;
   for(let j=1;j<C;j++) bar({name:'Thanh chia đứng',zone,group:'hop',prof:dp,len:cell.h,a1:90,a2:90,leaf,edge:'chia đứng '+j,x:cell.x+j*cw+(j-1)*dw,y:cell.y,w:dw,h:cell.h,d:num(p.divD),z,kind:'div'});
   for(let j=0;j<C;j++)for(let i=1;i<R;i++) bar({name:'Thanh chia ngang',zone,group:'hop',prof:dp,len:cw,a1:90,a2:90,leaf,edge:'chia ngang '+i,x:cell.x+j*(cw+dw),y:cell.y+i*chh+(i-1)*dw,w:cw,h:dw,d:num(p.divD),z,kind:'div'});
   for(let j=0;j<C;j++)for(let i=0;i<R;i++){const c={x:cell.x+j*(cw+dw),y:cell.y+i*(chh+dw),w:cw,h:chh};beads(c);glass(c)}
   return;
  }
  beads(cell);glass(cell);
 }
 // ----- 1 cánh -----
 function leafAt(L,zone){
  const lj=+p.leafJoint===90?90:45, leaf=L; out.leaves.push(L);
  const z=L.z||0;
  bar({name:'Cánh đứng',zone,group:'hop',prof:lprof,len:L.h,a1:lj,a2:lj,leaf,edge:'trái',x:L.x,y:L.y,w:lf,h:L.h,d:ld,z,kind:'leaf'});
  bar({name:'Cánh đứng',zone,group:'hop',prof:lprof,len:L.h,a1:lj,a2:lj,leaf,edge:'phải',x:L.x+L.w-lf,y:L.y,w:lf,h:L.h,d:ld,z,kind:'leaf'});
  const rl=lj===45?L.w:L.w-2*lf;
  bar({name:'Cánh ngang',zone,group:'hop',prof:lprof,len:rl,a1:lj,a2:lj,leaf,edge:'trên',x:L.x,y:L.y,w:L.w,h:lf,d:ld,z,kind:'leaf'});
  bar({name:'Cánh ngang',zone,group:'hop',prof:lprof,len:rl,a1:lj,a2:lj,leaf,edge:'dưới',x:L.x,y:L.y+L.h-lf,w:L.w,h:lf,d:ld,z,kind:'leaf'});
  if(L.w<=2*lf||L.h<=2*lf) out.warn.push('Cánh quá nhỏ so với tiết diện cánh');
  fillCell({x:L.x+lf,y:L.y+lf,w:L.w-2*lf,h:L.h-2*lf},zone,leaf,z);
 }
 // ----- bộ cánh trong 1 vùng lọt lòng R -----
 function leafSet(kind,n,R,zone,o={}){
  if(kind==='fix'){fillCell(R,zone,null,0);return}
  if(kind==='swing'){
   const lw=(R.w-2*num(p.gapSide)-(n-1)*num(p.gapMid))/n, lh=R.h-num(p.gapTop)-num(p.gapBottom);
   const hinges=n===1?[o.hinge||p.hinge]:n===2?['L','R']:['L','L','R','R'];
   if(t.lech&&n===2){ // cánh mẹ, cánh con
    const tw=R.w-2*num(p.gapSide)-num(p.gapMid), k=Math.min(85,Math.max(50,num(p.leafRatio)))/100, mw=tw*k, cw=tw-mw, me=p.hinge==='R'?1:0, ws=me?[cw,mw]:[mw,cw];
    leafAt({x:R.x+num(p.gapSide),y:R.y+num(p.gapTop),w:ws[0],h:lh,z:0,hinge:'L',kind:'swing',zone},zone);
    leafAt({x:R.x+num(p.gapSide)+ws[0]+num(p.gapMid),y:R.y+num(p.gapTop),w:ws[1],h:lh,z:0,hinge:'R',kind:'swing',zone},zone);
    out.dims.push({zone:'Cánh mẹ',leafW:mw,leafH:lh,n:1},{zone:'Cánh con',leafW:cw,leafH:lh,n:1});
    acc('Bản lề',6,'cái',{note:'3/cánh'});acc('Khóa tay nắm',1,'bộ',{note:'lắp cánh mẹ'});acc('Chốt âm cánh con',2,'cái');return}
   for(let i=0;i<n;i++) leafAt({x:R.x+num(p.gapSide)+i*(lw+num(p.gapMid)),y:R.y+num(p.gapTop),w:lw,h:lh,z:0,hinge:hinges[i],kind:'swing',zone},zone);
   out.dims.push({zone,leafW:lw,leafH:lh,n});
   acc('Bản lề',3*n,'cái',{note:'mặc định 3/cánh'});acc('Khóa tay nắm',1,'bộ');if(n>=2)acc('Chốt cánh',2*(n/2),'cái');
   return;
  }
  if(kind==='fold'){
   // lùa xếp: các cánh nối bản lề với nhau, treo trên ray, xếp gọn về một bên hoặc hai bên
   const gs=num(p.gapSide),gm=num(p.gapMid),lw=(R.w-2*gs-(n-1)*gm)/n,lh=R.h-num(p.gapTop)-num(p.gapBottom),meet=!!t.meet,half=n/2;
   for(let i=0;i<n;i++){const ve=meet?(i<half?'L':'R'):(p.foldSide==='R'?'R':'L'),k=ve==='L'?i:(n-1-i);
    leafAt({x:R.x+gs+i*(lw+gm),y:R.y+num(p.gapTop),w:lw,h:lh,z:0,hinge:(k%2===0)===(ve==='L')?'L':'R',kind:'fold',stack:ve,zone},zone)}
   out.dims.push({zone,leafW:lw,leafH:lh,n});const g=meet?2:1;
   acc('Ray treo cửa xếp',1,'thanh',{len:r1(R.w)});acc('Ray dẫn hướng dưới',1,'thanh',{len:r1(R.w)});acc('Bản lề cánh xếp',3*n,'cái',{note:'3 cái mỗi mối nối'});
   acc('Xe trượt treo (bánh xe)',Math.ceil(n/2)+g,'bộ');acc('Chốt dẫn hướng dưới',Math.ceil(n/2)+g,'cái');acc('Tay nắm cửa xếp',g,'cái');acc('Khóa đa điểm',g,'bộ');acc('Chốt âm',Math.max(0,n-2),'cái');
   if(lw>900) out.warn.push('Cánh xếp rộng trên 900 mm: nên tăng số cánh');return}
  if(kind==='tilt'){
   // quay lật: mở quay như cửa sổ, kéo tay nắm lên thì lật vào trong (bản lề dưới)
   const gs=num(p.gapSide),gm=num(p.gapMid),lw=(R.w-2*gs-(n-1)*gm)/n,lh=R.h-num(p.gapTop)-num(p.gapBottom),hg=n===1?[p.hinge==='L'?'L':'R']:['L','R'];
   for(let i=0;i<n;i++) leafAt({x:R.x+gs+i*(lw+gm),y:R.y+num(p.gapTop),w:lw,h:lh,z:0,hinge:hg[i],kind:i===n-1||n===1?'tilt':'swing',zone},zone);
   out.dims.push({zone,leafW:lw,leafH:lh,n});
   acc('Bộ phụ kiện quay lật (cơ cấu lật, bản lề trên, dưới, ke góc)',1,'bộ',{note:'cánh quay lật'});acc('Tay nắm quay lật',1,'cái');
   if(n>1){acc('Bản lề cửa sổ',3*(n-1),'cái');acc('Chốt âm',2*(n-1),'cái')}return}
  if(kind==='hopper'){
   // mở lật: bản lề cạnh dưới, đầu trên lật vào trong
   const gs=num(p.gapSide),lw=R.w-2*gs,lh=R.h-num(p.gapTop)-num(p.gapBottom);
   leafAt({x:R.x+gs,y:R.y+num(p.gapTop),w:lw,h:lh,z:0,hinge:'B',kind:'hopper',zone},zone);out.dims.push({zone,leafW:lw,leafH:lh,n:1});
   acc('Bản lề lật (cạnh dưới)',2,'cái');acc('Tay chống lật / cữ hạn chế',1,'cặp');acc('Tay nắm, chốt cửa lật',1,'bộ');return}
  if(kind==='pivot'){
   // cửa xoay trục: trục đứng lệch tâm, bản lề sàn
   const gs=num(p.gapSide),lw=R.w-2*gs,lh=R.h-num(p.gapTop)-num(p.gapBottom),off=Math.min(lw/2,Math.max(80,num(p.pivotOff)));
   leafAt({x:R.x+gs,y:R.y+num(p.gapTop),w:lw,h:lh,z:0,hinge:p.hinge==='L'?'L':'R',kind:'pivot',pivot:off,zone},zone);out.dims.push({zone,leafW:lw,leafH:lh,n:1});
   acc('Bản lề sàn / trục xoay dưới',1,'bộ');acc('Trục xoay trên',1,'bộ');acc('Tay nắm cửa xoay',1,'bộ');acc('Khóa cửa',1,'bộ');return}
  if(kind==='awning'){
   // cửa sổ mở hất: bản lề chữ A hai cạnh đứng, mở ra ngoài, tay nắm cạnh dưới
   let RR=R;
   if(t.fix){const hh=Math.min(Math.max(num(p.hatH),200),R.h-200-ff);RR={x:R.x,y:R.y,w:R.w,h:hh};
    fbar('Đố ngang',R.w,90,90,'giữa',R.x,R.y+hh,R.w,ff);fillCell({x:R.x,y:R.y+hh+ff,w:R.w,h:R.h-hh-ff},'Ô fix',null,0)}
   const cw=(RR.w-(n-1)*ff)/n;
   for(let i=1;i<n;i++) fbar('Đố đứng',RR.h,90,90,'giữa',RR.x+i*cw+(i-1)*ff,RR.y,ff,RR.h);
   const gs=num(p.gapSide),lw=cw-2*gs,lh=RR.h-num(p.gapTop)-num(p.gapBottom);
   for(let i=0;i<n;i++) leafAt({x:RR.x+i*(cw+ff)+gs,y:RR.y+num(p.gapTop),w:lw,h:lh,z:0,hinge:'T',kind:'awning',zone:t.fix?'Ô hất':zone},t.fix?'Ô hất':zone);
   out.dims.push({zone:t.fix?'Ô hất':zone,leafW:lw,leafH:lh,n});
   const inch=lh<=300?8:lh<=380?10:lh<=460?12:lh<=560?14:lh<=660?16:lh<=760?18:lh<=900?20:22;
   acc(`Bản lề chữ A ${inch}" (cửa hất)`,n,'cặp',{note:'2 cái/cánh, chọn theo cao cánh'});acc('Tay nắm cửa sổ',n,'cái');acc(lw>700?'Khóa đa điểm cửa sổ':'Chốt cửa sổ',n,lw>700?'bộ':'cái');
   if(lh>1200||lw>1400) out.warn.push('Cánh hất lớn: kiểm tra tải bản lề chữ A, nên chia cánh nhỏ hơn');
   return;
  }
  // slide
  const tracks=o.tracks||t.tracks||2, meet=o.meet!=null?o.meet:!!t.meet, ov=num(p.overlap);
  const nOv=n-1-(meet?1:0), sg=num(p.sideGap), mg=meet?num(p.midGap):0;
  const lw=(R.w-2*sg-mg+nOv*ov)/n, lh=R.h-num(p.hDeduct), step=lw-ov, tz=ld+10;
  const xs=[], trk=[];
  if(meet){const h=n/2;for(let i=0;i<h;i++){xs.push(R.x+sg+i*step);trk.push(i%tracks)}for(let i=h-1;i>=0;i--){xs.push(R.x+R.w-sg-lw-i*step);trk.push(i%tracks)}}
  else for(let i=0;i<n;i++){xs.push(R.x+sg+i*step);trk.push(i%tracks)}
  const dir=meet?'2':(p.slideDir==='L'?'L':'R');
  xs.forEach((x,i)=>leafAt({x,y:R.y,w:lw,h:lh,z:(trk[i]-(tracks-1)/2)*tz,track:trk[i],kind:'slide',dir:meet?(i<n/2?'L':'R'):dir,zone},zone));
  out.dims.push({zone,leafW:lw,leafH:lh,n,check:lw*n-(R.w-2*sg-mg+nOv*ov)});
  if(t.lift) acc('Bộ phụ kiện nâng trượt (tay nâng, bánh xe chịu tải)',meet?2:Math.max(1,n-1),'bộ');
  acc('Tay nắm',meet?2:Math.max(1,n-1),'cái');acc('Ray trên',tracks,'thanh',{len:r1(R.w)});acc('Ray dưới',tracks,'thanh',{len:r1(R.w)});
 }

 const fj=+p.frameJoint===45&&t.kind!=='combo'?45:90;
 if(t.kind!=='combo'){
  const IW=W-2*ff, IH=H-ff*(sides===4?2:1); out.IW=IW; out.IH=IH;
  if(fj===90){fbar('Bao đứng',H,90,90,'trái',0,0,ff,H);fbar('Bao đứng',H,90,90,'phải',W-ff,0,ff,H);
   fbar('Bao ngang',IW,90,90,'trên',ff,0,IW,ff);if(sides===4)fbar('Bao ngang',IW,90,90,'dưới',ff,H-ff,IW,ff)}
  else{const b=sides===4?45:90;fbar('Bao đứng',H,45,b,'trái',0,0,ff,H);fbar('Bao đứng',H,45,b,'phải',W-ff,0,ff,H);
   fbar('Bao ngang',W,45,45,'trên',ff,0,IW,ff);if(sides===4)fbar('Bao ngang',W,45,45,'dưới',ff,H-ff,IW,ff)}
  leafSet(t.kind,t.n,{x:ff,y:ff,w:IW,h:IH},'');
 } else {
  // Khung chung: dựng theo cửa đi bên trái, đổi bên ở cuối
  const D=num(p.doorW), incl=!!+p.mullionIncl, Hw=num(p.winH), mx=incl?D-ff:D;
  if(!(D>2*ff&&D<W-2*ff)) out.warn.push('Rộng ô đi không hợp lệ');
  if(!(Hw>2*ff&&Hw<=H)) out.warn.push('Cao ô bên không hợp lệ');
  fbar('Bao đứng',H,90,90,'trái',0,0,ff,H);
  fbar('Bao ngang',W-2*ff,90,90,'trên',ff,0,W-2*ff,ff);
  fbar('Trụ giữa',H-ff,90,90,'giữa',mx,ff,ff,H-ff);
  fbar('Bao đứng',Hw,90,90,'phải',W-ff,0,ff,Hw);
  const ww=W-mx-2*ff; fbar('Bao ngang',ww,90,90,'dưới ô bên',mx+ff,Hw-ff,ww,ff);
  out.IW=W-2*ff; out.IH=H-ff;
  leafSet('swing',1,{x:ff,y:ff,w:mx-ff,h:H-ff},'Cửa đi',{hinge:p.hinge});
  const R2={x:mx+ff,y:ff,w:ww,h:Hw-2*ff};
  if(t.part==='fix') leafSet('fix',0,R2,'Ô fix'); else leafSet('slide',2,R2,'Cửa sổ',{tracks:2,meet:false});
  out.combo={D,incl,Hw,sill:H-Hw,rest:W-D,mx};
  if(p.doorSide==='R'){ // lật gương
   const fx=o=>{o.x=W-o.x-o.w};
   out.bars.forEach(fx);out.fills.forEach(fx);out.leaves.forEach(fx);
   const sw=e=>{const k=e.split(' ')[0];return SW[k]?SW[k]+e.slice(k.length):e};
   out.parts.forEach(q=>q.edge=sw(q.edge));out.bars.forEach(q=>q.edge=sw(q.edge||''));
   out.combo.mx=W-mx-ff;
  }
 }
 // Đánh số cánh từ trái qua phải theo mặt đứng
 [...out.leaves].sort((a,b)=>a.x-b.x||a.z-b.z).forEach((L,i)=>L.no=i+1);
 out.parts.forEach(q=>q.leaf=q.leaf?q.leaf.no:'');
 out.bars.forEach(q=>q.leaf=q.leaf?q.leaf.no:'');
 out.fills.forEach(q=>q.leaf=q.leaf?q.leaf.no:'');
 out.glass.forEach(q=>q.leaf=q.leaf?q.leaf.no:'');
 // Gộp thành bảng cắt
 const map=new Map();
 for(const q of out.parts){const k=[q.zone,q.name,q.prof,q.len,q.a1,q.a2].join('|');const e=map.get(k);if(e)e.qty++;else map.set(k,{name:q.name,zone:q.zone,group:q.group,prof:q.prof,len:q.len,a1:q.a1,a2:q.a2,qty:1})}
 out.pieces=[...map.values()];
 out.count=out.parts.length;
 const d0=out.dims[0]; out.leafW=d0?r1(d0.leafW):0; out.leafH=d0?r1(d0.leafH):0; out.n=out.leaves.length;
 if(out.dims.some(x=>x.check&&Math.abs(x.check)>0.01)) out.warn.push('Kiểm tra lại tổng bề rộng cánh');
 return out;
}

// Chia bề rộng khoang: "600 600 900" hoặc "600, *, *" (* hay 0 = tự chia phần còn lại). Trống = chia đều n khoang.
function chiaKhoang(fw,n,spec,warn,ten){
 const a=String(spec||'').trim().split(/[\s,;x×+]+/).filter(Boolean);
 if(!a.length){const w=fw/n;return Array.from({length:n},()=>w)}
 const v=a.map(x=>{const k=+x;return x==='*'||!isFinite(k)||k<=0?0:k}), fix=v.reduce((s,x)=>s+x,0), na=v.filter(x=>!x).length;
 if(na){const r=(fw-fix)/na;if(r<150)warn.push(`${ten}: khoang tự chia chỉ còn ${Math.round(r)} mm`);return v.map(x=>x||Math.max(r,0))}
 const d=fw-fix;if(Math.abs(d)>0.5){v[v.length-1]+=d;warn.push(`${ten}: tổng khoang ${Math.round(fix)} ≠ rộng ${Math.round(fw)}, khoang cuối thành ${Math.round(v[v.length-1])}`)}
 if(v[v.length-1]<150)warn.push(`${ten}: khoang cuối quá hẹp`);
 return v;
}
// Khoang có ngăn kéo (đánh số từ 0). drawerBays: '' = mặc định (bếp: khoang 1, tủ áo: khoang giữa), '-' = không có, '1 3' = khoang 1 và 3
function nkBays(sub,n,spec){const s=String(spec??'').trim();if(s==='')return sub==='tuao'?[Math.floor((n-1)/2)]:[0];if(s==='-')return[];
 return [...new Set(s.split(/[\s,;]+/).map(x=>Math.round(+x)-1).filter(x=>x>=0&&x<n))]}
const xKhoang=(X,bw)=>{let x=X;return bw.map(w=>{const r=x;x+=w;return r})};

// ===== Nội thất: khối hộp + mặt (cánh, ngăn kéo, ô mở). x từ mép trái ô tham chiếu, y từ sàn, z từ mặt tường ra ngoài (mm)
function calcFurn(d,t,p,W,H){
 const out={ok:W>0&&H>0,t,p,W,H,furn:true,sides:4,parts:[],pieces:[],glass:[],acc:[],bars:[],fills:[],leaves:[],warn:[],dims:[],boxes:[],count:0};
 if(!out.ok) return out;
 const fw=num(p.fW)>0?num(p.fW):W, X=num(p.fX), Z=num(p.fZ);
 const yAuto=v=>num(p.fY)>=0?num(p.fY):v;
 const box=o=>{const b={fronts:[],...o};out.boxes.push(b);return b};
 const doors=(b,x,y,w,h,n,type,h0)=>{const dw=w/n;for(let i=0;i<n;i++)b.fronts.push({type,x:x+i*dw,y,w:dw,h,hinge:type==='door'?(n===1?h0:(i%2?'R':'L')):null})};
 switch(t.sub){
  case 'tuao':{const fh=num(p.fH)>0?Math.min(num(p.fH),H):H, D=num(p.fD)||600, y0=yAuto(0), kick=80;
   const topH=num(p.topH)>=0?num(p.topH):(fh>2300?Math.round(fh*.18):0), bays0=Math.max(1,Math.round(num(p.bays))||Math.round(fw/550)||1), BW=chiaKhoang(fw,bays0,p.bayW,out.warn,'Tủ áo'), bays=BW.length, BX=xKhoang(X,BW);
   box({role:'kick',x:X+40,y:y0,z:Z,w:fw-80,h:kick,d:D-60});
   const mh=fh-kick-topH, my=y0+kick, m=box({role:'body',x:X,y:my,z:Z,w:fw,h:mh,d:D,bays,bayW:String(p.bayW||'').trim()?BW:null,ws:BW,bk:'bayW',shelves:2});
   if(p.doorType==='lua') doors(m,X,my,fw,mh,Math.max(2,num(p.slide)||2),'slide');
   else { const NK=nkBays('tuao',bays,p.drawerBays); for(let i=0;i<bays;i++){const bx=BX[i], bw=BW[i], dr=NK.includes(i)?Math.max(0,Math.round(num(p.drawers))):0, dh=200;
    for(let k=0;k<dr;k++) m.fronts.push({type:'drawer',x:bx,y:my+k*dh,w:bw,h:dh});
    m.fronts.push({type:'door',x:bx,y:my+dr*dh,w:bw,h:mh-dr*dh,hinge:i%2?'R':'L'})} }
   if(topH>0){const tb=box({role:'body',x:X,y:my+mh,z:Z,w:fw,h:topH,d:D,bays,bayW:String(p.bayW||'').trim()?BW:null,ws:BW,bk:'bayW',shelves:0});for(let i=0;i<bays;i++) doors(tb,BX[i],my+mh,BW[i],topH,1,'door',i%2?'R':'L')}
   if(y0+fh>H+1) out.warn.push('Tủ cao hơn ô tham chiếu');
   out.dims.push({label:'Tủ áo',w:fw,h:fh,d:D,n:bays,note:`${bays} khoang${p.bayW?' ('+BW.map(Math.round).join(' + ')+')':''}${topH?', tủ trên cao '+topH:''}${p.doorType==='lua'?', cánh lùa':''}`});out.F={W:fw,H:fh,D,X,Y:y0,Z};break}
  case 'bep':{const D=num(p.fD)||580, kick=100, lh=num(p.lowH)||810, upY=num(p.upY)||1450, upH=Math.min(num(p.upH)||700,H-upY), upD=350;
   const mods0=Math.max(1,Math.round(num(p.bays))||Math.round(fw/600)||1), LW=chiaKhoang(fw,mods0,p.bayW,out.warn,'Tủ dưới'), mods=LW.length, LX=xKhoang(X,LW);
   const UW=String(p.upBayW||'').trim()?chiaKhoang(fw,mods,p.upBayW,out.warn,'Tủ trên'):LW, UX=xKhoang(X,UW);
   box({role:'kick',x:X,y:0,z:Z,w:fw,h:kick,d:D-50});
   const lb=box({role:'body',x:X,y:kick,z:Z,w:fw,h:lh-kick,d:D,bays:mods,bayW:String(p.bayW||'').trim()?LW:null,ws:LW,bk:'bayW',shelves:1});
   box({role:'counter',x:X,y:lh,z:Z,w:fw,h:30,d:D+30});
   const NK=nkBays('bep',mods,p.drawerBays); for(let i=0;i<mods;i++){const bx=LX[i],mw=LW[i],n=Math.round(num(p.drawers));
    if(NK.includes(i)&&n>0){const dh=(lh-kick)/n;for(let k=0;k<n;k++) lb.fronts.push({type:'drawer',x:bx,y:kick+k*dh,w:mw,h:dh})}
    else doors(lb,bx,kick,mw,lh-kick,Math.max(mw>520?2:1,Math.ceil(mw/600)),'door',i%2?'R':'L')}
   if(upH>100){const ub=box({role:'body',x:X,y:upY,z:Z,w:fw,h:upH,d:upD,bays:UW.length,bayW:String(p.bayW||'').trim()||String(p.upBayW||'').trim()?UW:null,ws:UW,bk:'upBayW',shelves:1});for(let i=0;i<UW.length;i++) doors(ub,UX[i],upY,UW[i],upH,Math.max(UW[i]>520?2:1,Math.ceil(UW[i]/600)),'door',i%2?'R':'L')}
   if(upY+(num(p.upH)||700)>H) out.warn.push('Tủ trên vượt chiều cao, đã cắt bớt');
   out.dims.push({label:'Tủ dưới',w:fw,h:lh+30,d:D,n:mods,note:'mặt đá 30, chân 100'+(p.bayW?'; khoang dưới '+LW.map(Math.round).join(' + '):'')},{label:'Tủ trên',w:fw,h:upH,d:upD,n:UW.length,note:'đáy cách sàn '+upY+(String(p.upBayW||'').trim()?'; khoang trên '+UW.map(Math.round).join(' + '):'')});
   out.F={W:fw,H:upY+upH,D,X,Y:0,Z};break}
  case 'ketv':{const D=num(p.fD)||400, h=num(p.fH)>0?num(p.fH):450, y0=yAuto(200), mw=fw/3;
   const b=box({role:'body',x:X,y:y0,z:Z,w:fw,h,d:D,bays:3,shelves:0});
   b.fronts.push({type:'drawer',x:X,y:y0,w:mw,h},{type:'open',x:X+mw,y:y0,w:mw,h},{type:'drawer',x:X+2*mw,y:y0,w:mw,h});
   const sw=fw*.6,sx=X+(fw-sw)/2;[y0+h+900,y0+h+1200].forEach(y=>{if(y+25<H) box({role:'shelf',x:sx,y,z:Z,w:sw,h:25,d:250})});
   out.dims.push({label:'Kệ tivi',w:fw,h,d:D,n:3,note:'treo cách sàn '+y0+', kèm 2 kệ treo'});out.F={W:fw,H:h,D,X,Y:y0,Z};break}
  case 'kesach':{const fh=num(p.fH)>0?Math.min(num(p.fH),H):Math.min(H,2100), D=num(p.fD)||300, y0=yAuto(0);
   const R=Math.max(1,Math.round(num(p.kRows))||Math.round(fh/380)||1), C=Math.max(1,Math.round(num(p.kCols))||Math.round(fw/700)||1), cw=fw/C, rh=fh/R;
   const b=box({role:'body',x:X,y:y0,z:Z,w:fw,h:fh,d:D,bays:C,shelves:R-1});
   for(let i=0;i<C;i++)for(let j=0;j<R;j++) b.fronts.push({type:j<num(p.doorRows)?'door':'open',x:X+i*cw,y:y0+j*rh,w:cw,h:rh,hinge:i%2?'R':'L'});
   out.dims.push({label:'Kệ sách',w:fw,h:fh,d:D,n:R*C,note:`${R} tầng × ${C} cột`});out.F={W:fw,H:fh,D,X,Y:y0,Z};break}
  case 'vachlam':{const fh=num(p.fH)>0?Math.min(num(p.fH),H):H, y0=yAuto(0), sw=num(p.slatW)||40, sg=num(p.slatGap)||40, sd=num(p.slatD)||40;
   const n=Math.max(2,Math.round((fw+sg)/(sw+sg))), s=(fw-n*sw)/(n-1);
   for(let i=0;i<n;i++) box({role:'slat',x:X+i*(sw+s),y:y0,z:Z,w:sw,h:fh,d:sd});
   out.dims.push({label:'Vách lam',w:fw,h:fh,d:sd,n,note:`${n} thanh ${sw} × ${sd}, khe ${Math.round(s)}`});out.F={W:fw,H:fh,D:sd,X,Y:y0,Z};break}
  case 'vachcnc':{const fh=num(p.fH)>0?Math.min(num(p.fH),H):H, y0=yAuto(0), T=num(p.fD)||18;
   const b=box({role:'panel',x:X,y:y0,z:Z,w:fw,h:fh,d:T});b.fronts.push({type:'cnc',x:X,y:y0,w:fw,h:fh,hole:num(p.cncHole)||80});
   out.dims.push({label:'Vách CNC',w:fw,h:fh,d:T,n:1,note:'hoa văn lỗ '+(num(p.cncHole)||80)});out.F={W:fw,H:fh,D:T,X,Y:y0,Z};break}
 }
 if(out.F&&(out.F.X<0||out.F.X+out.F.W>W+1)) out.warn.push('Đồ rộng vượt ô tham chiếu');
 bocVan(out,p);
 out.count=out.panels.reduce((s,x)=>s+x.qty,0)+out.lam.reduce((s,x)=>s+x.qty,0);
 return out;
}

// ===== Điện nước: thiết bị (x từ mép trái, y từ sàn, mm) + tuyến dây/ống =====
const MEPI={oc:{n:'Ổ cắm đôi',s:'Ổ',col:'#e8890c',h:300,box:1},ct:{n:'Công tắc',s:'CT',col:'#e8890c',h:1250,box:1},den:{n:'Đèn',s:'Đ',col:'#d4a20a',h:-100},
 mang:{n:'Ổ mạng / TV',s:'M',col:'#7c4dcc',h:300,box:1},dh:{n:'Ổ điều hòa',s:'ĐH',col:'#0e8fc9',h:2300,box:1},
 nl:{n:'Điểm cấp nước lạnh',s:'L',col:'#2563eb',h:600},nn:{n:'Điểm cấp nước nóng',s:'N',col:'#dc2626',h:600},th:{n:'Điểm thoát nước',s:'T',col:'#5b6470',h:50},
 mgc:{n:'Miệng gió cấp',s:'GC',col:'#2f8fae',h:-350,gio:1,d:'600x300',sizes:['300x150','400x200','600x300','800x400','1000x300','600x600']},
 sp:{n:'Đầu phun sprinkler',s:'SP',col:'#e02020',h:-60,tran:1},tcc:{n:'Tủ chữa cháy',s:'CC',col:'#e02020',h:1250,tu:[700,1000,220]},
 tdien:{n:'Tủ điện',s:'TĐ',col:'#2bb3c0',h:1500,tu:[400,500,150]},
 mgh:{n:'Miệng gió hồi',s:'GH',col:'#5f7f8c',h:-350,gio:1,d:'600x300',sizes:['300x150','400x200','600x300','800x400','1000x300','600x600']}};
const MEPR={d25:{n:'Dây điện đôi 2×2,5 mm²',col:'#e8890c',ong:'Ống luồn dây D20',k:'day',d:2.5,sizes:[1.5,2.5,4,6,10]},d15:{n:'Dây điện đôi 2×1,5 mm²',col:'#d4a20a',ong:'Ống luồn dây D16',k:'day',d:1.5,sizes:[1.5,2.5,4,6,10]},
 lan:{n:'Cáp mạng Cat6',col:'#7c4dcc',ong:'Ống luồn dây D16',k:'lan',d:0,sizes:[]},pl:{n:'Ống PPR D20 nước lạnh',col:'#2563eb',k:'ppr',d:20,sizes:[20,25,32,40,50,63]},pn:{n:'Ống PPR D20 nước nóng',col:'#dc2626',k:'ppr',d:20,sizes:[20,25,32,40,50,63]},
 t60:{n:'Ống PVC D60 thoát',col:'#5b6470',k:'pvc',d:60,sizes:[21,27,34,42,48,60,75,90,110,140,160]},t90:{n:'Ống PVC D90 thoát',col:'#2f353d',k:'pvc',d:90,sizes:[21,27,34,42,48,60,75,90,110,140,160]},
 gv:{n:'Ống gió vuông',col:'#4f8fa6',k:'gv',d:'400x250',sizes:['200x150','250x200','300x200','400x250','500x300','600x300','800x400','1000x500','1200x600']},
 gt:{n:'Ống gió tròn',col:'#6aa7b8',k:'gt',d:200,sizes:[100,125,150,200,250,300,350,400,500,630]},
 gvh:{n:'Ống gió hồi vuông',col:'#3fbf4a',k:'gv',d:'400x250',sizes:['200x150','250x200','300x200','400x250','500x300','600x300','800x400','1000x500','1200x600']},
 cc:{n:'Ống thép PCCC',col:'#e02020',k:'cc',d:50,sizes:[25,32,40,50,65,80,100,125,150]},
 mc:{n:'Máng cáp',col:'#2bb3c0',k:'mc',d:'200x100',sizes:['100x50','150x75','200x100','300x100','400x100','500x100','600x150']},
 tc:{n:'Thang cáp',col:'#1f8f99',k:'mc',d:'300x100',sizes:['200x100','300x100','400x100','500x100','600x150','800x150']}};
// lớp hệ thống: thiết kế từng lớp riêng, hiển thị chọn lớp
const LOPHT={dien:{n:'Điện',ic:'⚡'},nuoc:{n:'Nước',ic:'💧'},gio:{n:'Ống gió',ic:'🌀'},pccc:{n:'PCCC',ic:'🔥'}};
const lopTuyen=t=>t==='pl'||t==='pn'||t==='t60'||t==='t90'?'nuoc':t==='gv'||t==='gt'||t==='gvh'?'gio':t==='cc'?'pccc':'dien';
const lopTB=t=>t==='nl'||t==='nn'||t==='th'?'nuoc':t==='mgc'||t==='mgh'?'gio':t==='sp'||t==='tcc'?'pccc':'dien';
// màu theo hệ thống (kiểu BIM)
const MAUHT={gv:'#f08a24',gt:'#f08a24',gvh:'#3fbf4a',cc:'#e02020',pl:'#1f5fd6',pn:'#d63aa8',t60:'#e0c020',t90:'#e0c020',mc:'#2bb3c0',tc:'#2bb3c0',d25:'#f2b33d',d15:'#f2b33d',lan:'#8e5bd6'};
// kích thước ống gió vuông 'rộng x cao' (rộng nằm trong mặt tường, cao là chiều nhô ra khỏi tường)
const kt=x=>{const [w,h]=String(x).split('x').map(Number);return{w:w||0,h:h||w||0}};
// độ dày tôn mạ kẽm theo cạnh lớn (vuông) hoặc đường kính (tròn)
const tonDay=(k,d)=>{if(k==='gv'){const m=Math.max(kt(d).w,kt(d).h);return m<=300?'0,58':m<=750?'0,75':m<=1500?'0,95':'1,15'}return d<=200?'0,5':d<=500?'0,6':'0,8'};
// cỡ ống luồn theo tiết diện dây
const ONGDAY={1.5:16,2.5:20,4:20,6:25,10:32};
const coTuyen=r=>{const m=MEPR[r.t];if(m.k==='lan')return 0;const f=m.sizes.find(x=>String(x)===String(r.d));return f!==undefined?f:m.d};
const phay1=x=>String(x).replace('.',',');
function tenTuyen(t,d){const m=MEPR[t];if(m.k==='day')return`Dây điện đôi 2×${phay1(d)} mm²`;if(m.k==='ppr')return`Ống PPR D${d} nước ${t==='pn'?'nóng':'lạnh'}`;if(m.k==='pvc')return`Ống PVC D${d} thoát`;if(m.k==='gv')return`${t==='gvh'?'Ống gió hồi vuông':'Ống gió vuông'} ${kt(d).w}×${kt(d).h}`;if(m.k==='gt')return`Ống gió tròn D${d}`;if(m.k==='cc')return`Ống thép mạ kẽm PCCC DN${d}`;if(m.k==='mc')return`${m.n} ${kt(d).w}×${kt(d).h}`;return m.n}
const ongLuon=r=>{const m=MEPR[r.t];return m.k==='day'?ONGDAY[coTuyen(r)]||20:m.k==='lan'?16:0};
// cỡ dùng để gọi tên phụ kiện: nước, thoát theo đường kính ống; điện theo ống luồn
const coNoi=r=>{const m=MEPR[r.t];if(m.k==='gv'||m.k==='mc'){const z=kt(coTuyen(r));return z.w+'×'+z.h}if(m.k==='gt')return'D'+coTuyen(r);return m.k==='ppr'||m.k==='pvc'||m.k==='cc'?coTuyen(r):ongLuon(r)};
// diện tích tiết diện để so cỡ lớn nhỏ
const dtNoi=x=>{if(typeof x==='number')return x*x;const s=String(x);if(s[0]==='D')return Math.PI/4*Math.pow(+s.slice(1),2);const [w,h]=s.split('×').map(Number);return w*h};
const NHOM=t=>t==='pl'||t==='pn'||t==='cc'||t==='gvh'?t:t==='t60'||t==='t90'?'thoat':t==='gv'||t==='gt'?'gio':t==='mc'||t==='tc'?'mc':t==='lan'?'lan':'dien';
// ===== Phụ kiện nối tại điểm nối tuyến: cút 90°, lơi 45°, tê, chếch Y, thập, van, cút ren, măng sông, nút bịt
const FIT={co90:{n:'Cút 90°',s:'C'},co45:{n:'Lơi 45°',s:'L'},te:{n:'Tê',s:'T'},y:{n:'Chếch Y',s:'Y'},thap:{n:'Thập',s:'+'},van:{n:'Van chặn',s:'V'},ren:{n:'Cút ren trong',s:'R'},mang:{n:'Măng sông',s:'M'},giam:{n:'Côn thu',s:'G'},bit:{n:'Nút bịt',s:'B'},none:{n:'Không lắp',s:''}};
const HE=t=>t==='pl'||t==='pn'||t==='cc'?'nuoc':t==='t60'||t==='t90'?'thoat':t==='gv'||t==='gt'||t==='gvh'?'gio':t==='mc'||t==='tc'?'mc':'dien';
const FITHE={nuoc:['co90','co45','te','thap','giam','van','ren','mang','bit','none'],thoat:['co90','co45','te','y','thap','giam','mang','bit','none'],dien:['co90','te','thap','giam','mang','none'],gio:['co90','co45','te','thap','giam','van','mang','bit','none'],mc:['co90','co45','te','thap','giam','mang','bit','none']};
const CO={pl:'PPR',pn:'PPR',t60:'PVC',t90:'PVC',d25:'ống luồn',d15:'ống luồn',lan:'ống luồn',gv:'ống gió',gt:'ống gió',gvh:'ống gió',cc:'thép PCCC',mc:'máng cáp',tc:'thang cáp'};
const CAY={pl:4000,pn:4000,t60:4000,t90:4000,d25:2920,d15:2920,lan:2920,gv:1200,gt:3000,gvh:1200,cc:6000,mc:2500,tc:2500};
function tenFit(f,t,sz){sz=[...new Set((Array.isArray(sz)?sz:[sz]).filter(x=>x!=null&&x!==''&&x!==0))].sort((a,b)=>dtNoi(b)-dtNoi(a));if(!sz.length)sz=[t==='gv'||t==='gvh'?'400×250':t==='mc'?'200×100':t==='tc'?'300×100':t==='gt'?'D200':t==='cc'?50:t==='pl'||t==='pn'?20:t==='t90'?90:t==='t60'?60:t==='d15'||t==='lan'?16:20];
 if(HE(t)==='gio'){const vt=sz.some(x=>String(x)[0]==='D')&&sz.some(x=>String(x)[0]!=='D'),m={co90:'Co 90° ống gió',co45:'Co 45° ống gió',te:'Chạc ba ống gió',thap:'Chạc tư ống gió',giam:vt?'Côn chuyển vuông tròn':'Côn thu ống gió',van:'Van gió VCD',mang:'Nối bích TDC',bit:'Bịt đầu ống gió'};
  return(m[f]||FIT[f].n)+' '+sz.map(x=>typeof x==='number'?'D'+x:x).join('/')}
 if(HE(t)==='mc'){const m={co90:'Co ngang',co45:'Co 45°',te:'Tê',thap:'Ngã tư',giam:'Giảm',mang:'Nối',bit:'Bịt đầu'},ten=t==='tc'?'thang cáp':'máng cáp';return(m[f]||FIT[f].n)+' '+ten+' '+sz.join('/')}
 const D=(t==='cc'?'DN':'D')+sz.join('/'),thu=sz.length>1&&f!=='giam'?' thu':'',he=HE(t);
 if(he==='dien'){const m={co90:'Cút ống luồn',te:'Hộp nối 3 ngả',thap:'Hộp nối 4 ngả',mang:'Khớp nối ống luồn',giam:'Khớp nối thu ống luồn'};return(m[f]||FIT[f].n)+' '+D}
 return FIT[f].n+thu+' '+CO[t]+' '+D}
// ===== Điểm nối tuyến trong không gian 3D (một bức tường: z = 0)
const P3=p=>[+p[0]||0,+p[1]||0,+p[2]||0];
function noiTuyen(routes,items,fits,tol=20,keyFn,cu){
 const nodes=[],d3=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 const near=(q,g)=>nodes.find(n=>n.g===g&&d3(n.q,q)<=tol);
 const add=(q,r,dv,fu)=>{const g=NHOM(r.t);let n=near(q,g);if(!n){n={q,t:r.t,g,dirs:[],fu:{}};nodes.push(n)}if(fu)for(const k in fu)n.fu[k]=n.fu[k]||fu[k];const L=Math.hypot(...dv);if(L<1e-6)return n;const u=[dv[0]/L,dv[1]/L,dv[2]/L,coNoi(r)];
  if(n.d==null||dtNoi(coNoi(r))>dtNoi(coNoi({t:n.t,d:n.d})))n.t=r.t,n.d=r.d;if(!n.dirs.some(d=>d[0]*u[0]+d[1]*u[1]+d[2]*u[2]>.999))n.dirs.push(u);return n};
 const Q=r=>(r.pts3||r.pts).map(P3), F=(r,j)=>r.face?{[r.face]:(r.uv||r.pts)[j]}:{A:r.pts[j]};
 routes.forEach(r=>{const P=Q(r);for(let j=0;j<P.length;j++){const q=P[j],sub=(o)=>[o[0]-q[0],o[1]-q[1],o[2]-q[2]];if(j>0)add(q,r,sub(P[j-1]),F(r,j));if(j<P.length-1)add(q,r,sub(P[j+1]),F(r,j))}});
 // đầu tuyến chạm giữa một đoạn tuyến khác cùng hệ → tê
 routes.forEach(r=>{const P=Q(r);[0,P.length-1].forEach(e=>{const q=P[e];routes.forEach(s=>{if(NHOM(s.t)!==NHOM(r.t))return;const S=Q(s);for(let j=1;j<S.length;j++){const a=S[j-1],b=S[j],dv=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],L2=dv[0]**2+dv[1]**2+dv[2]**2;if(!L2)continue;
   const k=((q[0]-a[0])*dv[0]+(q[1]-a[1])*dv[1]+(q[2]-a[2])*dv[2])/L2;if(k<=0||k>=1)continue;const pp=[a[0]+k*dv[0],a[1]+k*dv[1],a[2]+k*dv[2]];if(d3(pp,q)>tol||d3(a,q)<=tol||d3(b,q)<=tol)continue;
   const fu={};if(s.face){const A=(s.uv||s.pts)[j-1],B=(s.uv||s.pts)[j];fu[s.face]=[A[0]+k*(B[0]-A[0]),A[1]+k*(B[1]-A[1])]}else{const A=s.pts[j-1],B=s.pts[j];fu.A=[A[0]+k*(B[0]-A[0]),A[1]+k*(B[1]-A[1])]}
   add(q,s,dv,fu);add(q,s,dv.map(x=>-x),fu)}})})});
 return nodes.map(n=>{const k=n.dirs.length;let auto='none',deg=0;const q=n.q,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  if(k===1){const it=items.find(i=>d3(P3(i.q||[i.x,i.y,0]),q)<=Math.max(tol,40));if(it&&HE(n.t)==='nuoc'&&n.t!=='cc'&&(it.t==='nl'||it.t==='nn'))auto='ren'}
  else if(k===2){const d=dot(n.dirs[0],n.dirs[1]);deg=Math.round(180-Math.acos(Math.max(-1,Math.min(1,d)))*180/Math.PI);if(deg>3)auto=deg<=60?'co45':'co90';else if(n.dirs[0][3]!==n.dirs[1][3])auto='giam'}
  else if(k===3)auto=HE(n.t)==='thoat'&&!n.dirs.some((a,i)=>n.dirs.some((b,j)=>j>i&&dot(a,b)<-.97))?'y':'te';else auto='thap';
  const fa0=n.fu.A||[q[0],q[1]],key=keyFn?keyFn(n):n.g+'@'+Math.round(q[0])+','+Math.round(q[1]),old=n.t+'@'+Math.round(fa0[0])+','+Math.round(fa0[1]),f=fits&&FIT[fits[key]]?fits[key]:(!keyFn||cu)&&fits&&FIT[fits[old]]?fits[old]:auto;
  const sz=[...new Set(n.dirs.map(d=>d[3]))],fa=n.fu.A||[q[0],q[1]];
  return{x:fa[0],y:fa[1],q,fu:n.fu,t:n.t,n:k,deg,auto,key,sz,dirs:n.dirs,fit:FITHE[HE(n.t)].includes(f)?f:auto}});
}
// ===== Phòng 3D: 4 tường A (trước) B (phải) C (sau) D (trái) và trần T; mỗi mặt vẽ 2D (u ngang, v đứng/sâu)
const MATPHONG={A:{n:'Tường A (trước)',U:[1,0,0],V:[0,0,1],N:[0,1,0]},B:{n:'Tường B (phải)',U:[0,1,0],V:[0,0,1],N:[-1,0,0]},C:{n:'Tường C (sau)',U:[-1,0,0],V:[0,0,1],N:[0,-1,0]},D:{n:'Tường D (trái)',U:[0,-1,0],V:[0,0,1],N:[1,0,0]},T:{n:'Trần (nhìn từ dưới lên)',U:[1,0,0],V:[0,1,0],N:[0,0,-1]},P:{n:'Mặt bằng',U:[1,0,0],V:[0,1,0],N:[0,0,1]}};
// cao độ tâm tuyến mặc định khi vẽ trên mặt bằng (mm từ sàn)
const caoMB=(t,H)=>{const g=NHOM(t);return g==='thoat'?100:g==='gio'||g==='gvh'?H-300:g==='mc'?H-250:g==='cc'?H-350:g==='pl'?H-400:g==='pn'?H-450:H-150};
const caoTB=(t,H)=>{const it=MEPI[t];return it.h<0||it.tran||it.gio?H+(it.h<0?it.h:0):it.h};
const nuaTuyen=r=>{const m=MEPR[r.t],d=coTuyen(r);return m.k==='gv'||m.k==='mc'?kt(d).h/2:m.k==='gt'||m.k==='ppr'||m.k==='pvc'||m.k==='cc'?d/2:ongLuon(r)/2};
const KHOANGTUONG={gio:40,gioh:40,gvh:40,thoat:20,pl:12,pn:12,cc:40,mc:30,dien:3,lan:3},KHOANGTRAN={gio:80,gvh:80,thoat:500,pl:450,pn:420,cc:350,mc:650,dien:30,lan:30};
function phong3D(faces,R,laPhong){
 const L=R.L,S=R.S,H=R.H,E=60,mx={};
 for(const k in faces)faces[k].routes.forEach(r=>{const g=NHOM(r.t);mx[g]=Math.max(mx[g]||0,nuaTuyen(r))});
 const oW=g=>(mx[g]||0)+(KHOANGTUONG[g]??20),oT=g=>(mx[g]||0)+(KHOANGTRAN[g]??200);
 const dai=k=>k==='A'||k==='C'||k==='T'?L:S;
 const map=(k,u,v,off)=>{const F=MATPHONG[k],o=[k==='B'?L:k==='C'?L:0,k==='C'?S:k==='D'?S:0,k==='T'?H:0];return[0,1,2].map(i=>o[i]+F.U[i]*u+F.V[i]*v+F.N[i]*off)};
 const routes3=[],items3=[];
 for(const k in faces){const F=MATPHONG[k];
  faces[k].routes.forEach((r,ri)=>{const g=NHOM(r.t),off=r.off!=null&&r.off!==''?+r.off:k==='P'?caoMB(r.t,H):k==='T'?oT(g):oW(g),Lf=dai(k),n=r.pts.length;
   const pts3=r.pts.map((p,j)=>{const q=map(k,+p[0],+p[1],off);if(!laPhong||k==='P'||(j>0&&j<n-1))return q;const u=+p[0],v=+p[1];
    if(k!=='T'){ if(v>=H-E){q[2]=H-oT(g)} if(u<=E||u>=Lf-E){const t=u<=E?oW(g):Lf-oW(g),w=map(k,t,v,off);q[0]=w[0];q[1]=w[1]} }
    else { if(u<=E)q[0]=oW(g); if(u>=L-E)q[0]=L-oW(g); if(v<=E)q[1]=oW(g); if(v>=S-E)q[1]=S-oW(g) }
    return q});
   const uv=r.pts.map(p=>[+p[0],+p[1]]);
   if(k==='P'){ // ống đứng lên, xuống tới thiết bị
    [0,n-1].forEach(e=>{const p=r.pts[e],it=faces[k].items.find(i=>Math.hypot(+i.x-p[0],+i.y-p[1])<80);if(!it)return;const z=MEPI[it.t].gio?H-10:caoTB(it.t,H);if(Math.abs(z-off)<20)return;const q=[+p[0],+p[1],z];if(e===0){pts3.unshift(q);uv.unshift([+p[0],+p[1]])}else{pts3.push(q);uv.push([+p[0],+p[1]])}})}
   const m=MEPR[r.t],d=coTuyen(r),rect=m.k==='gv'||m.k==='mc';routes3.push({src:r,t:r.t,d,ten:tenTuyen(r.t,d),face:k,ri,pts:r.pts,uv,pts3,nrm:F.N,off,rect,w:rect?kt(d).w:0,h:rect?kt(d).h:0,R:rect?0:nuaTuyen(r)})});
  faces[k].items.forEach((i,ii)=>{const it=MEPI[i.t],g=i.t==='nl'?'pl':i.t==='nn'?'pn':null;
   if(k==='P'){const tr=it.h<0||it.tran||it.gio,z=tr?H:caoTB(i.t,H),A=MATPHONG.A,T=MATPHONG.T;items3.push({src:i,t:i.t,s:i.s,face:k,ii,u:+i.x,v:+i.y,pos:[+i.x,+i.y,z],q:[+i.x,+i.y,z],U:tr?T.U:A.U,V:tr?T.V:A.V,N:tr?T.N:A.N});return}
   items3.push({src:i,t:i.t,s:i.s,face:k,ii,u:+i.x,v:+i.y,pos:map(k,+i.x,+i.y,0),q:g?map(k,+i.x,+i.y,oW(g)):map(k,+i.x,+i.y,0),U:F.U,V:F.V,N:F.N})})}
 // va chạm: khoảng cách hai đoạn thẳng 3D nhỏ hơn tổng bán kính
 const segD=(p1,q1,p2,q2)=>{const d1=[0,1,2].map(i=>q1[i]-p1[i]),d2=[0,1,2].map(i=>q2[i]-p2[i]),r=[0,1,2].map(i=>p1[i]-p2[i]),dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],a=dt(d1,d1),e=dt(d2,d2),f=dt(d2,r);let s2=0,t2=0;
  if(a<1e-9&&e<1e-9){}else if(a<1e-9){t2=Math.min(1,Math.max(0,f/e))}else{const c=dt(d1,r);if(e<1e-9){s2=Math.min(1,Math.max(0,-c/a))}else{const b=dt(d1,d2),dn=a*e-b*b;s2=dn>1e-9?Math.min(1,Math.max(0,(b*f-c*e)/dn)):0;t2=(b*s2+f)/e;if(t2<0){t2=0;s2=Math.min(1,Math.max(0,-c/a))}else if(t2>1){t2=1;s2=Math.min(1,Math.max(0,(b-c)/a))}}}
  const c1=[0,1,2].map(i=>p1[i]+d1[i]*s2),c2=[0,1,2].map(i=>p2[i]+d2[i]*t2);return{d:Math.hypot(c1[0]-c2[0],c1[1]-c2[1],c1[2]-c2[2]),p:[0,1,2].map(i=>(c1[i]+c2[i])/2)}};
 const ban=r=>r.rect?Math.max(r.w,r.h)/2:r.R,va=[];
 const noiNhau=(A,B)=>{for(let a=1;a<A.pts3.length;a++)for(let b=1;b<B.pts3.length;b++)if(segD(A.pts3[a-1],A.pts3[a],B.pts3[b-1],B.pts3[b]).d<25)return true;return false};
 for(let i=0;i<routes3.length;i++)for(let j=i+1;j<routes3.length;j++){const A=routes3[i],B=routes3[j],cung=NHOM(A.t)===NHOM(B.t),lim=ban(A)+ban(B);if(cung&&noiNhau(A,B))continue;
  for(let a=1;a<A.pts3.length;a++)for(let b=1;b<B.pts3.length;b++){const r=segD(A.pts3[a-1],A.pts3[a],B.pts3[b-1],B.pts3[b]);if(cung&&r.d<25)continue;if(r.d<lim-1&&!va.some(v=>Math.hypot(v.p[0]-r.p[0],v.p[1]-r.p[1],v.p[2]-r.p[2])<300))va.push({p:r.p,a:A.ten,b:B.ten,ha:lopTuyen(A.t),hb:lopTuyen(B.t),thieu:Math.round(lim-r.d)})}}
 return{room:R,laPhong,routes3,items3,va,oW,oT};
}
function calcMep(d,t,p,W,H){
 const out={ok:W>0&&H>0,t,p,W,H,mep:true,sides:4,parts:[],pieces:[],glass:[],acc:[],bars:[],fills:[],leaves:[],warn:[],dims:[],count:0,items:[],routes:[]};
 if(!out.ok) return out;
 const mb=p.plan&&num(p.plan.L)>0&&num(p.plan.S)>0?{L:num(p.plan.L),S:num(p.plan.S),H:num(p.plan.H)||3000}:null;
 const room=mb||(p.room&&num(p.room.L)>0&&num(p.room.S)>0?{L:num(p.room.L),S:num(p.room.S),H:num(p.room.H)||H}:null),cur=mb?'P':room?(MATPHONG[p.mat]&&p.mat!=='P'?p.mat:'A'):'A';
 const lay=o=>({items:(Array.isArray(o&&o.items)?o.items:[]).filter(i=>MEPI[i.t]),routes:(Array.isArray(o&&o.routes)?o.routes:[]).filter(r=>MEPR[r.t]&&Array.isArray(r.pts)&&r.pts.length>1)});
 const faces={[cur]:lay(p)};if(room&&!mb)for(const k in MATPHONG)if(k!==cur&&k!=='P'&&p.faces&&p.faces[k])faces[k]=lay(p.faces[k]);
 const waste=1+Math.max(0,num(p.waste??10))/100,dai=pts=>{let L=0;for(let j=1;j<pts.length;j++)L+=Math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1]);return L};
 const giu=i=>{const it=MEPI[i.t];if(it.gio)i.s=it.sizes.includes(String(i.s))?String(i.s):it.d;return i};
 out.items=faces[cur].items.map((i,k)=>giu({...i,no:k+1,x:num(i.x),y:num(i.y)}));
 out.routes=faces[cur].routes.map((r,k)=>({...r,no:k+1,len:dai(r.pts),d:coTuyen(r),ten:tenTuyen(r.t,coTuyen(r))}));
 const allI=[],allR=[];for(const k in faces){faces[k].items.forEach(i=>allI.push(giu({...i})));faces[k].routes.forEach(r=>allR.push({...r,face:k,len:dai(r.pts)}))}
 const R3=room||{L:W,S:0,H},P3D=phong3D(faces,R3,!!room);P3D.laMB=!!mb;out.p3=P3D;
 if(room)allR.forEach((r,i)=>{const q=P3D.routes3[i];if(q)r.len=q.pts3.reduce((s2,p,k)=>k?s2+Math.hypot(p[0]-q.pts3[k-1][0],p[1]-q.pts3[k-1][1],p[2]-q.pts3[k-1][2]):0,0)});
 const cnt={};allI.forEach(i=>{const n=MEPI[i.t].n+(i.s?' '+kt(i.s).w+'×'+kt(i.s).h:'');cnt[n]=(cnt[n]||0)+1});
 for(const n in cnt) out.acc.push({name:n,qty:cnt[n],unit:'cái',grp:'mep'});
 const hop=allI.filter(i=>MEPI[i.t].gio).length; if(hop) out.acc.push({name:'Hộp gió (plenum) sau miệng gió',qty:hop,unit:'cái',grp:'mep'});
 const boxes=allI.filter(i=>MEPI[i.t].box).length; if(boxes) out.acc.push({name:'Đế âm',qty:boxes,unit:'cái',grp:'mep'});
 const len={},ong={},gio={},mang={};let treo=0,treoCC=0;
 allR.forEach(r=>{r.d=coTuyen(r);r.ten=tenTuyen(r.t,r.d);const k=MEPR[r.t].k;
  if(k==='gv'||k==='gt'){const e=gio[r.ten]||(gio[r.ten]={L:0,k,d:r.d});e.L+=r.len;treo+=Math.ceil(r.len/1500)+1;return}
  if(k==='mc'){mang[r.ten]=(mang[r.ten]||0)+r.len;return}
  if(k==='cc')treoCC+=Math.ceil(r.len/2500)+1;
  const e=len[r.ten]||(len[r.ten]={L:0,t:r.t});e.L+=r.len;const o=ongLuon(r);if(o)ong[o]=(ong[o]||0)+r.len});
 const m=x=>Math.ceil(x*waste/100)/10,hh='đã cộng hao hụt '+Math.round((waste-1)*100)+'%';
 let bo=0;for(const n in gio){const g=gio[n],L=g.L*waste/1000,cv=g.k==='gv'?2*(kt(g.d).w+kt(g.d).h)/1000:Math.PI*g.d/1000,a=Math.ceil(L*cv*10)/10;bo+=a;
  out.acc.push({name:n+' · tôn mạ kẽm '+tonDay(g.k,g.d)+' mm',qty:a,unit:'m²',grp:'mep',note:'dài '+String(Math.ceil(L*10)/10).replace('.',',')+' m, '+hh})}
 if(bo){out.acc.push({name:'Bảo ôn ống gió (nếu có)',qty:Math.ceil(bo*10)/10,unit:'m²',grp:'mep',note:'theo diện tích bề mặt ống'});out.acc.push({name:'Ty ren + thanh V treo ống gió',qty:treo,unit:'bộ',grp:'mep',note:'khoảng 1,5 m một bộ'})}
 let gd=0;for(const n in mang){const q=m(mang[n]);gd+=Math.ceil(mang[n]/1500)+1;out.acc.push({name:n+' · tôn sơn tĩnh điện, có nắp',qty:q,unit:'m',grp:'mep',note:hh+' · '+Math.ceil(q*1000/2500)+' đoạn 2,5 m'})}
 if(gd)out.acc.push({name:'Giá đỡ, ty treo máng cáp',qty:gd,unit:'bộ',grp:'mep',note:'khoảng 1,5 m một bộ'});
 for(const n in len){const q=m(len[n].L),k=MEPR[len[n].t].k;out.acc.push({name:n,qty:q,unit:'m',grp:'mep',note:hh+(k==='ppr'||k==='pvc'?' · '+Math.ceil(q*1000/4000)+' cây 4 m':k==='cc'?' · '+Math.ceil(q*1000/6000)+' cây 6 m':'')})}
 if(treoCC)out.acc.push({name:'Ty treo, quang treo ống PCCC',qty:treoCC,unit:'bộ',grp:'mep',note:'khoảng 2,5 m một bộ'});
 for(const o in ong){const q=m(ong[o]);out.acc.push({name:'Ống luồn dây D'+o,qty:q,unit:'m',grp:'mep',note:'theo tuyến dây · '+Math.ceil(q*1000/2920)+' cây 2,92 m'})}
 // 3D, điểm nối, va chạm
 // một tường: giữ khoá cũ theo toạ độ trên mặt đứng để phụ kiện đã chọn tay không mất
 const keyFn=room?n=>n.g+'@'+n.q.map(v=>Math.round(v)).join(','):n=>{const a=n.fu.A||n.q;return n.g+'@'+Math.round(a[0])+','+Math.round(a[1])};
 const J=noiTuyen(P3D.routes3,P3D.items3,p.fits||{},20,keyFn,!room);out.joints3=J;
 out.joints=J.filter(j=>j.fu[cur]).map(j=>({...j,x:j.fu[cur][0],y:j.fu[cur][1]}));
 const fc={};const them=(n,q)=>{if(q>0)fc[n]=(fc[n]||0)+q};
 J.forEach(j=>{if(j.fit!=='none')them(tenFit(j.fit,j.t,j.sz),1)});
 allR.forEach(r=>{let mg=0;for(let j=1;j<r.pts.length;j++)mg+=Math.max(0,Math.ceil(Math.hypot(r.pts[j][0]-r.pts[j-1][0],r.pts[j][1]-r.pts[j-1][1])/CAY[r.t])-1);them(tenFit('mang',r.t,coNoi(r)),mg)});
 for(const n in fc) out.acc.push({name:n,qty:fc[n],unit:'cái',grp:'mep',note:'phụ kiện nối'});
 out.items.forEach(i=>{if(i.x<0||i.x>W||i.y<0||i.y>H) out.warn.push(`Thiết bị ${i.no} nằm ngoài ô tham chiếu`)});
 P3D.va.slice(0,12).forEach(v=>out.warn.push(`Va chạm: ${v.a} với ${v.b} (chồng ${v.thieu} mm) tại x ${Math.round(v.p[0])}, y ${Math.round(v.p[1])}, cao ${Math.round(v.p[2])}`));
 out.count=allI.length; out.dims.push({label:'Điện nước, ống gió',n:allI.length,r:allR.length});
 return out;
}

// ===== Bóc tách ván nội thất: thùng (hông, nóc, đáy, hậu, vách, đợt), cánh, hộc kéo, nẹp chỉ, phụ kiện
function bocVan(out,p){
 const T=num(p.vanDay)||17, TB=num(p.vanHau)||5, loai=p.vanLoai||'MDF chống ẩm phủ melamine', mau=p.fin||'Gỗ sồi', R=x=>Math.round(x);
 const P=out.panels=[], lam=out.lam=[], acc=out.acc;
 const LW=(num(p.tamW)||1220)-30, LH=(num(p.tamH)||2440)-30;
 const add=(name,w,h,qty,o={})=>{w=R(w);h=R(h);if(w<=0||h<=0||qty<=0)return;
  // chi tiết lớn hơn khổ tấm → chia đều thành nhiều mảnh ghép nối
  if(!((w<=LW&&h<=LH)||(w<=LH&&h<=LW))){let best=null;for(const [A,B] of [[LW,LH],[LH,LW]]){const n=Math.ceil(w/A),m=Math.ceil(h/B);if(!best||n*m<best.n*best.m)best={n,m}}
   const ow=o.band&&w>0?o.band/(2*w+2*h):0; return add(name+' (ghép '+best.n*best.m+')',w/best.n,h/best.m,qty*best.n*best.m,{...o,band:o.band?R(o.band/(best.n*best.m)):0})}const t=o.t||T, mat=o.hau?'HDF':(o.mat||loai);
  const k=[name,w,h,t,mat,o.band||0,o.khoi||''].join('|'), e=P.find(x=>x.k===k); if(e)e.qty+=qty; else P.push({k,name,w,h,t,mat,mau:o.hau?'trắng':mau,qty,band:o.band||0,khoi:o.khoi||''})};
 const pk={};const phu=(n,q,u='cái',o={})=>{if(q>0)pk[n]=pk[n]?{...pk[n],qty:pk[n].qty+q}:{name:n,qty:q,unit:u,grp:'ntpk',...o}};
 const TEN={body:'Thùng',kick:'Chân',shelf:'Kệ treo',panel:'Tấm CNC'};
 out.boxes.forEach((b,ib)=>{const khoi=(TEN[b.role]||b.role)+' '+(ib+1);
  if(b.role==='body'){const bays=Math.max(1,b.bays||1), iw=b.w-2*T, bw=(iw-(bays-1)*T)/bays;
   add('Hông',b.h,b.d,2,{band:R(b.h),khoi}); add('Nóc',iw,b.d,1,{band:R(iw),khoi}); add('Đáy',iw,b.d,1,{band:R(iw),khoi});
   add('Hậu',b.w-4,b.h-4,1,{t:TB,hau:1,khoi});
   if(bays>1) add('Vách ngăn',b.h-2*T,b.d-20,bays-1,{band:R(b.h-2*T),khoi});
   if(b.shelves){const W2=b.bayW&&b.bayW.length===bays?b.bayW.map((w,i)=>w-T*((i===0||i===bays-1)?(bays>1?1.5:2):1)):Array(bays).fill(bw);W2.forEach(w=>add('Đợt',R(w)-2,b.d-20-TB,b.shelves,{band:R(R(w)-2),khoi}))}}
  if(b.role==='kick') add('Ván chân',b.w,b.h,1,{band:R(b.w),khoi});
  if(b.role==='shelf') add('Kệ treo',b.w,b.d,1,{t:R(b.h),band:R(2*b.w+2*b.d),khoi});
  if(b.role==='panel') add('Tấm CNC',b.w,b.h,1,{t:R(b.d),band:R(2*b.w+2*b.h),khoi});
  if(b.role==='counter') phu('Mặt đá bếp',1,'tấm',{size:`${R(b.w)} × ${R(b.d)}`});
  if(b.role==='slat'){const k=R(b.w)+'×'+R(b.d)+'|'+R(b.h), e=lam.find(x=>x.k===k); if(e)e.qty++; else lam.push({k,name:'Thanh lam',w:R(b.w),d:R(b.d),len:R(b.h),qty:1,mau})}
  let lua=0;
  for(const f of b.fronts){
   if(f.type==='door'||f.type==='slide'){add(f.type==='slide'?'Cánh lùa':'Cánh',f.w-3,f.h-3,1,{band:R(2*(f.w-3)+2*(f.h-3)),khoi});phu('Tay nắm',1);
    if(f.type==='door')phu('Bản lề giảm chấn',f.h<=900?2:f.h<=1600?3:4);else lua=1}
   if(f.type==='drawer'){const ih=Math.max(60,f.h-60), iw=Math.max(100,f.w-2*T-26), dd=Math.max(200,Math.floor((b.d-60)/50)*50);
    add('Mặt hộc kéo',f.w-3,f.h-3,1,{band:R(2*(f.w-3)+2*(f.h-3)),khoi}); add('Hông hộc',dd,ih,2,{band:dd,khoi}); add('Đầu hộc',iw-2*T,ih,2,{band:R(iw-2*T),khoi});
    add('Đáy hộc',iw,dd,1,{t:TB,hau:1,khoi}); phu('Tay nắm',1); phu('Ray hộc kéo '+dd+' mm',1,'bộ')}}
  if(lua) phu('Bộ ray cửa lùa tủ',1,'bộ',{size:R(b.w)+' mm'});
 });
 const band=P.reduce((s,x)=>s+x.band*x.qty,0); if(band) phu('Nẹp chỉ cạnh '+mau,Math.ceil(band*1.1/100)/10,'m',{note:'đã cộng hao hụt 10%'});
 Object.values(pk).forEach(a=>acc.push(a));
}
// ===== Xếp chi tiết lên tấm (MaxRects, cho xoay 90°), mạch cưa k, chừa viền
function xepTam(items,SW=1220,SH=2440,k=4,vien=10){
 const UW=SW-2*vien, UH=SH-2*vien, sheets=[], qua=[], list=[];
 items.forEach(it=>{for(let i=0;i<it.qty;i++)list.push({...it,qty:1})});
 list.sort((a,b)=>Math.max(b.w,b.h)-Math.max(a.w,a.h)||b.w*b.h-a.w*a.h);
 const moi=()=>{const s={free:[{x:0,y:0,w:UW+k,h:UH+k}],used:[]};sheets.push(s);return s};
 const dat=(s,r)=>{const out=[];for(const f of s.free){if(r.x>=f.x+f.w||r.x+r.w<=f.x||r.y>=f.y+f.h||r.y+r.h<=f.y){out.push(f);continue}
   if(r.x>f.x)out.push({x:f.x,y:f.y,w:r.x-f.x,h:f.h}); if(r.x+r.w<f.x+f.w)out.push({x:r.x+r.w,y:f.y,w:f.x+f.w-r.x-r.w,h:f.h});
   if(r.y>f.y)out.push({x:f.x,y:f.y,w:f.w,h:r.y-f.y}); if(r.y+r.h<f.y+f.h)out.push({x:f.x,y:r.y+r.h,w:f.w,h:f.y+f.h-r.y-r.h})}
  s.free=out.filter((a,i)=>!out.some((b,j)=>j!==i&&a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h&&(j<i||a.x!==b.x||a.y!==b.y||a.w!==b.w||a.h!==b.h)))};
 for(const it of list){
  const fits=(w,h)=>w<=UW&&h<=UH; if(!fits(it.w,it.h)&&!fits(it.h,it.w)){qua.push(it);continue}
  let best=null;
  for(const s of sheets)for(const f of s.free)for(const rot of [0,1]){const w=(rot?it.h:it.w)+k,h=(rot?it.w:it.h)+k;if(w<=f.w&&h<=f.h){const sc=Math.min(f.w-w,f.h-h),sc2=Math.max(f.w-w,f.h-h);if(!best||sc<best.sc||(sc===best.sc&&sc2<best.sc2))best={s,x:f.x,y:f.y,w,h,rot,sc,sc2}}}
  if(!best){const s=moi();for(const rot of [0,1]){const w=(rot?it.h:it.w)+k,h=(rot?it.w:it.h)+k;if(w<=UW+k&&h<=UH+k){best={s,x:0,y:0,w,h,rot};break}}}
  best.s.used.push({x:best.x+vien,y:best.y+vien,w:best.w-k,h:best.h-k,rot:best.rot,name:it.name,code:it.code||'',khoi:it.khoi||''}); dat(best.s,{x:best.x,y:best.y,w:best.w,h:best.h});
 }
 sheets.forEach(s=>{s.fill=s.used.reduce((a,u)=>a+u.w*u.h,0)/(SW*SH);delete s.free});
 return{sheets,qua,SW,SH};
}

function pack(lens,L=6000,k=3){
 const items=[...lens].sort((a,b)=>b-a), bars=[];
 for(const x of items){
  if(x>L){bars.push({cuts:[x],used:x,over:true});continue}
  const b=bars.find(b=>!b.over&&b.used+k+x<=L+1e-9);
  if(b){b.cuts.push(x);b.used+=k+x}else bars.push({cuts:[x],used:x});
 }
 bars.forEach(b=>b.rest=r1(L-b.used));
 return bars;
}
const matKey=(group,prof,mat,color)=>{const d=prof.split('×').map(s=>+s.trim()).sort((a,b)=>a-b).join(' × ');return group+'|'+d+'|'+mat+'|'+color};

function project(doors,opt={}){
 const L=num(opt.barLen)||6000,k=opt.kerf==null?3:num(opt.kerf);
 const groups={}, glass={}, acc={}, perDoor=[], van={}, lam={};
 for(const d of doors){
  const c=calc(d), sets=Math.max(1,num(d.sets)||1);
  perDoor.push({d,c,sets});
  if(!c.ok) continue;
  for(const pc of c.pieces){
   const key=matKey(pc.group,pc.prof,c.p.material,c.p.color);
   const G=groups[key]||(groups[key]={key,group:pc.group,prof:key.split('|')[1],mat:c.p.material,color:c.p.color,lens:[],count:0,total:0,profs:new Set()});
   G.profs.add(pc.prof);
   for(let i=0;i<pc.qty*sets;i++)G.lens.push(pc.len);
   G.count+=pc.qty*sets; G.total+=pc.len*pc.qty*sets;
  }
  for(const gl of c.glass){
   const key=[gl.type,gl.color,gl.thk,gl.w,gl.h].join('|');
   const G=glass[key]||(glass[key]={...gl,qty:0,area:0,by:{}});
   G.qty+=sets; G.area+=gl.w*gl.h/1e6*sets; G.by[d.code||'?']=(G.by[d.code||'?']||0)+sets;
  }
  for(const x of (c.panels||[])){const key=[x.mat,x.t,x.mau].join('|');const G=van[key]||(van[key]={key,mat:x.mat,t:x.t,mau:x.mau,items:[],qty:0,area:0,band:0});
   G.items.push({name:x.name,w:x.w,h:x.h,qty:x.qty*sets,code:d.code||'?',khoi:x.khoi});G.qty+=x.qty*sets;G.area+=x.w*x.h/1e6*x.qty*sets;G.band+=x.band*x.qty*sets}
  for(const x of (c.lam||[])){const key=[x.w,x.d,x.len,x.mau].join('|');const G=lam[key]||(lam[key]={...x,qty:0,by:{}});G.qty+=x.qty*sets;G.by[d.code||'?']=(G.by[d.code||'?']||0)+x.qty*sets}
  for(const a of c.acc){
   const key=a.name+'|'+(a.len||'')+'|'+(a.size||'');
   const A=acc[key]||(acc[key]={...a,qty:0,by:{}});
   A.qty+=a.qty*sets; A.by[d.code||'?']=(A.by[d.code||'?']||0)+a.qty*sets;
  }
 }
 const mats=Object.values(groups).map(G=>{const bars=pack(G.lens,L,k);return{...G,profs:[...G.profs],bars,nBars:bars.length,over:bars.some(b=>b.over)}})
  .sort((a,b)=>({hop:0,nan:1,nep:2}[a.group]-{hop:0,nan:1,nep:2}[b.group]));
 const SW=num(opt.tamW)||1220,SH=num(opt.tamH)||2440,mk=opt.machVan==null?4:num(opt.machVan),vien=opt.vien==null?10:num(opt.vien);
 const vans=Object.values(van).map(G=>({...G,xep:xepTam(G.items,SW,SH,mk,vien)}));
 return{perDoor,mats,glass:Object.values(glass),acc:Object.values(acc),van:vans,lam:Object.values(lam),L,k};
}

// Danh sách tem: mỗi chi tiết một tem, đánh số liên tục trong mã cửa
// số tem (bộ 1) của từng chi tiết theo đúng thứ tự in tem
const THU_TU={'Bao đứng':0,'Bao ngang':1,'Trụ giữa':2,'Đố ngang':2,'Đố đứng':2,'Cánh đứng':3,'Cánh ngang':4,'Thanh chia đứng':5,'Thanh chia ngang':6,'Nan đứng':7,'Nẹp đứng':8,'Nẹp ngang':9};
function soTem(c){const ix=c.parts.map((q,i)=>i).sort((a,b)=>(THU_TU[c.parts[a].name]??9)-(THU_TU[c.parts[b].name]??9)||(+c.parts[a].leaf||0)-(+c.parts[b].leaf||0)||a-b),no=[];ix.forEach((i,k)=>no[i]=k+1);return no}
function labels(d,c,prj){
 const sets=Math.max(1,num(d.sets)||1), out=[];let no=0;
 const order={'Bao đứng':0,'Bao ngang':1,'Trụ giữa':2,'Đố ngang':2,'Đố đứng':2,'Cánh đứng':3,'Cánh ngang':4,'Thanh chia đứng':5,'Thanh chia ngang':6,'Nan đứng':7,'Nẹp đứng':8,'Nẹp ngang':9};
 const ps=[...c.parts].map((q,i)=>[q,i]).sort((a,b)=>(order[a[0].name]??9)-(order[b[0].name]??9)||(+a[0].leaf||0)-(+b[0].leaf||0)||a[1]-b[1]).map(x=>x[0]);
 for(let s=1;s<=sets;s++) for(const q of ps){no++;out.push({prj:prj||'',code:d.code||'',loc:d.loc||'',no,total:c.parts.length*sets,set:sets>1?`${s}/${sets}`:'',
  name:q.name+(q.zone?' · '+q.zone:''),leaf:q.leaf?'Cánh '+q.leaf:'Khung',edge:q.edge,len:q.len,prof:q.prof,ang:`${q.a1}° / ${q.a2}°`,mat:c.p.material,color:c.p.color})}
 return out;
}


// ===== Camera từ 4 góc: mặt phẳng tường (X phải, Y xuống, mm) → ảnh (px) =====
function solveLin(A,b){const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
 for(let c=0;c<n;c++){let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;[M[c],M[p]]=[M[p],M[c]];if(Math.abs(M[c][c])<1e-12)return null;
  for(let r=0;r<n;r++)if(r!==c){const f=M[r][c]/M[c][c];for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}}
 return M.map((r,i)=>r[n]/r[i])}
function homMat(src,dst){const A=[],b=[];for(let i=0;i<4;i++){const[x,y]=src[i],[u,v]=dst[i];A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}
 const h=solveLin(A,b);return h?[[h[0],h[1],h[2]],[h[3],h[4],h[5]],[h[6],h[7],1]]:null}
function makeCam(pts,iw,ih,W,H){// pts: [TL,TR,BL,BR] theo tỷ lệ 0–1
 const P=pts.map(p=>[p[0]*iw,p[1]*ih]);
 const Hm=homMat([[0,0],[W,0],[0,H],[W,H]],[P[0],P[1],P[2],P[3]]);if(!Hm)return null;
 const cx=iw/2,cy=ih/2,L=Math.max(iw,ih);
 const G=[0,1,2].map(r=>[0,1,2].map(c=>Hm[r][c]-(r<2?(r===0?cx:cy)*Hm[2][c]:0)));
 const col=c=>[G[0][c],G[1][c],G[2][c]];
 const cands=[];
 const d1=G[2][0]*G[2][1]; if(Math.abs(d1)>1e-14){const f2=-(G[0][0]*G[0][1]+G[1][0]*G[1][1])/d1;if(f2>0)cands.push(Math.sqrt(f2))}
 const d2=G[2][1]**2-G[2][0]**2; if(Math.abs(d2)>1e-14){const f2=(G[0][0]**2+G[1][0]**2-G[0][1]**2-G[1][1]**2)/d2;if(f2>0)cands.push(Math.sqrt(f2))}
 const ok=cands.filter(f=>f>.45*L&&f<2.5*L);
 const f=ok.length?ok.reduce((a,b)=>a+b)/ok.length:.75*L;
 const Ki=v=>[v[0]/f,v[1]/f,v[2]];
 let r1=Ki(col(0)),r2=Ki(col(1)),t=Ki(col(2));
 const n1=Math.hypot(...r1),n2=Math.hypot(...r2),s=2/(n1+n2)*(t[2]<0?-1:1);
 r1=r1.map(x=>x*s);r2=r2.map(x=>x*s);t=t.map(x=>x*s);
 const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let r3=cr(r1,r2);const n3=Math.hypot(...r3);r3=r3.map(x=>x/n3);
 // Điểm (X,Y dưới-xuống, Zout ra phía máy ảnh) → [u,v,độ sâu]
 const proj=(X,Y,Z)=>{const c=[0,1,2].map(i=>X*r1[i]+Y*r2[i]-Z*r3[i]+t[i]);const z=Math.max(c[2],1e-6);return[f*c[0]/z+cx,f*c[1]/z+cy,c[2]]};
 const dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 return{proj,f,fromEst:ok.length>0,Hm,C:[-dt(r1,t),-dt(r2,t),dt(r3,t)]};
}



const TKC={nkBays,calc,pack,project,labels,LIB,DEF,FIN,MEPI,MEPR,soTem,MAUHT,MATPHONG,caoMB,LOPHT,lopTuyen,lopTB,FIT,FITHE,HE,tenFit,tenTuyen,coTuyen,ongLuon,NHOM,kt,CAY,FACES,makeCam,homMat,tpl,xepTam};
if(typeof module!=='undefined')module.exports=TKC;else G.TKC=TKC;
})(typeof window!=='undefined'?window:globalThis);
