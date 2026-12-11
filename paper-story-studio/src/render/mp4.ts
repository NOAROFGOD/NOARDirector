// ตัวห่อไฟล์ MP4 (H.264 + AAC) เขียนเอง ไม่พึ่งแพ็กเกจภายนอก: เลย์เอาต์ faststart (moov ก่อน mdat) เล่นได้ทันทีหลังดาวน์โหลด
// ตัวห่อไม่ถือข้อมูลวิดีโอไว้ในหน่วยความจำ: รับเฉพาะตารางตัวอย่าง (เล็ก) แล้วคืนส่วนหัวให้ไปต่อกับข้อมูลเป็น Blob
export interface Sample { size: number; dur: number; key: boolean } // dur เป็นหน่วย timescale ของแทร็ก
export interface ChunkMeta { track: 0 | 1; samples: Sample[] } // 0 = วิดีโอ, 1 = เสียง (เรียงตามลำดับไฟล์)
export interface Mp4Config {
  width: number; height: number; fps: number
  avcC: Uint8Array
  aac: Uint8Array | null // AudioSpecificConfig
  sampleRate: number; channels: number
  audioDelay: number // จำนวน sample ที่ต้องข้ามต้นแทร็กเสียง (encoder priming) ใช้ผ่าน edit list
}

const te = new TextEncoder()
const cat = (...p: Uint8Array[]) => {
  const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0))
  let o = 0
  for (const x of p) { out.set(x, o); o += x.length }
  return out
}
const u8 = (...n: number[]) => Uint8Array.from(n)
const u16 = (n: number) => u8((n >> 8) & 255, n & 255)
const u32 = (n: number) => u8((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255)
const z = (n: number) => new Uint8Array(n)
const box = (type: string, ...p: Uint8Array[]) => { const b = cat(...p); return cat(u32(8 + b.length), te.encode(type), b) }
const full = (type: string, ver: number, flags: number, ...p: Uint8Array[]) => box(type, u32(((ver << 24) | flags) >>> 0), ...p)
const MATRIX = cat(u32(0x10000), z(12), u32(0x10000), z(12), u32(0x40000000))

const runs = <T,>(xs: T[], eq: (a: T, b: T) => boolean = (a, b) => a === b) => {
  const out: { v: T; n: number }[] = []
  for (const x of xs) {
    const l = out[out.length - 1]
    if (l && eq(l.v, x)) l.n++
    else out.push({ v: x, n: 1 })
  }
  return out
}

function esds(asc: Uint8Array) {
  const dsi = cat(u8(0x05, asc.length), asc)
  const dcd = cat(u8(0x04, 13 + dsi.length, 0x40, 0x15), z(3), u32(0), u32(0), dsi)
  const es = cat(u8(0x03, 3 + dcd.length + 3), u16(0), u8(0), dcd, u8(0x06, 0x01, 0x02))
  return full('esds', 0, 0, es)
}

export interface Layout { head: Uint8Array; mdatBytes: number; videoSec: number; audioSec: number }

/** ส่วนหัวไฟล์ (ftyp + moov + หัว mdat) สำหรับข้อมูลที่จะตามมาตามลำดับ chunks */
export function layoutMp4(cfg: Mp4Config, chunks: ChunkMeta[]): Layout {
  const vTs = cfg.fps * 1000
  const aTs = cfg.sampleRate
  const hasAudio = !!cfg.aac && chunks.some((c) => c.track === 1)
  const vSamples = chunks.filter((c) => c.track === 0).flatMap((c) => c.samples)
  const aSamples = chunks.filter((c) => c.track === 1).flatMap((c) => c.samples)
  const vDur = vSamples.reduce((n, s) => n + s.dur, 0)
  const aDur = aSamples.reduce((n, s) => n + s.dur, 0)
  const movieMs = Math.round((vDur / vTs) * 1000)
  const ftyp = box('ftyp', te.encode('isom'), u32(512), te.encode('isom'), te.encode('iso2'), te.encode('avc1'), te.encode('mp41'))

  const trackBox = (id: number, kind: 'v' | 'a', ts: number, dur: number, samples: Sample[], base: number) => {
    const mine = chunks.map((c, i) => ({ c, i })).filter((x) => x.c.track === (kind === 'v' ? 0 : 1))
    let offset = base
    const offs = new Map<number, number>()
    let pos = 0
    for (let i = 0; i < chunks.length; i++) {
      offs.set(i, base + pos)
      pos += chunks[i].samples.reduce((n, s) => n + s.size, 0)
    }
    void offset
    const stco = full('stco', 0, 0, u32(mine.length), ...mine.map((x) => u32(offs.get(x.i)!)))
    const stscRuns = runs(mine.map((x) => x.c.samples.length))
    let first = 1
    const stscE = stscRuns.map((r) => { const e = cat(u32(first), u32(r.v), u32(1)); first += r.n; return e })
    const stsc = full('stsc', 0, 0, u32(stscE.length), ...stscE)
    const sttsR = runs(samples.map((s) => s.dur))
    const stts = full('stts', 0, 0, u32(sttsR.length), ...sttsR.map((r) => cat(u32(r.n), u32(r.v))))
    const stsz = full('stsz', 0, 0, u32(0), u32(samples.length), ...samples.map((s) => u32(s.size)))
    const keys = samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean)
    const stss = kind === 'v' ? full('stss', 0, 0, u32(keys.length), ...keys.map(u32)) : new Uint8Array(0)

    const entry = kind === 'v'
      ? box('avc1', z(6), u16(1), z(16), u16(cfg.width), u16(cfg.height), u32(0x480000), u32(0x480000), u32(0), u16(1), z(32), u16(0x18), u16(0xffff),
          box('avcC', cfg.avcC))
      : box('mp4a', z(6), u16(1), z(8), u16(cfg.channels), u16(16), u16(0), u16(0), u32((cfg.sampleRate << 16) >>> 0), esds(cfg.aac!))
    const stbl = box('stbl', full('stsd', 0, 0, u32(1), entry), stts, stsc, stsz, stco, stss)
    const media = full('mdhd', 0, 0, u32(0), u32(0), u32(ts), u32(dur), u16(0x55c4), u16(0))
    const hdlr = full('hdlr', 0, 0, u32(0), te.encode(kind === 'v' ? 'vide' : 'soun'), z(12), te.encode(kind === 'v' ? 'VideoHandler\0' : 'SoundHandler\0'))
    const dinf = box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1)))
    const head = kind === 'v' ? full('vmhd', 0, 1, z(8)) : full('smhd', 0, 0, z(4))
    const mdia = box('mdia', media, hdlr, box('minf', head, dinf, stbl))
    const tkhd = full('tkhd', 0, 7, u32(0), u32(0), u32(id), u32(0), u32(movieMs), z(8), u16(0), u16(0), u16(kind === 'a' ? 0x100 : 0), u16(0), MATRIX,
      u32(kind === 'v' ? cfg.width << 16 : 0), u32(kind === 'v' ? cfg.height << 16 : 0))
    // edit list ของเสียง: ตัด priming ของ encoder และตรึงความยาวให้เท่าวิดีโอเป๊ะ
    const edts = kind === 'a'
      ? box('edts', full('elst', 0, 0, u32(1), u32(movieMs), u32(cfg.audioDelay), u16(1), u16(0)))
      : new Uint8Array(0)
    return box('trak', tkhd, edts, mdia)
  }

  const build = (base: number) => {
    const mvhd = full('mvhd', 0, 0, u32(0), u32(0), u32(1000), u32(movieMs), u32(0x10000), u16(0x100), z(10), MATRIX, z(24), u32(hasAudio ? 3 : 2))
    return box('moov', mvhd, trackBox(1, 'v', vTs, vDur, vSamples, base), hasAudio ? trackBox(2, 'a', aTs, aDur, aSamples, base) : new Uint8Array(0))
  }
  const mdatBytes = chunks.reduce((n, c) => n + c.samples.reduce((m, s) => m + s.size, 0), 0)
  const moovLen = build(0).length
  const base = ftyp.length + moovLen + 8
  const moov = build(base)
  if (mdatBytes + 8 > 0xffffffff) throw new Error('ไฟล์ใหญ่เกินที่ MP4 แบบมาตรฐานรองรับ')
  return { head: cat(ftyp, moov, u32(mdatBytes + 8), te.encode('mdat')), mdatBytes, videoSec: vDur / vTs, audioSec: hasAudio ? Math.min(aDur / aTs, movieMs / 1000) : 0 }
}

// ───────── อ่านกลับเพื่อตรวจไฟล์ (ใช้ตรวจหลังเรนเดอร์และในชุดทดสอบ) ─────────
export interface TrackInfo { handler: string; timescale: number; duration: number; samples: number; seconds: number; sizes: number; firstOffset: number; editMs: number | null; mediaTime: number | null }
export interface Mp4Info { moovFirst: boolean; movieSeconds: number; tracks: TrackInfo[] }

export function inspectMp4(buf: ArrayBuffer): Mp4Info {
  const dv = new DataView(buf)
  const type = (o: number) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3))
  const kids = (start: number, end: number) => {
    const out: { t: string; s: number; e: number }[] = []
    for (let o = start; o + 8 <= end;) {
      const size = dv.getUint32(o)
      const t = type(o + 4)
      if (size < 8 || (o + size > end && t !== 'mdat')) break // mdat อาจถูกตัดท้าย (อ่านเฉพาะส่วนหัวไฟล์)
      out.push({ t, s: o + 8, e: Math.min(o + size, end) })
      o += size
    }
    return out
  }
  const find = (p: { s: number; e: number }, ...path: string[]): { s: number; e: number } | undefined => {
    let cur: { s: number; e: number } | undefined = p
    for (const t of path) cur = cur && kids(cur.s, cur.e).find((k) => k.t === t)
    return cur
  }
  const top = kids(0, buf.byteLength)
  const moov = top.find((b) => b.t === 'moov')
  if (!moov) throw new Error('ไม่พบ moov')
  const mdat = top.find((b) => b.t === 'mdat')
  const mvhd = find(moov, 'mvhd')!
  const info: Mp4Info = { moovFirst: !!mdat && moov.s < mdat.s, movieSeconds: dv.getUint32(mvhd.s + 16) / dv.getUint32(mvhd.s + 12), tracks: [] }
  for (const trak of kids(moov.s, moov.e).filter((k) => k.t === 'trak')) {
    const mdhd = find(trak, 'mdia', 'mdhd')!
    const hdlr = find(trak, 'mdia', 'hdlr')!
    const stbl = find(trak, 'mdia', 'minf', 'stbl')!
    const ts = dv.getUint32(mdhd.s + 12)
    const stts = find(stbl, 'stts')!
    let n = 0
    let d = 0
    for (let i = 0, c = dv.getUint32(stts.s + 4); i < c; i++) {
      const k = dv.getUint32(stts.s + 8 + i * 8)
      n += k
      d += k * dv.getUint32(stts.s + 12 + i * 8)
    }
    const stsz = find(stbl, 'stsz')!
    let sizes = 0
    for (let i = 0, c = dv.getUint32(stsz.s + 8); i < c; i++) sizes += dv.getUint32(stsz.s + 12 + i * 4)
    const stco = find(stbl, 'stco')!
    const elst = find(trak, 'edts', 'elst')
    info.tracks.push({
      handler: type(hdlr.s + 8), timescale: ts, duration: dv.getUint32(mdhd.s + 16), samples: n, seconds: d / ts, sizes,
      firstOffset: dv.getUint32(stco.s + 8),
      editMs: elst ? dv.getUint32(elst.s + 8) : null, mediaTime: elst ? dv.getInt32(elst.s + 12) : null,
    })
  }
  return info
}
