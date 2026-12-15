import {
  applyToAll, cloneShot, countMatches, findReplace, fmtTime, greeting, moveItem, newId, pickIdea, quotaPct, relTime,
  makeBackup, parseBackup, runtimeWarning, scriptStats, shotChars, srtTime, toCsv, toScriptText, toSrt, varyCameras, IDEAS,
} from '../src/lib/script'
import { clearCoverCache, coverCacheInfo, readPins, safeName, togglePin } from '../src/lib/prefs'

let n = 0
const ok = (c: unknown, m: string) => { if (!c) throw new Error('FAIL ' + m); n++; console.log('PASS', m) }

const sh = (say: string, over: object = {}) => ({ id: newId(), say, bg: 'village_day', items: ['a'], view: 'mid', cam: 'still', ...over }) as any
const shots = [sh('สวัสดี | ชาวโลก', { sec: 2 }), sh('ดวงจันทร์หายไป', { sec: 4 }), sh('  ', { sec: 1 })]

ok(shotChars('สวัสดี | ชาว') === 9, 'นับตัวอักษรไม่รวมช่องว่างและ |')
const st = scriptStats(shots, 30)
ok(st.shots === 3 && st.seconds === 7 && st.longest === 1 && st.empty === 1, 'สถิติบท')
ok(scriptStats([], 30).avg === 0, 'สถิติบทว่าง')
ok(fmtTime(65) === '1 นาที 5 วินาที' && fmtTime(9) === '9 วินาที', 'จัดรูปเวลา')
ok(runtimeWarning(60) === null && !!runtimeWarning(100) && !!runtimeWarning(200), 'คำเตือนความยาว')
ok(toScriptText('เรื่อง', shots).startsWith('เรื่อง\n\n1. สวัสดี ชาวโลก\n2. '), 'ข้อความบท')
ok(srtTime(3723.5) === '01:02:03,500', 'เวลา SRT')
const srt = toSrt(shots, 30)
ok(srt.includes('1\n00:00:00,000 --> 00:00:02,000\nสวัสดี\nชาวโลก') && srt.includes('2\n00:00:02,000 --> 00:00:06,000'), 'ไฟล์ SRT ถูกต้อง')
ok(!srt.includes('3\n'), 'SRT ข้ามช็อตว่าง')
ok(countMatches(shots, 'ดวง') === 1 && countMatches(shots, '') === 0, 'นับคำที่ค้นหา')
ok(countMatches([sh('Moon moon')], 'moon') === 2 && countMatches([sh('Moon moon')], 'moon', true) === 1, 'ตัวพิมพ์เล็กใหญ่')
const fr = findReplace(shots, 'ดวงจันทร์', 'พระอาทิตย์')
ok(fr.count === 1 && fr.shots[1].say === 'พระอาทิตย์หายไป' && fr.shots[0] === shots[0], 'แทนที่คำ และไม่แตะช็อตอื่น')
ok(findReplace([sh('a.b')], '.', '-').shots[0].say === 'a-b', 'แทนที่อักขระพิเศษแบบตรงตัว')
ok(findReplace(shots, '', 'x').count === 0, 'ค้นหาว่างไม่ทำอะไร')
ok(moveItem([1, 2, 3], 0, 2).join() === '2,3,1' && moveItem([1, 2, 3], 0, 5).join() === '1,2,3', 'ย้ายลำดับ')
const c = cloneShot(shots[0])
ok(c.id !== shots[0].id && c.say === shots[0].say && c.items !== shots[0].items, 'สำเนาช็อตรหัสใหม่')
ok(newId() !== newId(), 'รหัสไม่ซ้ำ')
ok(applyToAll(shots, { cam: 'push' }).every((s) => s.cam === 'push'), 'ใช้กล้องกับทุกช็อต')
const v = varyCameras(Array.from({ length: 12 }, () => sh('x')))
ok(v[0].cam === 'still' && v.every((s, i) => i === 0 || s.cam !== v[i - 1].cam), 'กล้องไม่ซ้ำติดกัน')
const now = Date.parse('2026-12-15T10:00:00Z')
ok(relTime('2026-12-15T09:59:50Z', now) === 'เมื่อสักครู่' && relTime('2026-12-15T09:00:00Z', now) === '1 ชั่วโมงที่แล้ว' && relTime('2026-12-12T10:00:00Z', now) === '3 วันที่แล้ว' && relTime('x', now) === '', 'เวลาแบบสัมพัทธ์')
ok(greeting(8) === 'อรุณสวัสดิ์' && greeting(14) === 'สวัสดีตอนบ่าย' && greeting(18) === 'สวัสดีตอนเย็น' && greeting(22) === 'สวัสดีตอนค่ำ' && greeting(2) === 'ดึกแล้ว', 'คำทักทายตามเวลา')
const csv = toCsv([['ชื่อ', 'ช็อต'], ['=HYPERLINK("x")', 3], ['a,b', 1]])
ok(csv.startsWith('﻿') && csv.includes("'=HYPERLINK") && csv.includes('"a,b"'), 'CSV กันสูตรและใส่เครื่องหมายคำพูด')
ok(quotaPct(5, 10) === 50 && quotaPct(20, 10) === 100 && quotaPct(5, null) === null, 'เปอร์เซ็นต์โควตา')
ok(IDEAS.length >= 8 && pickIdea(IDEAS[0], () => 0) !== IDEAS[0], 'สุ่มไอเดียไม่ซ้ำเดิม')
ok(safeName('a/b:c?.mp4') === 'abc.mp4' && safeName('///') === 'noar', 'ชื่อไฟล์ปลอดภัย')

// localStorage จำลอง
const store = new Map<string, string>()
;(globalThis as any).localStorage = {
  get length() { return store.size },
  key: (i: number) => [...store.keys()][i] ?? null,
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v) },
  removeItem: (k: string) => { store.delete(k) },
}
ok(readPins().length === 0, 'เริ่มต้นไม่มีหมุด')
ok(togglePin('p1').join() === 'p1' && togglePin('p2').join() === 'p1,p2' && togglePin('p1').join() === 'p2', 'ปักและเลิกปักหมุด')
store.set('noar.pins', '{bad'); ok(readPins().length === 0, 'ข้อมูลหมุดเสียไม่ทำให้พัง')
store.set('noar-cover:1:a', 'xxxx'); store.set('noar-cover:2:b', 'yy'); store.set('other', 'z')
ok(coverCacheInfo().count === 2 && coverCacheInfo().bytes > 0, 'นับแคชปก')
ok(clearCoverCache() === 2 && store.has('other') && coverCacheInfo().count === 0, 'ล้างแคชปกเฉพาะของปก')

const bk = makeBackup({ title: 'T', caption: 'c', hashtags: ['#a'], shots })
const pb = parseBackup(bk)
ok(pb.ok && pb.shots.length === 3 && pb.title === 'T' && pb.hashtags[0] === '#a', 'สำรอง/กู้คืนบทไปกลับ')
ok(!parseBackup('{bad').ok && !parseBackup('{"app":"x","shots":[]}').ok && !parseBackup('{"app":"noar","shots":[]}').ok, 'ปฏิเสธไฟล์สำรองที่ไม่ถูกต้อง')
ok(!parseBackup('{"app":"noar","shots":[{"say":1,"items":[]}]}').ok && !parseBackup('{"app":"noar","shots":[{"say":"a","items":[1]}]}').ok, 'ปฏิเสธช็อตผิดรูปแบบ')
const dup = parseBackup('{"app":"noar","shots":[{"id":"x","say":"a","items":[],"cam":"zzz"},{"id":"x","say":"b","items":[]}]}')
ok(dup.ok && dup.shots[0].cam === 'still' && dup.shots[1].id !== 'x', 'แก้ค่ากล้องผิด และไม่รับรหัสซ้ำ')

console.log(`Feature tests passed (${n})`)
