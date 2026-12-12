const PALETTE = ["#B45309", "#0F766E", "#1D4ED8", "#9D174D", "#6D28D9", "#B91C1C", "#4D7C0F", "#0E7490"]

export const colorFor = (id) => {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % PALETTE.length
  return PALETTE[hash]
}
