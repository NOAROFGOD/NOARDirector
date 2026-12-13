export type Genre = 'history' | 'whatif' | 'experiment' | 'legend' | 'other'
export type MovieStatus = 'draft' | 'rendering' | 'done' | 'failed'
export type TimeOfDay = 'dawn' | 'day' | 'evening' | 'night'

export interface Movie {
  id: string
  title: string
  genre: Genre
  status: MovieStatus
  duration: number // seconds
  shots: number
  updated: string
  from: string
  to: string
  emoji: string
}

export interface Character {
  id: string
  name: string
  category: string
  emoji: string
  note?: string
}

export interface Scene {
  id: string
  name: string
  category: string
  time: TimeOfDay
  from: string
  to: string
}

import type { Production } from '../shared/director'

export interface Shot {
  art?: import('../shared/svg-art').ShotArt
  sec?: number
  scene?: string
  mood?: string
  speaker?: string
  id: string
  say: string
  bg: string
  items: string[]
  view: 'wide' | 'mid' | 'close' | 'face'
  cam: 'still' | 'push' | 'pull' | 'left' | 'right' | 'up' | 'down' | 'shake' | 'drift'
  key?: string
  move?: 'none' | 'left' | 'right'
  card?: { title: string; lines: string[] }
  intent?: string
  action?: string
  lighting?: string
  atmosphere?: string
  light?: number
}

export interface Draft {
  projectId?: string
  production?: Production
  title: string
  genre: Genre
  topic: string
  hook: string
  tone: string
  duration: number
  voice: 'male' | 'female'
  music: string
  brand: string
  caption: string
  hashtags: string[]
  shots: Shot[]
}

export interface RenderJob {
  id: string
  title: string
  quality: '720p' | '1080p'
  progress: number
  status: 'queued' | 'rendering' | 'done' | 'failed'
  stage: string
  eta: string
}
