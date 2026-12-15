/** รันงานเตรียมระบบ (เช่น CREATE TABLE) แค่ครั้งเดียวต่อ isolate; ถ้าล้มจะลองใหม่ครั้งถัดไป */
export function memoAsync<A extends unknown[]>(fn: (...a: A) => Promise<void>): (...a: A) => Promise<void> {
  let p: Promise<void> | null = null
  return (...a: A) => (p ??= fn(...a).catch((e) => { p = null; throw e }))
}
