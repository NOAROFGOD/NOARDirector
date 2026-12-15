import * as va from '../shared/vector-assets'
import { buildAssetMessages, listAssets, parseAsset } from '../shared/vector-assets'
import { buildOutputG } from '../shared/pipeline'
import { cleanSvg } from '../shared/svg-art'
import { validViewBox } from '../shared/vector-scenes'

let fails = 0
const ok = (c: unknown, m: string) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++ }

const g = buildOutputG(
  { title: 'ทดสอบ', genre: 'experiment', locations: [{ id: 'L1', name: 'ห้องทดลอง', props: 'เครื่องมือ+แผ่นทดลอง' }, { id: 'L2', name: 'ถนนเมือง', props: 'ร้านค้า+รถไฟ' }] },
  [{ name: 'ดร.นิรันดร์', role: 'นักวิทยาศาสตร์', species: 'คน', outfit: 'เสื้อกาวน์' }],
  [{ scene: 'ห้องทดลอง', say: 'ทดสอบ' }, { scene: 'ถนนเมือง', say: 'ทดสอบสอง' }],
)
g.assets = [{ id: 'p1', draw: 'ห้องทดลอง' }, { id: 'a11', draw: 'ยิ้ม' }, { id: 'a1', draw: 'ดร.นิรันดร์' }]
const specs = listAssets(g)
ok(specs.length >= 4 && specs[0].kind === 'bg' && specs.some((s) => s.id === 'a1'), `listAssets: ${specs.map((s) => s.id).join(',')}`)
ok(specs.findIndex((s) => s.id === 'a1') < specs.findIndex((s) => s.id === 'p1'), 'ตัวละครหลักมาก่อนวัตถุ')
ok(buildAssetMessages(g, specs[0]).length === 2, 'prompt ต่อชิ้นมี system+user')
ok(buildAssetMessages(g, specs[0])[0].content.length < 3500, 'prompt ต่อชิ้นสั้น')

ok(!('fallbackAsset' in va) && !('proceduralChar' in va), 'ไม่มีโค้ดวาดภาพแทน AI (ไม่มี fallback ที่สร้าง SVG เอง)')
const normal = buildAssetMessages(g, specs[2])[0].content, simple = buildAssetMessages(g, specs[2], '', true)[0].content
ok(/SIMPLE and FAST/.test(simple) && !/SIMPLE and FAST/.test(normal) && simple.length < normal.length + 200, 'โหมดลองซ้ำสั่งให้วาดง่ายและสั้นลง')
const good = '```svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 100"><circle cx="30" cy="30" r="10" fill="#f00"/></svg>\n```'
ok(!!parseAsset(good, 'a1'), 'parseAsset ตัดรั้ว markdown แล้วอ่านได้')
ok(parseAsset('<svg viewBox="0 0 60 100"><circle', 'a1') === null, 'SVG ถูกตัดกลางคัน → null (ใช้ภาพสำรอง)')
ok(parseAsset('<svg viewBox="0 0 100 100"><circle cx="5" cy="5" r="2"/></svg>', 'a1') === null, 'สัดส่วนผิด → null')
ok(parseAsset('', 'bg1') === null, 'ว่าง → null')
if (fails) process.exit(1)
