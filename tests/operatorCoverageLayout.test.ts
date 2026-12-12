import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_OPERATOR_COVERAGE_DENSITY,
  getOperatorCoverageLayout,
  isOperatorCoverageDensity,
  MAX_OPERATOR_COVERAGE_COLUMNS,
  MAX_OPERATOR_COVERAGE_DENSITY,
  MAX_OPERATOR_COVERAGE_ROWS,
  MIN_OPERATOR_COVERAGE_DENSITY,
} from '../src/lib/operatorCoverageLayout.ts'

test('standard density keeps the existing width breakpoints and eight rows per page', () => {
  for (const [width, columns] of [
    [320, 3], [369.9, 3], [370, 4], [509.9, 4], [510, 5], [649.9, 5],
    [650, 6], [879.9, 6], [880, 8], [960, 8], [1500, 8],
  ]) {
    const actual = getOperatorCoverageLayout({
      density: DEFAULT_OPERATOR_COVERAGE_DENSITY, width, coarsePointer: false,
    })
    assert.deepEqual(actual, { columns, rows: 8, rowHeight: 37, gap: 4 })
  }
})

test('higher density shows ninety or one hundred operators at the same desktop width', () => {
  const desktop = { width: 960, coarsePointer: false }
  assert.deepEqual(getOperatorCoverageLayout({ ...desktop, density: 8 }), {
    columns: 10, rows: 9, rowHeight: 32, gap: 3,
  })
  assert.deepEqual(getOperatorCoverageLayout({ ...desktop, density: MAX_OPERATOR_COVERAGE_DENSITY }), {
    columns: 10, rows: 10, rowHeight: 29, gap: 3,
  })
})

test('narrow panes retain the density row count and touch rows stay tappable', () => {
  const narrow = { density: MAX_OPERATOR_COVERAGE_DENSITY, width: 320, coarsePointer: true }
  assert.deepEqual(getOperatorCoverageLayout(narrow), { columns: 3, rows: 10, rowHeight: 44, gap: 3 })
  assert.deepEqual(getOperatorCoverageLayout({ ...narrow, density: 6, width: 370, coarsePointer: false }), {
    columns: 4, rows: 8, rowHeight: 35, gap: 4,
  })
})

test('the number of rows and columns never decreases as density increases', () => {
  for (const width of [0, 288, 320, 370, 510, 650, 879, 880, 960, 1200]) {
    for (const coarsePointer of [false, true]) {
      const viewport = { width, coarsePointer }
      let previous = { columns: 3, rows: 1 }
      for (let density = MIN_OPERATOR_COVERAGE_DENSITY; density <= MAX_OPERATOR_COVERAGE_DENSITY; density++) {
        const current = getOperatorCoverageLayout({ density, ...viewport })
        const context = JSON.stringify({ density, ...viewport })
        assert.ok(current.columns >= previous.columns && current.columns <= MAX_OPERATOR_COVERAGE_COLUMNS, context)
        assert.ok(current.rows >= previous.rows && current.rows <= MAX_OPERATOR_COVERAGE_ROWS, context)
        previous = current
      }
    }
  }
})

test('only whole density levels within the supported range are accepted', () => {
  for (const value of [1, 5, 10]) assert.ok(isOperatorCoverageDensity(value))
  for (const value of [0, -1, 1.5, 11, NaN, Infinity, '5', null, undefined, {}]) {
    assert.equal(isOperatorCoverageDensity(value), false)
  }
  assert.deepEqual(getOperatorCoverageLayout({ density: NaN, width: 960, coarsePointer: false }),
    { columns: 8, rows: 8, rowHeight: 37, gap: 4 })
})
