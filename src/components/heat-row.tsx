// One heatmap row as SVG: one path per colour, each hour a 1-unit-wide rectangle, day lines on top.
const COLORS = {
  g: 'var(--heat-good)',
  m: 'var(--heat-mid)',
  w: 'var(--heat-weak)',
  o: 'var(--heat-offline)',
  '-': 'var(--heat-none)',
} as const

type Code = keyof typeof COLORS

export const HeatRow = ({
  cells,
  dayStarts,
  label,
}: {
  cells: string
  /** Cells at which a day starts */
  dayStarts: readonly number[]
  label: string
}) => {
  const paths: Record<Code, string> = { g: '', m: '', w: '', o: '', '-': '' }
  for (let i = 0; i < cells.length; i++) {
    const code = (cells[i] ?? '-') as Code
    paths[code] += `M${i} 0h1v1h-1Z`
  }
  const dayLines = dayStarts.map((i) => (i > 0 ? `M${i} 0v1` : '')).join('')
  return (
    <svg
      viewBox={`0 0 ${cells.length} 1`}
      preserveAspectRatio="none"
      className="block h-6 w-full"
      // As CSS: Redact 0.3.1 does not hyphenate this SVG attribute
      style={{ shapeRendering: 'crispEdges' }}
      role="img"
      aria-label={label}
    >
      {(Object.keys(paths) as Code[]).map((code) =>
        paths[code] ? <path key={code} d={paths[code]} fill={COLORS[code]} /> : null,
      )}
      <path
        d={dayLines}
        stroke="var(--surface)"
        strokeWidth={2}
        // As CSS: Redact 0.3.1 does not hyphenate this SVG attribute
        style={{ vectorEffect: 'non-scaling-stroke' }}
      />
    </svg>
  )
}
