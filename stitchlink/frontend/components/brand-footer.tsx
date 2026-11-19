export function BrandFooter() {
  return (
    <footer className="site-footer">
      <span>Contact at:</span>
      <div className="social-links">
        <a href="mailto:hello@stitchlink.com" aria-label="Email StitchLink">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m4 7 8 6 8-6" />
          </svg>
        </a>
        <a href="https://discord.com" target="_blank" rel="noreferrer noopener" aria-label="Discord">
          <img src="https://thesvg.org/icons/discord/default.svg" alt="" />
        </a>
        <a href="https://www.instagram.com/" target="_blank" rel="noreferrer noopener" aria-label="Instagram">
          <svg aria-hidden="true" viewBox="0 0 24 24"><
            rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r=".75" fill="currentColor" stroke="none" />
          </svg>
        </a>
      </div>
      <div className="footer-brand" aria-label="StitchLink Alterations">
        <img src="../stitchlink.png" alt="" />
        <span aria-hidden="true">StitchLink</span>
      </div>
    </footer>
  )
}