/**
 * navbar.js — renders the shared navbar into <div id="lv-navbar-root">,
 * highlights the current page, shows the logged-in user's email (read
 * from the JWT, never fetched from the API), and wires the logout
 * button and dark-mode toggle.
 *
 * Usage: call lvRenderNavbar("bookmarks") near the top of each page's
 * inline script, passing the current page's key.
 */

const LV_NAV_ITEMS = [
  { key: "categories", label: "Categories", href: "categories.html" },
  { key: "bookmarks", label: "Bookmarks", href: "bookmarks.html" },
  { key: "notes", label: "Notes", href: "notes.html" },
];

function lvRenderNavbar(activeKey) {
  const root = document.getElementById("lv-navbar-root");
  if (!root) return;

  const email = lvGetCurrentUserEmail() || "Signed in";
  const currentTheme = localStorage.getItem(LV_THEME_KEY) || "light";

  const links = LV_NAV_ITEMS.map(
    (item) => `
      <li class="nav-item">
        <a class="nav-link lv-nav-link ${item.key === activeKey ? "active" : ""}" href="${item.href}">
          ${item.label}
        </a>
      </li>`
  ).join("");

  root.innerHTML = `
    <nav class="navbar navbar-expand-md navbar-dark lv-navbar mb-4">
      <div class="container">
        <a class="navbar-brand lv-brand" href="bookmarks.html">
          <span class="lv-brand-mark">🔗</span> LinkVault
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#lvNavCollapse">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="lvNavCollapse">
          <ul class="navbar-nav me-auto">${links}</ul>
          <div class="d-flex align-items-center gap-3">
            <button id="lv-theme-toggle" class="btn btn-sm btn-outline-light" title="Toggle dark mode">
              <span id="lv-theme-icon">${currentTheme === "dark" ? "☀️" : "🌙"}</span>
            </button>
            <span class="text-light small d-none d-sm-inline">${lvEscapeHtml(email)}</span>
            <button id="lv-logout-btn" class="btn btn-sm btn-outline-light">Logout</button>
          </div>
        </div>
      </div>
    </nav>
  `;

  document.getElementById("lv-logout-btn").addEventListener("click", lvLogout);
  document.getElementById("lv-theme-toggle").addEventListener("click", lvToggleTheme);
}
