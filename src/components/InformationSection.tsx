import { compatibilityLevels } from '../data/compatibilityLevels'
import { StatusBadge } from './StatusBadge'

export function InformationSection() {
  return (
    <section
      className="information-section"
      id="sa-fungerar-det"
      aria-labelledby="information-heading"
    >
      <div className="section-heading">
        <p className="section-label">Om tjänsten</p>
        <h2 id="information-heading">Så fungerar indexet</h2>
        <p>
          Histaminkompatibilitetsindexet är inte en mätning av faktisk histaminhalt.
          Det beskriver tolerans och kompatibilitet enligt källistan.
        </p>
      </div>

      <div className="status-grid" role="list" aria-label="Indexnivåer">
        {compatibilityLevels.map((level) => (
          <StatusBadge key={level.index} level={level} />
        ))}
      </div>

      <div className="information-disclosures">
        <details className="information-disclosure" open>
          <summary>Faktorer som kan påverka</summary>
          <ul>
            <li>Individuell tolerans varierar.</li>
            <li>Dos eller mängd kan påverka toleransen.</li>
            <li>Färskhet och förvaring kan påverka toleransen.</li>
            <li>Bearbetning och fermentering kan påverka toleransen.</li>
            <li>Okända ingredienser gör analysen ofullständig.</li>
          </ul>
        </details>

        <details className="information-disclosure" id="datakalla">
          <summary>Om datakällan</summary>
          <div className="information-disclosure__body">
            <p>
              <strong>Datakälla:</strong> SIGHI – Lista över livsmedelskompatibilitet
            </p>
            <p>
              <strong>Dataversion:</strong> 2024-08-29
            </p>
          </div>
        </details>

        <details className="information-disclosure" id="integritet">
          <summary>Integritet</summary>
          <div className="information-disclosure__body">
            <p>
              Ingredienstext och bilder behandlas lokalt i webbläsaren. De skickas
              inte till en analysserver och sparas inte permanent av HistaminKoll.
            </p>
          </div>
        </details>

        <details className="information-disclosure" open>
          <summary>Viktigt att veta</summary>
          <div className="information-disclosure__body">
            <p>
              HistaminKoll ger generell information och ersätter inte medicinsk
              bedömning eller individuell rådgivning. Toleransen kan skilja sig
              mellan personer.
            </p>
          </div>
        </details>
      </div>
    </section>
  )
}
