const symbols = [
  ['H!', 'Färskhetskänslig'],
  ['H', 'Hög histaminhalt'],
  ['A', 'Andra biogena aminer'],
  ['L', 'Histaminfrisättare'],
  ['B', 'DAO-/enzymblockerare'],
] as const

export function SymbolLegend() {
  return (
    <details className="symbol-legend">
      <summary>Vad betyder symbolerna?</summary>
      <dl className="symbol-legend__list">
        {symbols.map(([symbol, description]) => (
          <div key={symbol}>
            <dt>{symbol}</dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
