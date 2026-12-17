export type Batch = {
  place: 'shop' | 'godown'
  packs: number
  expires: string
}

export function availability(batches: Batch[], input: string, today: string) {
  const requested = Number(input)
  if (!/^[0-9]+$/.test(input) || !Number.isSafeInteger(requested) || requested < 1) return null
  let shop = 0
  let godown = 0
  let dueToday = 0
  for (const batch of batches) {
    if (batch.expires < today) continue
    if (batch.expires === today) dueToday += batch.packs
    if (batch.place === 'shop') shop += batch.packs
    else godown += batch.packs
  }
  const shortage = Math.max(0, requested - shop)
  const transfer = Math.min(godown, shortage)
  return { shop, godown, dueToday, shortage, transfer, order: shortage - transfer }
}
