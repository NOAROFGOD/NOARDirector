// แพ็กเกจและโควตาต่อวัน (null = ไม่จำกัด) — แก้ราคา/จำนวนที่ไฟล์นี้ที่เดียว
export const PLANS = {
  free: { name: 'ฟรี', price: 0, clip: 2, ai: 3 },
  plus: { name: 'Plus+', price: 99, clip: 5, ai: 8 },
  pro: { name: 'Pro', price: 299, clip: null, ai: null },
} as const
export const PLAN_DAYS = 30
export const limitOf = (plan: string, kind: 'ai' | 'clip'): number | null =>
  plan === 'admin' ? null : (PLANS[plan as keyof typeof PLANS] ?? PLANS.free)[kind]
