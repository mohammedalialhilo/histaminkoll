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
        <div className="container page-content">
          <section className="app-intro" aria-labelledby="intro-heading">
            <p className="section-label">Ingrediensanalys</p>
            <h2 id="intro-heading">Kontrollera en ingredienslista</h2>
            <p>
              Klistra in ingredienser eller skanna en förpackning för att jämföra dem
              med HistaminKolls SIGHI-baserade kompatibilitetsdata.
            </p>
          </section>
          <AnalyzerTool />
          <InformationSection />
        </div>
      </main>

      <AppFooter />
    </div>
  )
}

export default App
