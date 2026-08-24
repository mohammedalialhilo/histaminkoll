import { AppFooter } from './components/AppFooter'
import { AppHeader } from './components/AppHeader'
import { AnalyzerTool } from './components/analyzer/AnalyzerTool'
import { InformationSection } from './components/InformationSection'

function App() {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#huvudinnehall">
        Hoppa till huvudinnehållet
      </a>

      <AppHeader />

      <main id="huvudinnehall" tabIndex={-1}>
        <section className="app-intro" aria-labelledby="intro-heading">
          <div className="container app-intro__inner">
            <p className="eyebrow">Ingredienskontroll</p>
            <h2 id="intro-heading">Från ingredienslista till tydlig översikt</h2>
            <p>
              Skriv, klistra in eller läs text från ett foto och jämför ingredienserna
              med den lokala källistan. Du bestämmer när analysen ska starta.
            </p>
          </div>
        </section>

        <div className="container page-content">
          <AnalyzerTool />
          <InformationSection />
        </div>
      </main>

      <AppFooter />
    </div>
  )
}

export default App
