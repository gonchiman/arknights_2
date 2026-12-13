import timingSnapshot from '../data/ink-pavilion/section-timing-v1.json' with { type: 'json' }
import type { GraphExportInkPavilionDocument } from '../lib/graphExportDraft'
import { inkPavilion } from '../lib/inkPavilion'
import type { InkPavilionAppearanceVersion } from '../lib/inkPavilionAppearance'
import {
  INK_PAVILION_ROUTE_CLASS_DISPLAY_LABELS, type InkPavilionRouteClassDisplayVersion,
} from '../lib/inkPavilionRouteClasses'
import { INK_PAVILION_ROUTE_VIEW_LABELS, type InkPavilionRouteView } from '../lib/inkPavilionRoutes'
import {
  getInkPavilionRouteData, INK_PAVILION_ROUTE_SECTION_VERSION, INK_PAVILION_ROUTE_SECTION_VIEWS,
} from '../lib/inkPavilionRouteSections'
import type { DamageCalculatorThreeAttributeChartImageSnapshot as ChartImageConfig } from './DamageCalculatorThreeAttributeChartImageDialog'
import { INK_PAVILION_ROUTE_STYLES, InkPavilionRouteBoard } from './InkPavilionRouteBoard'
import './InkPavilionRouteTimelineChartImage.css'

export const INK_PAVILION_ROUTE_TIMELINE_LABEL = '区間別の経路＋数直線'

const CONTENT_WIDTH = 928
const TIMELINE_INSET = 16
const TICK_INTERVAL_SECONDS = 30
const entrances = getInkPavilionRouteData().groups.map(group => group.entrance)
const sections = INK_PAVILION_ROUTE_SECTION_VIEWS.flatMap(([section, label]) => {
  if (section === 'all') return []
  const timing = timingSnapshot.sections.find(item => item.fragmentNumber === Number(section))
  if (!timing) return []
  const { groups } = getInkPavilionRouteData(section)
  const counts = entrances.map(entrance => ({
    entrance,
    count: groups.find(group => group.entrance === entrance)?.spawnCount ?? 0,
  }))
  return [{
    section, label, counts,
    firstSpawnSeconds: timing.firstSpawnSeconds,
    lastSpawnSeconds: timing.lastSpawnSeconds,
    total: counts.reduce((sum, entry) => sum + entry.count, 0),
  }]
})
const totalSpawns = sections.reduce((sum, section) => sum + section.total, 0)
const lastTick = Math.ceil(Math.max(0, ...sections.map(section => section.lastSpawnSeconds)) / TICK_INTERVAL_SECONDS)
const ticks = Array.from({ length: lastTick + 1 }, (_, index) => index * TICK_INTERVAL_SECONDS)

function InkPavilionRouteTimelineAxis({ width }: { width: number }) {
  const x = (second: number) => TIMELINE_INSET
    + second / Math.max(1, lastTick * TICK_INTERVAL_SECONDS) * (width - 2 * TIMELINE_INSET)
  return <section className="ink-pavilion-route-timeline-axis">
    <div className="ink-pavilion-route-timeline-axis-header">
      <strong>出現時間帯の目安</strong><span>戦闘開始からの経過時間（秒）</span>
    </div>
    <svg width={width} height="38" role="img" aria-label="通常出現の区間別の時間帯">
      {sections.map(({ section, label, firstSpawnSeconds, lastSpawnSeconds }) => {
        const start = x(firstSpawnSeconds)
        const end = x(lastSpawnSeconds)
        return <g key={section}>
          <rect x={start} y="0" width={end - start} height="16" fill="#385364" />
          <text x={(start + end) / 2} y="12" textAnchor="middle" className="ink-pavilion-route-timeline-range">
            {`${label}　約${firstSpawnSeconds}〜${lastSpawnSeconds}秒`}
          </text>
        </g>
      })}
      <line x1={x(0)} x2={x(lastTick * TICK_INTERVAL_SECONDS)} y1="16" y2="16" stroke="#526472" />
      {ticks.map(second => <g key={second}>
        <line x1={x(second)} x2={x(second)} y1="16" y2="21" stroke="#526472" />
        <text x={x(second)} y="34" textAnchor="middle" className="ink-pavilion-route-timeline-tick">{second}</text>
      </g>)}
    </svg>
  </section>
}

function InkPavilionRouteTimelinePlot({ width, height, appearanceVersion, routeView, routeClassVersion }: {
  width: number
  height: number
  appearanceVersion: InkPavilionAppearanceVersion
  routeView: InkPavilionRouteView
  routeClassVersion?: InkPavilionRouteClassDisplayVersion
}) {
  const plotWidth = Math.min(CONTENT_WIDTH, width)
  return <div className="ink-pavilion-route-timeline-plot" style={{ width, height }}>
    <div className="ink-pavilion-route-timeline-body" style={{ width: plotWidth }}>
      <InkPavilionRouteTimelineAxis width={plotWidth - 22} />
      <div className="ink-pavilion-route-timeline-panels">
        {sections.map(({ section, label, counts, total }) => <section className="ink-pavilion-route-timeline-panel" key={section}>
          <header><strong>{label}</strong><span><strong>{total}</strong>体</span></header>
          <div className="ink-pavilion-route-timeline-map">
            <InkPavilionRouteBoard appearanceVersion={appearanceVersion} selection="all" section={section} routeView={routeView}
              part="terrain" showTraffic routeClassVersion={routeClassVersion} />
          </div>
          <div className="ink-pavilion-route-timeline-counts" aria-label={`${label}の出現口別体数`}>
            {counts.map(({ entrance, count }) => <span key={entrance} data-empty={count === 0 || undefined}>
              <b style={{ color: INK_PAVILION_ROUTE_STYLES[entrance].color }}>{entrance}</b>{count}体
            </span>)}
          </div>
        </section>)}
      </div>
      <div className="ink-pavilion-route-timeline-legend">
        <InkPavilionRouteBoard appearanceVersion={appearanceVersion} selection="all" routeView={routeView}
          part="legend" showTraffic showLegendCounts={false} routeClassVersion={routeClassVersion} />
      </div>
    </div>
  </div>
}

export function createInkPavilionRouteTimelineChartImage(
  document: Extract<GraphExportInkPavilionDocument, { mode: 'routes' }>,
): ChartImageConfig {
  const { appearanceVersion, routeClassVersion } = document
  const routeView = document.routeView ?? 'connections'
  const routeViewLabel = INK_PAVILION_ROUTE_VIEW_LABELS[routeView]
  const waveLabel = `ウェーブ ${timingSnapshot.sections[0].waveNumber}`
  const sectionLabel = `全${sections.length}区間`
  const versions = [`区間別経路 v${INK_PAVILION_ROUTE_SECTION_VERSION}`, `出現時間帯 v${timingSnapshot.version}`, `地形表示 ${appearanceVersion}`]
  if (routeClassVersion !== undefined) versions.unshift(INK_PAVILION_ROUTE_CLASS_DISPLAY_LABELS[routeClassVersion])
  return {
    title: `${inkPavilion.map.name}　区間別の敵経路`,
    conditions: [waveLabel, '指標なし', sectionLabel, '全出現口', routeViewLabel, `通常出現 計${totalSpawns}体`],
    filenameParts: [INK_PAVILION_ROUTE_TIMELINE_LABEL, waveLabel, '指標なし', sectionLabel, '全出現口', routeViewLabel, ...versions],
    footerNote: versions.join('・'),
    naturalChartHeight: 420,
    outputWidth: 1920,
    defaultAspect: { preset: '16:9', width: '16', height: '9' },
    axisTitle: '',
    legend: null,
    className: 'ink-pavilion-route-timeline-image',
    chart: size => <InkPavilionRouteTimelinePlot {...size} appearanceVersion={appearanceVersion} routeView={routeView}
      routeClassVersion={routeClassVersion} />,
  }
}
