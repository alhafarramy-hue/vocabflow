import type { Context, Config } from '@netlify/functions'
import { getStore } from '@netlify/blobs'

type Profile = {
  email: string
  score: number
  streak: number
}

function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return 'anonymous'
  const [local, domain] = email.split('@')
  const head = local.slice(0, 1) || '?'
  return `${head}***@${domain}`
}

export default async (_req: Request, _context: Context) => {
  const store = getStore('vocabflow-profiles')
  const { blobs } = await store.list({ prefix: 'profiles/' })

  const entries = await Promise.all(
    blobs.map(async (b) => (await store.get(b.key, { type: 'json' })) as Profile | null),
  )

  const ranked = entries
    .filter((p): p is Profile => p !== null && typeof p.score === 'number')
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((p) => ({
      email: maskEmail(p.email),
      score: p.score,
      streak: p.streak ?? 0,
    }))

  return Response.json({ leaderboard: ranked })
}

export const config: Config = {
  path: '/api/leaderboard',
  method: 'GET',
}
