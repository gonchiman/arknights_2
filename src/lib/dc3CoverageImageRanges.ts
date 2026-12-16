// Keep each metric's versions together and avoid a nearly empty final image.
const MAX_ROWS = 6

export function dc3CoverageRanges(rows: readonly { label: string }[], groupSize = rows.length) {
  if (rows.length <= MAX_ROWS) return []
  if (!Number.isSafeInteger(groupSize) || groupSize <= 0 || rows.length % groupSize !== 0) {
    throw new Error('実装範囲のグラフを項目別に分割できません。')
  }
  const ranges = []
  const pages = Math.ceil(groupSize / MAX_ROWS)
  for (let base = 0; base < rows.length; base += groupSize) {
    for (let page = 0; page < pages; page++) {
      const start = base + Math.ceil(groupSize * page / pages)
      const end = base + Math.ceil(groupSize * (page + 1) / pages)
      const label = end === start + 1 ? rows[start].label : `${rows[start].label} ～ ${rows[end - 1].label}`
      ranges.push({ id: String(ranges.length), start, end, label })
    }
  }
  return ranges
}
