import { Clock, Layers } from 'lucide-react'
import type { Movie, Shot } from '../types'
import { characterById, genres, sceneName, statusLabel } from '../data/mock'
import { Badge, Card, cn, statusTone } from './ui'

export const fmtDuration = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export function MovieCard({ movie, onClick }: { movie: Movie; onClick?: () => void }) {
  const genre = genres.find((g) => g.id === movie.genre)
  return (
    <Card onClick={onClick} className="group overflow-hidden transition hover:border-ink-500 hover:shadow-glow">
      <div
        className="relative grid aspect-[16/10] place-items-center"
        style={{ background: `linear-gradient(145deg, ${movie.from}, ${movie.to})` }}
      >
        <span className="text-6xl drop-shadow-[0_6px_12px_rgba(0,0,0,.5)] transition group-hover:scale-110">
          {movie.emoji}
        </span>
        <div className="absolute left-3 top-3">
          <Badge tone={statusTone(movie.status)}>{statusLabel[movie.status]}</Badge>
        </div>
        <div className="absolute bottom-3 right-3 rounded-md bg-black/55 px-2 py-0.5 text-[11px] text-white">
          {fmtDuration(movie.duration)}
        </div>
      </div>
      <div className="p-4">
        <div className="line-clamp-1 font-medium text-white">{movie.title}</div>
        <div className="mt-1 text-xs text-ink-400">{genre?.name}</div>
        <div className="mt-3 flex items-center gap-4 text-xs text-ink-300">
          <span className="inline-flex items-center gap-1">
            <Layers size={13} /> {movie.shots} ช็อต
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={13} /> {movie.updated}
          </span>
        </div>
      </div>
    </Card>
  )
}

/** กรอบตัวอย่าง 9:16 วาดจากข้อมูลช็อต (ยังไม่ใช่ภาพเรนเดอร์จริง) */
export function ShotPreview({
  shot,
  brand,
  className,
}: {
  shot: Shot
  brand: string
  className?: string
}) {
  const scene = sceneName(shot.bg)
  const parts = shot.say.split('|').map((p) => p.trim())
  const size = shot.view === 'wide' ? 'text-5xl' : shot.view === 'mid' ? 'text-6xl' : 'text-7xl'
  return (
    <div
      className={cn('relative aspect-[9/16] overflow-hidden rounded-2xl border border-ink-600', className)}
      style={{
        background: `linear-gradient(180deg, ${scene?.from ?? '#333'}, ${scene?.to ?? '#111'})`,
      }}
    >
      <div className="absolute inset-x-0 top-3 text-center text-[10px] font-medium text-white/70">{brand}</div>
      <div className="absolute inset-x-0 bottom-[34%] flex items-end justify-center gap-2 px-4">
        {shot.items.length === 0 && <span className="text-xs text-white/40">ไม่มีของในฉาก</span>}
        {shot.items.map((id) => (
          <span key={id} className={cn(size, 'drop-shadow-[0_8px_10px_rgba(0,0,0,.45)]')}>
            {characterById(id)?.emoji ?? '❔'}
          </span>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-black/70 to-transparent" />
      <div className="absolute inset-x-3 bottom-[9%] text-center font-display font-bold leading-tight text-white [text-shadow:0_2px_8px_rgba(0,0,0,.8)]">
        {parts.map((p, i) => (
          <div key={i} className={i === 0 ? 'text-lg' : 'text-xl text-gold-300'}>
            {p}
          </div>
        ))}
      </div>
    </div>
  )
}
