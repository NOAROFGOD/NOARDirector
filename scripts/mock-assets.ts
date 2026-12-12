// ASSETS จำลอง: อ่านไฟล์จาก public/ เหมือน Cloudflare Pages
import { readFileSync } from 'node:fs'
export const assets = {
  fetch: async (u: any) => new Response(readFileSync(new URL('../public' + new URL(typeof u === 'string' ? u : u.url).pathname, import.meta.url))),
}
