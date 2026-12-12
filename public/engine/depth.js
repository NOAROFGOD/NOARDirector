'use strict';
// แสงเงานุ่มแบบกึ่ง 3D (ไม่มีลายกระดาษ) สำหรับตัวละคร
function tube(c, pts, color, w) {
  const move = (d) => pts.map(([x, y]) => [x + d, y + d * 0.3]);
  line(c, pts, shade(color, -0.3), w);
  line(c, move(-w * 0.1), color, w * 0.72);
  line(c, move(-w * 0.2), shade(color, 0.2), w * 0.26);
}
// เงาด้านข้างทับลงบนรูปทรง ใช้กับลำตัวและผ้านุ่ง
function roundShade(c, path, x0, x1) {
  c.save(); c.beginPath(); path(c); c.clip();
  c.fillStyle = lgrad(c, x0, 0, x1, 0, [[0, 'rgba(255,245,225,.20)'], [0.4, 'rgba(255,245,225,0)'], [1, 'rgba(20,10,30,.34)']]);
  c.fillRect(x0 - 60, -320, x1 - x0 + 120, 340); c.restore();
}
function schoolDesk(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  P(c, ell(0, 4, 150, 22), 'rgba(40,20,10,.16)');
  [[-95, -34], [95, -34], [-115, 0], [115, 0]].forEach(([lx, ly]) => tube(c, [[lx, ly - 150], [lx, ly]], '#6d7885', 12));
  P(c, poly([[-110, -190], [110, -190], [138, -145], [-138, -145]]), vgrad(c, -190, -145, ['#e8bd80', '#cf9a5c']));
  P(c, box(-138, -145, 276, 18, 3), '#9c6d3d');
  c.restore();
}
