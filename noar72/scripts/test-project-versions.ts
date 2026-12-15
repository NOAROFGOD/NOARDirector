import { createProjectSnapshot } from '../server/lib'

const calls: { sql: string; values: unknown[] }[] = []
const db = {
  prepare(sql: string) {
    const entry = { sql, values: [] as unknown[] }
    calls.push(entry)
    return {
      bind(...values: unknown[]) { entry.values = values; return this },
      async run() { return { success: true } },
      async first() { return null },
      async all() { return { results: [] } },
    }
  },
} as any

async function main() {
  const production = { plan: { title: 'NOAR Test' }, timeline: [] }
  const id = await createProjectSnapshot(db, 'project-1', JSON.stringify(production), 'before edit')
  if (!id || calls.length !== 2) throw new Error('snapshot insert/retention statements were not issued')
  if (!calls[0].sql.includes('INSERT INTO project_versions')) throw new Error('snapshot insert SQL missing')
  if (calls[0].values[1] !== 'project-1' || calls[0].values[3] !== 'before edit') throw new Error('snapshot metadata mismatch')
  if (!calls[1].sql.includes('LIMIT 30')) throw new Error('snapshot retention cap missing')
  let rejected = false
  try { await createProjectSnapshot(db, 'project-1', '{broken', 'bad') } catch { rejected = true }
  if (!rejected) throw new Error('corrupt project JSON should not be snapshotted')
  console.log('Project version snapshot tests passed')
}

void main()
