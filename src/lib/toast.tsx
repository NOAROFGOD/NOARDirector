import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Kind = 'ok' | 'error' | 'info'
interface Item { id: number; text: string; kind: Kind; action?: { label: string; run: () => void } }
type Push = (text: string, kind?: Kind, action?: Item['action']) => void

const Ctx = createContext<Push>(() => {})
export const useToast = () => useContext(Ctx)

/** แจ้งเตือนสั้นๆ มุมล่างจอ หายเองใน 4 วินาที */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const seq = useRef(0)
  const push = useCallback<Push>((text, kind = 'ok', action) => {
    const id = ++seq.current
    setItems((x) => [...x.slice(-3), { id, text, kind, action }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4000)
  }, [])
  const tone = { ok: 'bg-ink-100', error: 'bg-[#d70015]', info: 'bg-ink-300' } as const
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-4 z-[70] flex flex-col items-center gap-2 px-4">
        {items.map((i) => (
          <div key={i.id} className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-full px-5 py-3 text-[14px] text-white shadow-pop ${tone[i.kind]}`}>
            <span className="min-w-0 break-words">{i.text}</span>
            {i.action && <button type="button" onClick={() => { i.action!.run(); setItems((x) => x.filter((y) => y.id !== i.id)) }} className="shrink-0 font-semibold underline">{i.action.label}</button>}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
