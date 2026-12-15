// End-to-end orchestration test with mocked Workers AI and D1. No paid inference is called.
import { readFileSync, writeFileSync } from 'node:fs'
import { onRequestPost } from '../functions/api/generate'
import { ART_MODEL, SCRIPT_MODEL, VISUAL_MODEL, splitScript } from '../shared/director'

const db = { prepare: (sql: string) => { const s: any = { bind: () => s, run: async () => ({}), all: async () => ({ results: [] }), first: async () => (/FROM sessions/.test(sql) ? { user: 'admin', ref, expires: Date.now() + 1e6 } : null) }; return s } }
const ref = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('k'))).toString('hex')
const assets = { fetch: async (u: string) => new Response(readFileSync(`public${new URL(u).pathname}`)) }
const svg = '<svg viewBox="0 0 100 100"><rect x="5" y="20" width="90" height="70" rx="8" fill="#e8b04a" stroke="#3a2010" stroke-width="4"/><circle cx="50" cy="20" r="14" fill="#d9402f"/></svg>'
const bg = svg.replace('0 0 100 100', '0 0 108 192')
const actor = svg.replace('0 0 100 100', '0 0 60 100')
const calls: string[] = []
let artCalls = 0
const AI = { async run(model: string, input: any) {
  calls.push(model)
  if (model === SCRIPT_MODEL) {
    const text = ['T|7 วิธีหนีแฟน', 'C|ต้น|จอมแผน|species=มนุษย์;colors=น้ำเงิน,ครีม', 'C|ฟ้า|จับผิด|species=มนุษย์;colors=ชมพู,ขาว', ...Array.from({ length: 20 }, (_, i) => `S|ห้องที่ ${Math.floor(i / 4)}|ต้นลองแผนใหม่หมายเลข ${i + 1} แต่ฟ้ารู้ทันอีก`), 'E|รอดไหม'].join('\n')
    const sse = `data: ${JSON.stringify({ response: text })}\n\ndata: ${JSON.stringify({ response: '', usage: { prompt_tokens: 900, completion_tokens: 700 } })}\n\ndata: [DONE]\n\n`
    return new Response(sse).body
  }
  if (model === VISUAL_MODEL) {
    return { output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify({ score: 88, issues: ['bg1 focal point can be stronger'], fixes: [{ assetId: 'bg1', priority: 'high', problem: 'weak focal hierarchy', instruction: 'strengthen the central focal object and improve foreground depth' }], notes: [] }) }] }], usage: { input_tokens: 900, output_tokens: 700 } }
  }
  if (model === ART_MODEL && String(input.messages?.[0]?.content).startsWith('You draw ONE SVG asset')) {
    const id = /Asset id: (\w+)/.exec(input.messages[1].content)![1]
    const one = id.startsWith('bg') ? bg.replace('e8b04a', id === 'bg1' ? 'e8b04a' : '224466') : actor
    return new Response(`data: ${JSON.stringify({ response: `\`\`\`svg\n${one}\n\`\`\`` })}\n\ndata: ${JSON.stringify({ response: '', usage: { prompt_tokens: 600, completion_tokens: 500 } })}\n\ndata: [DONE]\n\n`).body
  }
  artCalls++
  // ที่เหลือคือรอบซ่อมตามผลตรวจของ Muse (ต้นฉบับวาดทีละชิ้นด้านบนแล้ว)
  const text = JSON.stringify({ art: { bg1: bg.replace('e8b04a', '44aa88') } })
  const sse = `data: ${JSON.stringify({ response: text })}\n\ndata: ${JSON.stringify({ response: '', usage: { prompt_tokens: 900, completion_tokens: 700 } })}\n\ndata: [DONE]\n\n`
  return new Response(sse).body
} }

const userScript = Array.from({ length: 8 }, (_, i) => `ต้น: ประโยคที่ ${i + 1} ของบทผู้ใช้`).join('\n')
for (const body of [
  { topic: '7วิธีหนีแฟนเที่ยว', genre: 'whatif', voice: 'male', music: 'auto', brand: '', brief: 'ตลก' },
  { topic: 'บทของฉัน', genre: 'other', voice: 'male', music: 'auto', brand: '', source: 'user', script: userScript },
]) {
  calls.length = 0
  artCalls = 0
  const pending: Promise<unknown>[] = []
  const request = new Request('http://x/api/generate', { method: 'POST', body: JSON.stringify(body), headers: { authorization: 'Bearer s', cookie: 'noar_session=s' } })
  const res = await onRequestPost({ request, env: { AI, DB: db, ADMIN_KEY: 'k', ASSETS: assets } as any, params: {}, waitUntil: (p) => pending.push(p) })
  const out = (await res.text()).trim().split('\n').map((l) => JSON.parse(l))
  const last = out.at(-1)
  if (!last.done) { console.log('FAIL', JSON.stringify(last)); process.exit(1) }
  const p = last.done.production
  const user = body.source === 'user'
  // วาดทีละชิ้น: [SCRIPT] + ART×N (ชิ้นละ 1 ครั้ง) + VISUAL + ART (ซ่อม)
  const drawn = calls.length - (user ? 0 : 1) - 2
  const expect = [...(user ? [] : [SCRIPT_MODEL]), ...Array(drawn).fill(ART_MODEL), VISUAL_MODEL, ART_MODEL]
  const good = drawn >= (user ? 1 : 2) && calls.join() === expect.join() && !!p.vector?.art.bg1 && (user || !!p.vector.art.bg2) && (user || !!p.vector.art.a1) && p.vector.art.bg1.includes('#44aa88') && p.vector.shots.length === p.timeline.length && p.timeline.length === (user ? splitScript(userScript).length : 20) && p.meta.visualModel === VISUAL_MODEL && p.meta.quality?.visualAudit
  if (!good) console.log('DEBUG', { drawn, calls: calls.map((c) => c.split('/').pop()), art: Object.keys(p.vector?.art ?? {}), bg1patched: p.vector?.art.bg1?.includes('#44aa88'), shots: p.vector?.shots.length, tl: p.timeline.length, vm: p.meta.visualModel, va: p.meta.quality?.visualAudit })
  console.log(good ? 'PASS' : 'FAIL', user ? 'บทผู้ใช้' : 'AI Director', `${p.timeline.length} ช็อต, เรียก ${calls.length} ครั้ง, ${p.meta.neurons.spent} units (จำลอง)`)
  if (!user) writeFileSync(process.env.STORY_OUT ?? '/dev/null', JSON.stringify(p.story))
  if (!good) process.exit(1)
}
