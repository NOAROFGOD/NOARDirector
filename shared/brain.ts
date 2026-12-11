/**
 * NOAR Production Brain retrieval.
 * The 11 MB knowledge base is deployed as a Pages static asset, not bundled into the Worker.
 * Each generation retrieves a small, topic-relevant subset before any model is called.
 */
type BrainRequest = { topic: string; genre?: string; brief?: string }
let cachedText: string | null = null
let cachedAt = 0
const CACHE_MS = 10 * 60 * 1000
const ASSET_PATH = '/knowledge/noar-production-brain-v2.txt'

function termsOf(s: string): string[] {
  const normalized = s.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, ' ')
  const tokens = normalized.split(/\s+/).filter(x => x.length >= 2)
  const thaiRuns = normalized.match(/[\u0E00-\u0E7F]{2,}/g) ?? []
  return [...new Set([...tokens, ...thaiRuns])].slice(0, 80)
}

function scoreChunk(chunk: string, terms: string[]): number {
  const lower = chunk.toLowerCase()
  let score = 0
  for (const term of terms) {
    if (lower.includes(term)) score += Math.min(5, Math.floor(lower.split(term).length - 1))
  }
  if (/DRAMATIC SCENARIO/.test(chunk)) score *= 0.65
  if (/^0[012] /.test(chunk)) score += 3
  return score
}

async function getBrainText(env: any, request: Request): Promise<string> {
  const now = Date.now()
  if (cachedText && now - cachedAt < CACHE_MS) return cachedText
  if (!env.ASSETS?.fetch) throw new Error('ไม่พบ Cloudflare Pages ASSETS binding สำหรับ Production Brain')
  const assetUrl = new URL(ASSET_PATH, request.url)
  const response = await env.ASSETS.fetch(new Request(assetUrl.toString(), { method: 'GET' }))
  if (!response.ok) throw new Error(`โหลด Production Brain ไม่สำเร็จ (HTTP ${response.status})`)
  const text = await response.text()
  if (text.length < 100_000 || !text.includes('NOAR PRODUCTION BRAIN V2')) {
    throw new Error('ไฟล์ Production Brain ที่ deploy ไม่ถูกต้องหรือไม่ใช่ V2')
  }
  cachedText = text
  cachedAt = now
  return text
}

export async function retrieveProductionBrain(env: any, request: Request, req: BrainRequest) {
  const full = await getBrainText(env, request)
  const terms = termsOf(`${req.topic} ${req.genre ?? ''} ${req.brief ?? ''}`)
  const chunks = full.split(/(?=^(?:\d{2} [A-Z][A-Z0-9 /&-]*|DRAMATIC SCENARIO \d{5}|[A-Z][A-Z0-9 &/-]{7,})\s*$)/m)
    .map((body, index) => ({ body: body.trim(), index }))
    .filter(x => x.body.length > 180)
  const mustHave = [
    chunks.find(x => x.body.startsWith('00 PURPOSE AND SYSTEM CONTRACT')),
    chunks.find(x => x.body.startsWith('01 INSTRUCTION PRIORITY')),
    chunks.find(x => x.body.startsWith('19 JSON AND RENDERER CONTRACT')),
    chunks.find(x => x.body.startsWith('21 QUALITY ASSURANCE')),
  ].filter(Boolean) as typeof chunks
  const chosen = [...mustHave]
  const used = new Set(chosen.map(x => x.index))
  const ranked = chunks
    .filter(x => !used.has(x.index))
    .map(x => ({ ...x, score: scoreChunk(x.body, terms) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
  for (const item of ranked) {
    if (chosen.length >= 9) break
    if (item.score <= 0 && chosen.length >= 6) break
    chosen.push(item)
  }
  const context = chosen
    .sort((a, b) => a.index - b.index)
    .map(x => x.body.slice(0, 2600))
    .join('\n\n--- RETRIEVED KNOWLEDGE ---\n\n')
    .slice(0, 15_000)
  return {
    context,
    chars: context.length,
    source: 'NOAR_PRODUCTION_BRAIN_V2',
    chunks: chosen.length,
  }
}
