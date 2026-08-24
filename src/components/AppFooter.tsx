export function AppFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div>
          <p className="site-footer__brand">HistaminKoll</p>
          <p>Informationsverktyg baserat på SIGHI-data.</p>
        </div>
        <div className="site-footer__meta">
          <span>Dataversion: 2024-08-29</span>
          <a href="#datakalla">Om datakällan</a>
          <a href="#integritet">Integritet</a>
        </div>
      </div>
    </footer>
  )
}
