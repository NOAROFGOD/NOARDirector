export interface CraftCard { id: string; cat: string; name: string; cues: string[]; do: string; avoid: string; apply: Record<string, string> }
export const BRAIN_FILE: string
export function tokenize(text: unknown): Set<string>
export function matchCues(text: string, cards: CraftCard[]): { card: CraftCard; cue: string }[]
export function createBrain(fetchJson: (name: string) => Promise<any>): {
  load(): Promise<any>
  cards(): Promise<CraftCard[]>
  stats(): Promise<any>
  retrieve(req: any, opts?: any): Promise<{ used: Record<string, any[]>; summary: { total: number; ms: number; matchedPrompt: boolean } }>
}
export function formatBrainContext(result: any, opts?: { maxChars?: number }): { text: string; ids: string[] }
