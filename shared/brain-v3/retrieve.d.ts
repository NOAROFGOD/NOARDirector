export function createBrain(fetchJson: (name: string) => Promise<any>): {
  load(): Promise<any>
  retrieve(req: any, opts?: any): Promise<any>
  stats(): Promise<any>
}
export function formatBrainContext(result: any, opts?: { maxChars?: number }): string
