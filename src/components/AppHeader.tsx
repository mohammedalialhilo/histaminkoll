export function AppHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <div className="brand">
          <span className="brand__mark" aria-hidden="true">
            H<span>✓</span>
          </span>
          <div className="brand__copy">
            <h1 className="brand__name">HistaminKoll</h1>
            <p className="brand__subtitle">
              Kontrollera ingredienser mot en SIGHI-baserad lista för
              histaminkompatibilitet.
            </p>
          </div>
        </div>

        <nav aria-label="Huvudnavigering">
          <a className="nav-link" href="#om-indexet">
            Om indexet
          </a>
        </nav>
      </div>
    </header>
  )
}
