import { compatibilityLevels } from '../data/compatibilityLevels'
import { StatusBadge } from './StatusBadge'

export function InformationSection() {
  return (
    <section className="information-section" id="om-indexet" aria-labelledby="information-heading">
      <div className="section-heading">
        <p className="eyebrow">Om bedömningen</p>
        <h2 id="information-heading">Så fungerar indexet</h2>
        <p>
          Histaminkompatibilitetsindexet är inte en mätning av faktisk histaminhalt.
          Det beskriver tolerans och kompatibilitet enligt källistan.
        </p>
      </div>

      <div className="information-grid">
        <div className="information-card">
          <h3>Faktorer som kan påverka</h3>
          <ul className="check-list">
            <li>Individuell tolerans varierar.</li>
            <li>Dos eller mängd kan påverka toleransen.</li>
            <li>Färskhet och förvaring kan påverka toleransen.</li>
            <li>Bearbetning kan påverka toleransen.</li>
            <li>Fermentering kan påverka toleransen.</li>
            <li>Okända ingredienser gör analysen ofullständig.</li>
          </ul>
        </div>

        <div className="source-card">
          <p>
            <strong>Datakälla:</strong> SIGHI – Lista över livsmedelskompatibilitet
          </p>
          <p>
            <strong>Dataversion:</strong> 2024-08-29
          </p>
        </div>
      </div>

      <div className="status-grid" role="list" aria-label="Indexnivåer">
        {compatibilityLevels.map((level) => (
          <StatusBadge key={level.index} level={level} />
        ))}
      </div>

      <aside className="medical-disclaimer" aria-label="Ansvarsfriskrivning">
        <span aria-hidden="true">i</span>
        <p>
          HistaminKoll ger generell information och ersätter inte medicinsk bedömning
          eller individuell rådgivning. Toleransen kan skilja sig mellan personer.
        </p>
      </aside>
    </section>
  )
}
