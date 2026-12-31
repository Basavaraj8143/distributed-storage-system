import { useEffect, useState } from "react";
import SideNav from "./SideNav";
import TopBar from "./TopBar";

export default function AppShell({ children, onSignOut }) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    const closeOnDesktop = (event) => {
      if (event.matches) setMenuOpen(false);
    };

    const desktopQuery = window.matchMedia("(min-width: 961px)");
    window.addEventListener("keydown", closeOnEscape);
    desktopQuery.addEventListener("change", closeOnDesktop);

    const firstLink = document.querySelector("#main-navigation a");
    firstLink?.focus();

    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      desktopQuery.removeEventListener("change", closeOnDesktop);
      document.querySelector(".menu-button")?.focus();
    };
  }, [menuOpen]);

  return (
    <div className="app-shell">
      <SideNav mobileOpen={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <div className="app-main">
        <TopBar
          menuOpen={menuOpen}
          onToggleMenu={() => setMenuOpen((v) => !v)}
          onSignOut={onSignOut}
        />
        <main className="content-area">{children}</main>
      </div>
      {menuOpen ? (
        <button
          aria-label="Close navigation menu"
          className="mobile-overlay"
          onClick={() => setMenuOpen(false)}
          type="button"
        />
      ) : null}
    </div>
  );
}
