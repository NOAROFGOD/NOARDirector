import { guard, json } from '../../../server/lib'

export const onRequestGet = guard(async ({ env, user }) => {
  const r = await env.AUDIO?.list({ prefix: `movies/${user!.id}/` })
  return json({ movies: (r?.objects ?? []).map((o) => ({ id: o.key.split('/').pop()!.replace('.mp4', ''), size: o.size })) })
})
