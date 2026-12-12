// FFmpeg.wasm สำรอง: แปลงไฟล์จากโหมดบันทึกสด (เช่น VP9/Opus) เป็น MP4 H.264 + AAC
// โหลดเฉพาะเมื่อจำเป็น ตัว core (~31 MB) มาจาก CDN เพราะใหญ่เกินลิมิตไฟล์ของ Cloudflare Pages
const CORE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm'
const MAX_INPUT = 200 * 1024 * 1024 // กันหน่วยความจำเต็มบนมือถือ
const TIMEOUT_MS = 15 * 60_000

export const transcodeArgs = (input: string, output: string, fps: number) => [
  '-i', input,
  '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-r', String(fps),
  '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
  '-movflags', '+faststart', output,
]

/** true = ไม่ใช่ MP4 ที่มีทั้ง H.264 และ AAC (ตรวจจากชื่อ sample entry หัว/ท้ายไฟล์) */
export async function needsTranscode(blob: Blob): Promise<boolean> {
  if (!blob.type.includes('mp4')) return true
  const N = 512 * 1024
  const parts = [blob.slice(0, N), blob.slice(Math.max(0, blob.size - N))]
  const s = (await Promise.all(parts.map(async (p) => new TextDecoder('latin1').decode(await p.arrayBuffer())))).join('')
  return !(/avc[13]/.test(s) && s.includes('mp4a'))
}

export async function transcodeToMp4(input: Blob, fps: number, cancelled: () => boolean, onProgress: (f: number) => void): Promise<Blob> {
  if (input.size > MAX_INPUT) throw new Error('ไฟล์ใหญ่เกินกว่าจะแปลงในเบราว์เซอร์')
  const [{ FFmpeg }, { toBlobURL, fetchFile }] = await Promise.all([import('@ffmpeg/ffmpeg'), import('@ffmpeg/util')])
  const ff = new FFmpeg()
  const abort = new AbortController()
  const started = Date.now()
  const watch = setInterval(() => {
    if (cancelled() || Date.now() - started > TIMEOUT_MS) { abort.abort(); ff.terminate() }
  }, 500)
  try {
    ff.on('progress', ({ progress }) => onProgress(Math.min(1, Math.max(0, progress))))
    await ff.load({
      coreURL: await toBlobURL(`${CORE}/ffmpeg-core.js`, 'text/javascript'),
      wasmURL: await toBlobURL(`${CORE}/ffmpeg-core.wasm`, 'application/wasm'),
    }, { signal: abort.signal })
    const src = input.type.includes('mp4') ? 'in.mp4' : 'in.webm'
    await ff.writeFile(src, await fetchFile(input))
    const code = await ff.exec(transcodeArgs(src, 'out.mp4', fps))
    if (code !== 0) throw new Error(`FFmpeg จบด้วยรหัส ${code}`)
    const data = (await ff.readFile('out.mp4')) as Uint8Array
    if (!data.length) throw new Error('FFmpeg ไม่ได้สร้างไฟล์')
    return new Blob([data.slice() as BlobPart], { type: 'video/mp4' })
  } finally {
    clearInterval(watch)
    ff.terminate()
  }
}
