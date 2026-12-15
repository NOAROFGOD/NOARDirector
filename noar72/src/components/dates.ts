export const daysLeft = (expires: string, today: string) => Math.round((Date.parse(expires) - Date.parse(today)) / 864e5)
export const thaiDate = (v: string | null) => (v ? new Date(v).toLocaleDateString('th-TH', { dateStyle: 'medium' }) : '-')
