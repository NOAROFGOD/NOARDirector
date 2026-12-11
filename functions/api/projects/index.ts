import { guard, json } from '../../../server/lib'

export const onRequestGet = guard(async ({ user }, db) => {
  const { results } = await db
    .prepare('SELECT id,title,genre,shots,updated FROM projects WHERE ?1=\'admin\' OR id IN (SELECT project FROM owners WHERE user=?1) ORDER BY updated DESC LIMIT 50')
    .bind(user!.id)
    .all()
  return json({ projects: results })
})
