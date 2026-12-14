// รัน /api/generate ทั้งเส้นด้วย AI และฐานข้อมูลจำลอง (ไม่เสีย Neurons): npx tsx scripts/test-e2e.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { onRequestPost } from '../functions/api/generate'
import { ART_MODEL, SCRIPT_MODEL, splitScript } from '../shared/director'

const db = { prepare: (sql: string) => { const s: any = { bind: () => s, run: async () => ({}), all: async () => ({ results: [] }), first: async () => (/FROM sessions/.test(sql) ? { user: 'admin', ref: ref, expires: Date.now() + 1e6 } : null) }; return s } }
const ref = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('k'))).toString('hex')
const assets = { fetch: async (u: string) => new Response(readFileSync(`public${new URL(u).pathname}`)) }
const svg = '<svg viewBox="0 0 100 100"><rect x="5" y="20" width="90" height="70" rx="8" fill="#e8b04a" stroke="#3a2010" stroke-width="4"/><circle cx="50" cy="20" r="14" fill="#d9402f"/></svg>'
const bg = svg.replace('0 0 100 100', '0 0 108 192')
const actor = svg.replace('0 0 100 100', '0 0 60 100')
const calls: string[] = []
const AI = { async run(model: string, input: any) {
  calls.push(model)
  let text: string
  if (model === SCRIPT_MODEL) text = ['T|7 วิธีหนีแฟน', 'C|ต้น|จอมแผน', 'C|ฟ้า|จับผิด', ...Array.from({ length: 20 }, (_, i) => `S|ห้องที่ ${Math.floor(i / 4)}|ต้นลองแผนใหม่หมายเลข ${i + 1} แต่ฟ้ารู้ทันอีก`), 'E|รอดไหม'].join('\n')
  else {
    const n = input.messages[1].content.split('\n').filter((l: string) => /^S\d+ \|/.test(l)).length
    text = JSON.stringify({ shots: Array.from({ length: n }, (_, i) => ({ bg: i % 8 < 4 ? 'bg1' : 'bg2', actors: ['a1', 'p1'], cam: 'in' })), art: { bg1: bg, bg2: bg.replace('e8b04a', '224466'), a1: actor, p1: actor } })
  }
  const sse = `data: ${JSON.stringify({ response: text })}\n\ndata: ${JSON.stringify({ response: '', usage: { prompt_tokens: 900, completion_tokens: 700 } })}\n\ndata: [DONE]\n\n`
  return new Response(sse).body
} }

const userScript = Array.from({ length: 8 }, (_, i) => `ต้น: ประโยคที่ ${i + 1} ของบทผู้ใช้`).join('\n')
for (const body of [
  { topic: '7วิธีหนีแฟนเที่ยว', genre: 'whatif', voice: 'male', music: 'auto', brand: '', brief: 'ตลก' },
  { topic: 'บทของฉัน', genre: 'other', voice: 'male', music: 'auto', brand: '', source: 'user', script: userScript },
]) {
  calls.length = 0
  const pending: Promise<unknown>[] = []
  const request = new Request('http://x/api/generate', { method: 'POST', body: JSON.stringify(body), headers: { authorization: 'Bearer s', cookie: 'noar_session=s' } })
  const res = await onRequestPost({ request, env: { AI, DB: db, ADMIN_KEY: 'k', ASSETS: assets } as any, params: {}, waitUntil: (p) => pending.push(p) })
  const out = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
  const last = out.at(-1)
  if (!last.done) { console.log('FAIL', JSON.stringify(last)); process.exit(1) }
  const p = last.done.production
  const user = body.source === 'user'
  const expect = user ? [ART_MODEL] : [SCRIPT_MODEL, ART_MODEL]
  const good = calls.join() === expect.join() && !!p.vector?.art.a1 && !!p.vector.art.p1 && p.vector.shots.length === p.timeline.length && p.timeline.length === (user ? splitScript(userScript).length : 20)
  console.log(good ? 'PASS' : 'FAIL', user ? 'บทผู้ใช้' : 'AI เขียนบท', `${p.timeline.length} ช็อต, เรียก ${calls.length} ครั้ง, ${p.meta.neurons.spent} neurons (จำลอง)`)
  if (!user) writeFileSync(process.env.STORY_OUT ?? '/dev/null', JSON.stringify(p.story))
  if (!good) process.exit(1)
}
