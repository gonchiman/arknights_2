import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getSelectedVoteListChartRange, getVoteListChartRanges, initialVoteListChartRange,
  type GraphExportVoteList,
} from '../src/lib/graphExportVoteListRange.ts'

test('一覧のグラフ出力を5行ずつ分け、最後の画像にも残りの全行を含める', () => {
  const ranges = getVoteListChartRanges(17)
  assert.deepEqual(ranges.map(range => range.rowIndices.length), [5, 5, 5, 2])
  assert.deepEqual(ranges.flatMap(range => range.rowIndices), Array.from({ length: 17 }, (_, index) => index))
  assert.equal(ranges[3].label, '16–17行目 / 全17行')
})

test('分析画面のページ先頭をグラフの出力範囲に引き継ぐ', () => {
  const table: GraphExportVoteList = {
    view: 'skill-list', unit: 'votes', page: 1,
    rows: Array.from({ length: 17 }, (_, index) => ({
      id: String(index), operator: { operatorName: 'オペレーター' },
      skill: { skillIndex: index + 1, skillName: 'スキル' },
      votes: { physicalWins: 1, ties: 0, artsWins: 0, count: 1 },
    })),
  }
  const range = getVoteListChartRanges(table.rows.length).find(range => range.id === initialVoteListChartRange(table))
  assert.deepEqual(range?.rowIndices, [15, 16])
})

test('ページをまたいで選んだ行を元の一覧順で並べる', () => {
  assert.deepEqual(getSelectedVoteListChartRange(21, [16, 0, 8, 16]), {
    id: 'selected', label: '1、9、17行目 / 全21行', rowIndices: [0, 8, 16],
  })
  assert.equal(getSelectedVoteListChartRange(21, []), null)
  assert.equal(getSelectedVoteListChartRange(21, [0, 1, 2, 3, 4, 5]), null)
  assert.equal(getSelectedVoteListChartRange(21, [0, 21]), null)
})
