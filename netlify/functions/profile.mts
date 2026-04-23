import type { Context, Config } from '@netlify/functions'
import { getUser } from '@netlify/identity'
import { getStore } from '@netlify/blobs'

type Profile = {
  email: string
  score: number
  streak: number
  currentWordIndex: number
  lastPlayedDate: string | null
  updatedAt: string
}

const EMPTY_PROFILE = (email: string): Profile => ({
  email,
  score: 0,
  streak: 0,
  currentWordIndex: 0,
  lastPlayedDate: null,
  updatedAt: new Date().toISOString(),
})

function computeStreak(prev: Profile, claimedStreak: number): { streak: number; lastPlayedDate: string } {
  const today = new Date().toISOString().slice(0, 10)
  if (prev.lastPlayedDate === today) {
    return { streak: Math.max(prev.streak, claimedStreak), lastPlayedDate: today }
  }
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)
  if (prev.lastPlayedDate === yesterday) {
    return { streak: prev.streak + 1, lastPlayedDate: today }
  }
  return { streak: 1, lastPlayedDate: today }
}

export default async (req: Request, _context: Context) => {
  const user = await getUser()
  if (!user) return new Response('Unauthorized', { status: 401 })

  const store = getStore('vocabflow-profiles')
  const key = `profiles/${user.id}`

  if (req.method === 'GET') {
    const existing = (await store.get(key, { type: 'json' })) as Profile | null
    const profile = existing ?? EMPTY_PROFILE(user.email ?? '')
    return Response.json(profile)
  }

  if (req.method === 'POST') {
    const body = (await req.json()) as Partial<Profile>
    const prev = ((await store.get(key, { type: 'json' })) as Profile | null) ?? EMPTY_PROFILE(user.email ?? '')

    const nextScore = Math.max(prev.score, Number(body.score) || 0)
    const { streak, lastPlayedDate } = computeStreak(prev, Number(body.streak) || 0)
    const next: Profile = {
      email: user.email ?? prev.email,
      score: nextScore,
      streak,
      currentWordIndex: Math.max(0, Number(body.currentWordIndex) || 0),
      lastPlayedDate,
      updatedAt: new Date().toISOString(),
    }

    await store.setJSON(key, next)
    return Response.json(next)
  }

  return new Response('Method Not Allowed', { status: 405 })
}

export const config: Config = {
  path: '/api/profile',
}
