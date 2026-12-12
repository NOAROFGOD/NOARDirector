// GET /api/admin/brain/stats | /reports — เฉพาะ Admin
import { handleAdminBrain } from '../../../../shared/brain-v3/admin.js'
import { getBrain, reportStore } from '../../../../server/brain-v3'
import { guard } from '../../../../server/lib'

export const onRequestGet = guard(async ({ request, env, user }, db) =>
  handleAdminBrain(request, env, {
    isAdmin: () => user?.plan === 'admin',
    brain: getBrain(env, request),
    store: reportStore(db),
  }),
)
