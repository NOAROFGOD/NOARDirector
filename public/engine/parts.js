'use strict';
// คลังชิ้นส่วนตัวละครแบบไทย: เสื้อ 35 · ท่อนล่าง 30 · ผม 35 · หน้า 20
// ใช้: villager(c, { x, y, top: 'mohom', bottom: 'chong_red', hairStyle: 'dokkrathum', faceId: 'f01' })
const rows = (s) => Object.fromEntries(s.trim().split('\n').map((l) => { const [id, ...r] = l.split('|'); return [id, r]; }));

// id|ชื่อ|สี|แขน(0กุด 1สั้น 2ยาว)|คอ|ลาย|สีลาย
const TOPS = rows(`
mohom|เสื้อม่อฮ่อม|#27406b|1|round|button|#e8e4d8
raj_white|เสื้อราชปะแตน|#f4f1e8|2|stand|button|#c9a227
raj_cream|เสื้อพระราชทาน|#d9c79a|1|stand|pocket|#8a7748
sabai_gold|สไบทอง|#f0d9b5|0|none|sabai|#d4a017
sabai_green|สไบเขียว|#e9c9a0|0|none|sabai|#2f7d5b
sabai_pink|ห่มสไบชมพู|#f3d5c0|0|none|sabai|#d9608a
chakkri|ชุดไทยจักรี|#7a2f6b|0|none|sabai|#f2c14e
boromphiman|เสื้อไทยบรมพิมาน|#1f6f78|2|stand|belt|#e6c35c
chitralada|เสื้อไทยจิตรลดา|#b5446e|2|stand|hem|#f4d58d
ruean_ton|เสื้อไทยเรือนต้น|#e07a3f|1|round|button|#5a2d14
lanna_white|เสื้อเมืองเหนือ|#f7f3ea|2|round|frog|#7a4a2a
taiyai|เสื้อไทใหญ่|#c7b08a|2|v|frog|#4a3320
isan_khit|เสื้อลายขิดอีสาน|#3b2a4a|1|v|diamond|#e9b44c
south_batik|เสื้อบาติกใต้|#1d7a9c|1|shirt|flower|#ffd9a0
songkran|เสื้อลายดอก|#d93d4a|1|shirt|flower|#ffe66d
farmer|เสื้อชาวนา|#30343c|2|v|none|#000000
vest_motor|เสื้อกั๊กวิน|#f07c22|1|round|number|#ffffff
stu_boy|เชิ้ตนักเรียนชาย|#fbfbf6|1|shirt|pocket|#2a4a8a
stu_girl|เสื้อคอซอง|#fbfbf6|1|v|tie|#28365a
scout|ชุดลูกเสือ|#a8925a|1|shirt|scarf|#c0392b
uni|เชิ้ตนักศึกษา|#ffffff|1|shirt|tie|#1c2440
teacher_khaki|ชุดข้าราชการ|#b39b66|1|shirt|badge|#c8362e
police|เสื้อตำรวจ|#6b4a32|1|shirt|badge|#e6c35c
nurse|ชุดพยาบาล|#eef6fb|1|v|cross|#d6333f
chef|เสื้อแม่ครัว|#f0d4d4|1|round|apron|#4f7d4a
vendor|เสื้อกันเปื้อนตลาด|#6a8fc4|1|round|apron|#8a3b3b
muay|ตัวเปล่าสวมประเจียด|#c98d60|0|none|armband|#d6333f
polo|เสื้อโปโล|#2e8b57|1|shirt|button|#ffffff
tee_stripe|เสื้อยืดลายทาง|#f2efe6|1|round|stripe|#2c5f8a
tee_dot|เสื้อลายจุด|#f4b6c2|1|round|dot|#ffffff
check_shirt|เชิ้ตลายสก็อต|#a83a32|2|shirt|check|#2b2b2b
suit|สูทผูกไท|#2c2f3a|2|lapel|tie|#9b2335
cardigan|เสื้อไหมพรม|#8e7cc3|2|v|button|#fff2cc
tank|เสื้อกล้าม|#e8e8e8|0|round|hem|#9aa0aa
monk|จีวร|#d9731f|0|none|robe|#a9500f
`);
// id|ชื่อ|ทรง(long short wide chong sin skirt mini)|สี|ลาย|สีลาย
const BOTTOMS = rows(`
chong_red|โจงกระเบนแดง|chong|#a8322d|none|#000000
chong_blue|โจงกระเบนคราม|chong|#25406e|hem|#d8b04a
chong_brown|โจงกระเบนน้ำตาล|chong|#6b4428|stripe|#c79a63
chong_purple|โจงกระเบนม่วง|chong|#5c2d6e|diamond|#e0b050
chong_green|โจงกระเบนเขียว|chong|#2d6a4f|dot|#e9d8a6
sin_teenjok|ซิ่นตีนจก|sin|#4a1f2d|hem|#e07a3f
sin_mudmee|ซิ่นมัดหมี่|sin|#3a2352|diamond|#c98bd1
sin_nan|ซิ่นลายน้ำไหล|sin|#1f4e5f|zig|#f2c14e
sin_yok|ผ้ายกทอง|sin|#8c6a14|diamond|#ffe08a
sin_pink|ซิ่นชมพูกลีบบัว|sin|#c75b7a|stripe|#ffd6e0
sin_black|ซิ่นดำเชิงแดง|sin|#222228|hem|#c0392b
pateh|ผ้าปาเต๊ะ|sin|#b5532f|flower|#ffe3a3
sarong_check|โสร่งตาหมากรุก|sin|#2f5d50|check|#e8d8a8
phakhaoma|นุ่งผ้าขาวม้า|mini|#b83b3b|check|#f4f1e8
sabong|สบง|sin|#c8661a|stripe|#9a4a0e
le_navy|กางเกงเลกรมท่า|wide|#223259|belt|#e8e4d8
le_rust|กางเกงเลสีอิฐ|wide|#a65332|belt|#3a2418
elephant|กางเกงช้าง|wide|#5b3f8c|dot|#f2e8ff
farmer_pants|กางเกงชาวนา|wide|#2e3138|none|#000000
sado|กางเกงสะดอ|short|#34507d|belt|#c0392b
stu_khaki|กางเกงนักเรียนกากี|short|#a8925a|belt|#3a2c1c
stu_navy|กางเกงนักเรียนน้ำเงิน|short|#25305a|belt|#14141c
muay_trunk|กางเกงมวยไทย|short|#c81e2a|hem|#ffd23c
football|กางเกงบอล|short|#1e7a46|stripe|#ffffff
jeans|ยีนส์|long|#3f6797|hem|#8fb0d8
slacks|สแลคดำ|long|#26262c|none|#000000
khaki_long|กางเกงข้าราชการ|long|#9c8556|belt|#3a2a18
stu_skirt|กระโปรงจีบนักเรียน|skirt|#28365a|pleat|#16203c
work_skirt|กระโปรงทำงาน|skirt|#3a3a44|none|#000000
floral_skirt|กระโปรงลายดอก|skirt|#e58aa0|flower|#fff4c2
`);
// id|ชื่อ|ฐานผม|ส่วนเสริม(คั่นด้วย ,)|สี
const HAIRS = rows(`
dokkrathum|ทรงดอกกระทุ่ม|crop|tuft|#1d1716
mahadthai|ทรงมหาดไทย|side|part|#1d1716
juk|ผมจุก|bald|juk,pin|#1d1716
kae|ผมแกละ|bald|kae|#1d1716
poh|ผมเปีย|cap|braid|#241a18
pia2|เปียสองข้าง|cap|braid2|#241a18
nakrian|ผมสั้นนักเรียน|bob||#1d1716
nakrian_bow|ผมบ๊อบติดโบ|bob|bow|#1d1716
ponytail|หางม้า|cap|tail|#2a1d18
pony_ribbon|หางม้าผูกโบ|cap|tail,bow|#2a1d18
bun_low|มวยต่ำ|cap|lowbun|#231a17
bun_high|เกล้ามวยสูง|cap|topbun|#231a17
bun_dok|มวยทัดดอกไม้|cap|lowbun,flower|#231a17
bun_pin|มวยปักปิ่น|cap|topbun,pin|#231a17
bun2|มวยคู่|cap|bun2|#2a1d18
long|ผมยาวตรง|cap|long|#1d1716
long_flower|ผมยาวทัดดอกลีลาวดี|cap|long,flower|#1d1716
wave|ผมยาวดัดลอน|cap|long,curlends|#3a261c
perm|ผมดัดคุณป้า|crop|curls|#2b201c
afro|ผมหยิกฟู|crop|curls,big|#1d1716
crew|รองทรง|crop||#1d1716
skin|สกินเฮด|crop|thin|#7a6a60
monk_head|ศีรษะพระ|bald|shine|#000000
bald_side|หัวล้านข้างมีผม|bald|sides|#4a3c34
spiky|ผมตั้ง|crop|spikes|#1d1716
mullet|ท้ายทอยยาว|side|nape|#4a2c1a
comb|เสยเรียบ|side|quiff|#1d1716
korean|ผมม้าปัดข้าง|side|fringe|#3b2a20
bangs|หน้าม้าเต่อ|cap|fringe,bobback|#241a18
dyed|ผมย้อมน้ำตาลทอง|side|quiff|#a8762e
grey_men|ผมขาวคุณตา|side|part|#cfcac0
grey_bun|มวยผมคุณยาย|cap|topbun|#d8d4cc
crown|รัดเกล้า|cap|lowbun,chada|#1d1716
garland|เกล้าคล้องมาลัย|cap|topbun,malai|#1d1716
headcloth|โพกผ้าขาวม้า|crop|wrap|#1d1716
`);
// id|ชื่อ|กว้าง|สูง|มน|ตา|คิ้ว|จมูก|ของเสริม|ผิว
const FACES = rows(`
f01|หนุ่มคมเข้ม|92|104|34|oval|flat|dot|none|#b97c4f
f02|สาวหน้าหวาน|90|98|46|lash|arch|none|blush|#ecc09a
f03|เด็กแก้มยุ้ย|100|92|46|big|soft|none|blush|#e8b48a
f04|ลุงใจดี|98|102|38|smile|soft|round|mustache|#a96c43
f05|ตาเฒ่า|88|106|36|line|droop|long|beard,wrinkle|#b5835c
f06|ยายยิ้ม|94|96|44|smile|droop|round|wrinkle,blush|#c8946c
f07|ครูแว่น|90|102|38|dot|flat|long|glasses|#ddac84
f08|หนุ่มตี๋|90|104|40|line|flat|dot|none|#f0caa4
f09|สาวตาคม|86|102|42|lash|sharp|dot|mole|#c98d60
f10|นักเลง|100|100|24|narrow|sharp|round|scar|#9f6a45
f11|เด็กกระ|94|94|44|oval|arch|dot|freckle|#dca57c
f12|แม่ค้า|102|98|46|oval|arch|round|blush,earring|#c28a60
f13|หนุ่มเครา|94|108|34|dot|flat|long|stubble|#b07a52
f14|สาวทาแป้ง|92|100|44|big|soft|none|powder|#bd8258
f15|คุณนาย|90|104|40|lash|arch|long|earring,lips|#e6b990
f16|หนุ่มแว่นเหลี่ยม|94|102|28|dot|soft|dot|sqglasses|#d29c74
f17|นักมวย|96|102|28|narrow|flat|round|plaster|#a46f48
f18|เณร|92|98|46|big|arch|dot|none|#cd9970
f19|คนง่วง|94|102|40|sleepy|droop|round|none|#c0895f
f20|หนวดงาม|98|104|34|oval|sharp|long|handlebar|#9a6742
`);

const pattern = (c, kind, col, x0, y0, x1, y1) => {
  const w = x1 - x0, mx = (x0 + x1) / 2;
  if (kind === 'hem') P(c, box(x0, y1 - 13, w, 8), col);
  if (kind === 'belt') P(c, box(mx - 28, y0, 56, 8, 3), col);
  if (kind === 'stripe') for (let y = y0 + 14; y < y1 - 4; y += 16) line(c, [[x0 + 6, y], [x1 - 6, y]], col, 4);
  if (kind === 'zig') for (let y = y1 - 30; y < y1; y += 13) line(c, [0, 1, 2, 3, 4, 5, 6].map((i) => [x0 + 6 + i * (w - 12) / 6, y + (i % 2) * 7]), col, 3);
  if (kind === 'check') { for (let x = x0 + 12; x < x1 - 6; x += 17) line(c, [[x, y0 + 4], [x, y1 - 4]], col, 3); pattern(c, 'stripe', col, x0, y0, x1, y1); }
  if (kind === 'pleat') [-18, 0, 18].forEach((d) => line(c, [[mx + d * 0.6, y0 + 8], [mx + d * 1.4, y1 - 3]], col, 4));
  if (['dot', 'diamond', 'flower'].includes(kind)) for (let r = 0, y = y0 + 16; y < y1 - 6; y += 20, r++) for (let x = mx - 20 + (r % 2) * 10; x <= mx + 24; x += 20) {
    if (kind === 'dot') P(c, ell(x, y, 3.5, 3.5), col);
    else if (kind === 'diamond') P(c, poly([[x, y - 7], [x + 6, y], [x, y + 7], [x - 6, y]]), col);
    else { [[0, -5], [5, 0], [0, 5], [-5, 0]].forEach(([a, b]) => P(c, ell(x + a, y + b, 4, 4), col)); P(c, ell(x, y, 2.5, 2.5), '#c8503a'); }
  }
};

function wearBottom(c, id) {
  const [, kind, col, pat, pc] = BOTTOMS[id];
  const shape = {
    chong: [[-30, -118], [30, -118], [42, -66], [16, -44], [0, -72], [-16, -44], [-42, -66]], sin: [[-28, -118], [28, -118], [33, -22], [-33, -22]],
    skirt: [[-28, -118], [28, -118], [48, -56], [-48, -56]], mini: [[-30, -118], [30, -118], [36, -70], [-36, -70]],
    wide: [[-28, -118], [28, -118], [46, -20], [8, -20], [0, -82], [-8, -20], [-46, -20]],
  }[kind];
  if (shape) P(c, poly(shape), col); else P(c, box(-28, -120, 56, 22, 6), col);
  const low = { chong: -62, sin: -22, skirt: -56, mini: -70, wide: -22 }[kind] || -92;
  pattern(c, pat, pc, -34, -118, 34, low);
  if (shape) roundShade(c, poly(shape), -42, 42);
}

function wearTop(c, id, skin) {
  const [, col, , neck, pat, pc] = TOPS[id];
  const body = poly([[-36, -192], [36, -192], [27, -108], [-27, -108]]);
  P(c, body, neck === 'none' ? skin : col);
  if (neck === 'v') line(c, [[-12, -191], [0, -168], [12, -191]], '#00000055', 5);
  if (neck === 'round') line(c, [[-13, -190], [0, -181], [13, -190]], '#00000055', 5);
  if (neck === 'stand') P(c, box(-13, -200, 26, 11, 3), col, { stroke: '#00000044' });
  if (neck === 'shirt') [-1, 1].forEach((m) => P(c, poly([[0, -188], [m * 18, -194], [m * 14, -174]]), '#ffffff', { stroke: '#00000044' }));
  if (neck === 'lapel') P(c, poly([[-15, -192], [15, -192], [0, -140]]), '#ffffff');
  if (['stripe', 'dot', 'check', 'diamond', 'flower', 'hem'].includes(pat)) { c.save(); c.beginPath(); body(c); c.clip(); pattern(c, pat, pc, -34, -192, 34, -108); c.restore(); }
  if (pat === 'button') [-166, -148, -130].forEach((y) => P(c, ell(0, y, 3.5, 3.5), pc));
  if (pat === 'frog') [-168, -148, -128].forEach((y) => line(c, [[-10, y], [10, y]], pc, 4));
  if (pat === 'pocket') P(c, box(8, -166, 18, 18, 3), col, { stroke: pc });
  if (pat === 'badge') { P(c, box(8, -168, 20, 7), pc); P(c, ell(-17, -164, 5, 5), '#e6c35c'); }
  if (pat === 'tie') P(c, poly([[-5, -178], [5, -178], [9, -132], [0, -120], [-9, -132]]), pc);
  if (pat === 'scarf') P(c, poly([[-20, -192], [20, -192], [0, -154]]), pc);
  if (pat === 'sabai') { P(c, poly([[-36, -166], [20, -194], [38, -188], [-26, -130]]), pc); line(c, [[24, -188], [42, -108]], pc, 13); }
  if (pat === 'robe') { P(c, poly([[-36, -190], [6, -190], [32, -108], [-30, -108]]), col); line(c, [[6, -190], [32, -110]], pc, 6); }
  if (pat === 'apron') { P(c, poly([[-18, -166], [18, -166], [30, -92], [-30, -92]]), pc); line(c, [[-18, -166], [-12, -192]], pc, 4); line(c, [[18, -166], [12, -192]], pc, 4); }
  if (pat === 'belt') P(c, box(-29, -124, 58, 12, 3), pc);
  if (pat === 'cross') { P(c, box(12, -168, 6, 20), pc); P(c, box(5, -161, 20, 6), pc); }
  if (pat === 'number') { P(c, box(-18, -166, 36, 30, 4), pc); c.fillStyle = '#231d1c'; c.font = FONT(22); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('12', 0, -150); }
  if (pat === 'armband') line(c, [[-14, -190], [0, -150], [14, -190]], pc, 4);
}

function wearHair(c, id, back) {
  const [, base, extra, col] = HAIRS[id], has = (k) => extra.split(',').includes(k);
  const blob = (x, y, rx, ry = rx, f = col) => P(c, ell(x, y, rx, ry), f);
  if (back) {
    if (has('long')) P(c, box(-52, -40, 98, 118, 34), col);
    if (has('curlends')) [-42, -20, 2, 24].forEach((x) => blob(x, 76, 15));
    if (has('bobback') || base === 'bob') P(c, box(-54, -36, 104, 78, 26), col);
    if (has('tail')) P(c, poly([[-40, -36], [-82, -18], [-74, 52], [-54, 4]]), col);
    if (has('braid')) [0, 1, 2, 3, 4].forEach((i) => blob(-52 - (i % 2) * 5, 4 + i * 17, 12));
    if (has('braid2')) [0, 1, 2, 3].forEach((i) => { blob(-52, 22 + i * 16, 10); blob(54, 22 + i * 16, 10); });
    if (has('nape')) P(c, box(-54, -6, 30, 70, 14), col);
    return;
  }
  // โคนผม: [จุดซ้าย, จุดขวา, ความสูงโค้ง, หน้าผาก]
  const front = { cap: [-50, 14, 52, -10, -90, [16, -30], [-6, -40], [-30, -18]], side: [-48, 0, 52, -18, -92, [30, -40], [-14, -34], [-34, -8]],
    bob: [-52, 30, 54, -12, -92, [20, -24], [-14, -22], [-30, 26]], crop: [-47, -4, 50, -24, -80, [24, -40], [-20, -38], [-38, -12]] }[base];
  if (front) { const [x0, y0, x1, y1, h, ...p] = front; P(c, (g) => { g.moveTo(x0, y0); g.bezierCurveTo(x0 - 8, h, x1 + 8, h, x1, y1); p.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); }, col); }
  if (has('thin')) P(c, box(-40, -56, 80, 8, 4), col);
  if (has('shine')) blob(-14, -38, 13, 6, '#ffffff66');
  if (has('sides')) { blob(-43, -8, 11, 24); blob(46, -14, 6, 18); }
  if (has('tuft')) P(c, box(-26, -76, 52, 28, 12), col);
  if (has('part')) line(c, [[-10, -62], [2, -38]], '#ffffff66', 3);
  if (has('juk')) blob(0, -62, 20, 18);
  if (has('kae')) { blob(-38, -46, 17); blob(36, -48, 15); }
  if (has('lowbun')) blob(-52, 8, 21);
  if (has('topbun')) blob(-6, -72, 24, 20);
  if (has('bun2')) { blob(-36, -62, 20); blob(36, -64, 20); }
  if (has('curls')) { const r = has('big') ? 22 : 13; for (let i = 0; i < 9; i++) { const a = Math.PI * (0.92 + i * 0.145); blob(Math.cos(a) * 48, -12 + Math.sin(a) * 50, r); } }
  if (has('spikes')) [-36, -18, 0, 18, 36].forEach((x) => P(c, poly([[x - 12, -50], [x + 4, -88], [x + 12, -50]]), col));
  if (has('quiff')) blob(18, -58, 32, 20);
  if (has('fringe')) P(c, poly([[-30, -48], [44, -48], [46, -20], [20, -26], [-28, -22]]), col);
  if (has('bow')) [-1, 1].forEach((m) => P(c, poly([[-38, -44], [-38 + m * 20, -56], [-38 + m * 20, -32]]), '#d6333f'));
  if (has('pin')) { line(c, [[-30, -82], [28, -66]], '#e6c35c', 5); blob(-30, -82, 6, 6, '#e6c35c'); }
  if (has('flower')) { [0, 1, 2, 3, 4].forEach((i) => blob(-40 + Math.cos(i * 1.26) * 9, -22 + Math.sin(i * 1.26) * 9, 8, 8, '#fff6e0')); blob(-40, -22, 6, 6, '#f2b822'); }
  if (has('chada')) { P(c, box(-42, -62, 84, 14, 5), '#f2b822'); P(c, poly([[-16, -60], [0, -116], [16, -60]]), '#f2b822'); }
  if (has('malai')) for (let i = -2; i <= 2; i++) blob(-6 + i * 11, -56 + Math.abs(i) * 3, 7, 7, '#fff9ea');
  if (has('wrap')) { P(c, box(-52, -62, 104, 30, 15), '#b83b3b'); pattern(c, 'check', '#f4f1e8', -48, -62, 48, -34); blob(-52, -44, 12, 18, '#b83b3b'); }
}

function wearFace(c, id, o) {
  const [, , , , eye, brow, nose, extra] = FACES[id], has = (k) => extra.split(',').includes(k);
  const ink = '#231d1c', shut = o.blink, mood = o.mouth, wide = o.eyes === 'wide', mad = o.brow === 'angry' ? 7 : 0, sad = mood === 'sad' ? 6 : 0;
  if (has('powder')) { P(c, ell(-14, 20, 13, 9), '#fff4d899'); P(c, ell(42, 20, 8, 9), '#fff4d899'); }
  if (has('blush')) { P(c, ell(-12, 21, 10, 6), '#e0605055'); P(c, ell(40, 21, 8, 6), '#e0605055'); }
  [4, 33].forEach((x) => {
    if (shut || eye === 'smile') line(c, [[x - 8, 6], [x, shut ? 6 : -2], [x + 8, 6]], ink, 4);
    else if (eye === 'line') line(c, [[x - 8, 4], [x + 8, 3]], ink, wide ? 8 : 4.5);
    else {
      const [rx, ry] = { oval: [5.5, 7.5], dot: [4.5, 4.5], big: [8, 9], lash: [6, 7.5], narrow: [8, 3.5], sleepy: [6.5, 4] }[eye];
      P(c, ell(x, 4, rx * (wide ? 1.35 : 1), ry * (wide ? 1.35 : 1)), ink);
      if (eye === 'big') P(c, ell(x - 3, 1, 2.5, 2.5), '#ffffff');
      if (eye === 'lash') line(c, [[x - 7, -2], [x + 1, -6], [x + 11, -4]], ink, 3);
      if (eye === 'sleepy') line(c, [[x - 9, -1], [x + 9, -1]], ink, 3);
    }
  });
  const [lift, tilt, bw] = { flat: [0, 0, 4.5], arch: [5, 0, 3.5], soft: [1, -2, 3.5], sharp: [0, 5, 6], droop: [0, -5, 4] }[brow];
  const by = -14 - (wide ? 5 : 0);
  line(c, [[-5, by - mad - tilt * 0.4], [4, by - lift], [13, by + mad + tilt - sad]], ink, bw);
  line(c, [[25, by + mad + tilt - sad], [34, by - lift], [43, by - mad - tilt * 0.4]], ink, bw);
  if (nose === 'dot') line(c, [[20, 17], [23, 19]], '#00000055', 4);
  if (nose === 'round') P(c, ell(22, 18, 8, 6), '#00000026');
  if (nose === 'long') line(c, [[19, 6], [26, 20], [18, 21]], '#00000055', 3.5);
  if (mood === 'open') P(c, ell(20, 34, 9, 11), '#7a2a24');
  else line(c, [[9, 33], [20, mood === 'smile' ? 43 : mood === 'sad' ? 25 : 33], [31, 33]], '#7a2a24', has('lips') ? 7 : 4);
  if (has('glasses')) { [4, 33].forEach((x) => { c.beginPath(); ell(x, 4, 14, 14)(c); c.strokeStyle = ink; c.lineWidth = 3.5; c.stroke(); }); line(c, [[18, 3], [19, 3]], ink, 3); }
  if (has('sqglasses')) { [-10, 20].forEach((x) => P(c, box(x, -7, 26, 21, 4), '#bfe0ff33', { stroke: ink, lw: 3.5 })); line(c, [[16, 2], [20, 2]], ink, 3); }
  if (has('mustache')) line(c, [[6, 29], [20, 24], [34, 29]], '#3a2a22', 7);
  if (has('handlebar')) { line(c, [[-2, 20], [4, 34], [20, 26]], ink, 6); line(c, [[20, 26], [36, 34], [42, 20]], ink, 6); }
  if (has('beard')) P(c, poly([[-8, 40], [44, 40], [20, 78]]), '#d8d4cc');
  if (has('stubble')) for (let i = 0; i < 18; i++) P(c, ell(-6 + (i % 6) * 10, 42 + Math.floor(i / 6) * 5, 1.5, 1.5), '#00000066');
  if (has('wrinkle')) { line(c, [[0, -28], [36, -28]], '#00000033', 2.5); line(c, [[-12, 14], [-6, 24]], '#00000033', 2.5); }
  if (has('mole')) P(c, ell(36, 27, 3, 3), ink);
  if (has('freckle')) [[-14, 18], [-7, 22], [-16, 25], [38, 20], [43, 25]].forEach(([x, y]) => P(c, ell(x, y, 2, 2), '#8a4a2a'));
  if (has('scar')) { line(c, [[-14, 8], [-4, 30]], '#7a3a30', 3); line(c, [[-14, 20], [-4, 17]], '#7a3a30', 2); }
  if (has('plaster')) P(c, box(-18, 14, 22, 11, 4), '#f0d0a0', { stroke: '#00000044', lw: 2 });
  if (has('earring')) P(c, ell(-45, 22, 5, 5), '#f2b822');
}
const PARTS = { tops: TOPS, bottoms: BOTTOMS, hairs: HAIRS, faces: FACES };
