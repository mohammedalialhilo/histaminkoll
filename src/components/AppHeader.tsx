import logoUrl from '../assets/brand/histaminkoll-logo.png'

export function AppHeader() {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="brand" href="#analysverktyg" aria-label="HistaminKoll – till analysverktyget">
          <span className="brand__logo" aria-hidden="true">
            <img src={logoUrl} alt="" width="1254" height="1254" />
          </span>
          <h1 className="brand__name">HistaminKoll</h1>
        </a>

        <nav aria-label="Huvudnavigering">
          <a className="nav-link" href="#sa-fungerar-det">
            Så fungerar det
          </a>
        </nav>
      </div>
    </header>
  )
}
