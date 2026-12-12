export const MIN_OPERATOR_COVERAGE_DENSITY = 1
export const MAX_OPERATOR_COVERAGE_DENSITY = 10
export const DEFAULT_OPERATOR_COVERAGE_DENSITY = 5
export const MAX_OPERATOR_COVERAGE_COLUMNS = 10
export const MAX_OPERATOR_COVERAGE_ROWS = 10

export const MAX_OPERATOR_COVERAGE_IMAGE_COLUMNS = 19
const MAX_OPERATOR_COVERAGE_IMAGE_ROWS = 22
export const MAX_OPERATOR_COVERAGE_IMAGE_TILES = MAX_OPERATOR_COVERAGE_IMAGE_COLUMNS * MAX_OPERATOR_COVERAGE_IMAGE_ROWS

const MIN_COLUMNS = 3
const MIN_TILE_WIDTH = 84
const MIN_TOUCH_ROW_HEIGHT = 44

const COLUMN_BREAKPOINTS = [
  { width: 1080, columns: MAX_OPERATOR_COVERAGE_COLUMNS },
  { width: 980, columns: 9 },
  { width: 880, columns: 8 },
  { width: 650, columns: 6 },
  { width: 510, columns: 5 },
  { width: 370, columns: 4 },
]

const DENSITY_SETTINGS = [
  { widthScale: 0.88, maxColumns: 6, rows: 7, rowHeight: 45, gap: 6 },
  { widthScale: 0.91, maxColumns: 7, rows: 7, rowHeight: 42, gap: 5 },
  { widthScale: 0.93, maxColumns: 7, rows: 7, rowHeight: 40, gap: 5 },
  { widthScale: 0.97, maxColumns: 7, rows: 8, rowHeight: 39, gap: 4 },
  { widthScale: 1, maxColumns: 8, rows: 8, rowHeight: 37, gap: 4 },
  { widthScale: 1.03, maxColumns: 9, rows: 8, rowHeight: 35, gap: 4 },
  { widthScale: 1.08, maxColumns: 9, rows: 9, rowHeight: 33, gap: 3 },
  { widthScale: 1.13, maxColumns: MAX_OPERATOR_COVERAGE_COLUMNS, rows: 9, rowHeight: 32, gap: 3 },
  { widthScale: 1.16, maxColumns: MAX_OPERATOR_COVERAGE_COLUMNS, rows: MAX_OPERATOR_COVERAGE_ROWS, rowHeight: 31, gap: 3 },
  { widthScale: 1.2, maxColumns: MAX_OPERATOR_COVERAGE_COLUMNS, rows: MAX_OPERATOR_COVERAGE_ROWS, rowHeight: 29, gap: 3 },
]

export function isOperatorCoverageDensity(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= MIN_OPERATOR_COVERAGE_DENSITY && value <= MAX_OPERATOR_COVERAGE_DENSITY
}

export function getOperatorCoverageLayout({ density, width, coarsePointer }: {
  density: number
  width: number
  coarsePointer: boolean
}) {
  const level = isOperatorCoverageDensity(density) ? density : DEFAULT_OPERATOR_COVERAGE_DENSITY
  const settings = DENSITY_SETTINGS[level - MIN_OPERATOR_COVERAGE_DENSITY]
  const { gap, rows } = settings
  const gridWidth = Number.isNaN(width) ? 0 : width
  const preferredColumns = COLUMN_BREAKPOINTS.find(breakpoint => gridWidth * settings.widthScale >= breakpoint.width)?.columns
    ?? MIN_COLUMNS
  const readableColumns = Math.floor((gridWidth + gap) / (MIN_TILE_WIDTH + gap))
  const columns = Math.max(MIN_COLUMNS, Math.min(preferredColumns, readableColumns, settings.maxColumns))

  const rowHeight = coarsePointer ? Math.max(settings.rowHeight, MIN_TOUCH_ROW_HEIGHT) : settings.rowHeight
  return { columns, rows, rowHeight, gap }
}
