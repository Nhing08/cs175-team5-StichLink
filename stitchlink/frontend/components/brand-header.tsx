export function BrandHeader() {
  return (
    <header className="site-header">
      <a className="brand" href="/" aria-label="StitchLink home">
        <img src="/stitchlink.png" alt="StitchLink Alterations" />
        <span>StitchLink</span>
      </a>
      <div className="header-actions">
        <button className="profile-button" aria-label="Open profile">
          <span className="profile-icon" />
          <span>Shop</span>
        </button>
        <button className="menu-button" aria-label="Open menu">
          <span /><span /><span />
        </button>
      </div>
    </header>
  )
}
