// ที่เก็บไฟล์ชั่วคราวของงานเรนเดอร์: IndexedDB (ทนรีเฟรช/ปิดแท็บ) ถ้าใช้ไม่ได้ (เช่น โหมดส่วนตัวบางเครื่อง) ใช้หน่วยความจำแทน
import type { JobMeta, StoredChunk } from './types'

export interface RenderStore {
  readonly persistent: boolean
  putJob(j: JobMeta): Promise<void>
  getJob(id: string): Promise<JobMeta | undefined>
  listJobs(): Promise<JobMeta[]>
  putChunk(c: StoredChunk): Promise<void>
  getChunk(key: string): Promise<StoredChunk | undefined>
  deleteChunks(jobId: string): Promise<void>
  putFile(id: string, b: Blob): Promise<void>
  getFile(id: string): Promise<Blob | undefined>
  deleteJob(id: string): Promise<void>
}

class MemoryStore implements RenderStore {
  persistent = false
  jobs = new Map<string, JobMeta>()
  chunks = new Map<string, StoredChunk>()
  files = new Map<string, Blob>()
  async putJob(j: JobMeta) { this.jobs.set(j.id, j) }
  async getJob(id: string) { return this.jobs.get(id) }
  async listJobs() { return [...this.jobs.values()] }
  async putChunk(c: StoredChunk) { this.chunks.set(c.key, c) }
  async getChunk(key: string) { return this.chunks.get(key) }
  async deleteChunks(jobId: string) { for (const k of [...this.chunks.keys()]) if (k.startsWith(`${jobId}:`)) this.chunks.delete(k) }
  async putFile(id: string, b: Blob) { this.files.set(id, b) }
  async getFile(id: string) { return this.files.get(id) }
  async deleteJob(id: string) { this.jobs.delete(id); this.files.delete(id); await this.deleteChunks(id) }
}

const req = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error ?? new Error('IndexedDB error')) })
const done = (t: IDBTransaction) => new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onerror = () => no(t.error ?? new Error('IndexedDB error')); t.onabort = () => no(t.error ?? new Error('IndexedDB aborted')) })

class IdbStore implements RenderStore {
  persistent = true
  constructor(private db: IDBDatabase) {}
  private async tx<T>(stores: string[], mode: IDBTransactionMode, fn: (t: IDBTransaction) => Promise<T> | T): Promise<T> {
    const t = this.db.transaction(stores, mode)
    const fin = done(t)
    const out = await fn(t)
    await fin
    return out
  }
  putJob(j: JobMeta) { return this.tx(['jobs'], 'readwrite', (t) => { t.objectStore('jobs').put(j) }) }
  getJob(id: string) { return this.tx(['jobs'], 'readonly', (t) => req(t.objectStore('jobs').get(id))) as Promise<JobMeta | undefined> }
  listJobs() { return this.tx(['jobs'], 'readonly', (t) => req(t.objectStore('jobs').getAll())) as Promise<JobMeta[]> }
  putChunk(c: StoredChunk) { return this.tx(['chunks'], 'readwrite', (t) => { t.objectStore('chunks').put(c) }) }
  getChunk(key: string) { return this.tx(['chunks'], 'readonly', (t) => req(t.objectStore('chunks').get(key))) as Promise<StoredChunk | undefined> }
  deleteChunks(jobId: string) {
    return this.tx(['chunks'], 'readwrite', (t) => { t.objectStore('chunks').delete(IDBKeyRange.bound(`${jobId}:`, `${jobId}:\uffff`)) })
  }
  putFile(id: string, b: Blob) { return this.tx(['files'], 'readwrite', (t) => { t.objectStore('files').put(b, id) }) }
  getFile(id: string) { return this.tx(['files'], 'readonly', (t) => req(t.objectStore('files').get(id))) as Promise<Blob | undefined> }
  async deleteJob(id: string) {
    await this.deleteChunks(id)
    await this.tx(['jobs', 'files'], 'readwrite', (t) => { t.objectStore('jobs').delete(id); t.objectStore('files').delete(id) })
  }
}

let store: Promise<RenderStore> | null = null
export function getStore(): Promise<RenderStore> {
  store ??= (async () => {
    try {
      if (typeof indexedDB === 'undefined') throw new Error('no idb')
      const db = await new Promise<IDBDatabase>((ok, no) => {
        const r = indexedDB.open('noar-render', 1)
        r.onupgradeneeded = () => {
          r.result.createObjectStore('jobs', { keyPath: 'id' })
          r.result.createObjectStore('chunks', { keyPath: 'key' })
          r.result.createObjectStore('files')
        }
        r.onsuccess = () => ok(r.result)
        r.onerror = () => no(r.error)
        r.onblocked = () => no(new Error('blocked'))
        setTimeout(() => no(new Error('timeout')), 4000)
      })
      const s = new IdbStore(db)
      await s.listJobs() // ลองใช้จริงหนึ่งครั้ง (บางเครื่องเปิดได้แต่เขียนไม่ได้)
      return s as RenderStore
    } catch (e) {
      console.warn('IndexedDB ใช้ไม่ได้ ใช้หน่วยความจำแทน', e)
      return new MemoryStore() as RenderStore
    }
  })()
  return store
}
export const memoryStoreForTest = () => new MemoryStore() as RenderStore

/** ขอให้เบราว์เซอร์ไม่ลบข้อมูลชั่วคราว + เช็กว่าที่ว่างพอ (bytes) */
export async function ensureSpace(need: number): Promise<{ ok: boolean; free: number | null }> {
  try {
    await navigator.storage?.persist?.()
    const e = await navigator.storage?.estimate?.()
    if (e?.quota == null || e.usage == null) return { ok: true, free: null }
    const free = e.quota - e.usage
    return { ok: free > need, free }
  } catch {
    return { ok: true, free: null }
  }
}
