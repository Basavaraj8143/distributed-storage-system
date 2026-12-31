export default function TopBar({ menuOpen, onToggleMenu, onSignOut }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-controls="main-navigation"
          aria-expanded={menuOpen}
          className="menu-button"
          onClick={onToggleMenu}
          type="button"
        >
          <span />
          <span />
          <span />
        </button>
        <p className="topbar-title">Byte Harvest Storage Console</p>
      </div>
      {onSignOut ? (
        <button className="ghost-button small" type="button" onClick={onSignOut}>
          Sign out
        </button>
      ) : null}
    </header>
  );
}
