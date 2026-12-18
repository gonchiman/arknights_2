/** Mix a #RRGGBB color toward white (positive) or black (negative) in sRGB, from -1 to 1. */
export function mixColorShade(base: string, amount: number): string {
  const target = amount >= 0 ? 255 : 0
  return `#${[1, 3, 5].map((offset) => {
    const channel = Number.parseInt(base.slice(offset, offset + 2), 16)
    return Math.round(channel + (target - channel) * Math.abs(amount)).toString(16).padStart(2, '0')
  }).join('')}`
}
