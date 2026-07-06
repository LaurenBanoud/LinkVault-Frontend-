/**
 * ui.js — small shared UI helpers used by every page: alerts/toasts,
 * loading skeletons, empty states, and a couple of formatting utilities.
 */

/**
 * Shows a Bootstrap alert inside the given container and auto-dismisses
 * it after a few seconds (per the assignment's UI requirements).
 * @param {string} containerId
 * @param {string} message
 * @param {"success"|"danger"|"warning"|"info"} type
 */
function lvShowAlert(containerId, message, type = "danger") {
  const container = document.getElementById(containerId);
  if (!container) return;

  const alertEl = document.createElement("div");
  alertEl.className = `alert alert-${type} alert-dismissible fade show shadow-sm`;
  alertEl.role = "alert";
  alertEl.innerHTML = `
    ${lvEscapeHtml(message)}
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
  `;
  container.prepend(alertEl);

  window.setTimeout(() => {
    const instance = bootstrap.Alert.getOrCreateInstance(alertEl);
    instance.close();
  }, 5000);
}

/** Convenience wrapper for catch blocks: shows the message from an LvApiError (or any Error). */
function lvShowError(containerId, error) {
  lvShowAlert(containerId, error && error.message ? error.message : "Something went wrong.", "danger");
}

function lvEscapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Renders N skeleton rows into a <tbody> while data is loading. */
function lvRenderTableLoading(tbodyId, columnCount, rowCount = 4) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  let rows = "";
  for (let r = 0; r < rowCount; r++) {
    let cells = "";
    for (let c = 0; c < columnCount; c++) {
      cells += `<td><div class="lv-skeleton-bar" style="width:${60 + ((c * 13) % 30)}%"></div></td>`;
    }
    rows += `<tr class="lv-skeleton-row">${cells}</tr>`;
  }
  tbody.innerHTML = rows;
}

/** Renders a friendly empty-state row spanning the full table width. */
function lvRenderTableEmpty(tbodyId, columnCount, icon, message) {
  const tbody = document.getElementById(tbodyId);
  if (!tbody) return;
  tbody.innerHTML = `
    <tr>
      <td colspan="${columnCount}">
        <div class="lv-empty-state">
          <span class="lv-empty-icon">${icon}</span>
          ${lvEscapeHtml(message)}
        </div>
      </td>
    </tr>
  `;
}

function lvFormatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function lvTruncate(text, maxLength = 80) {
  if (!text) return "";
  return text.length > maxLength ? text.slice(0, maxLength).trimEnd() + "…" : text;
}

/** Wraps window.confirm with consistent phrasing for delete actions. */
function lvConfirmDelete(entityLabel) {
  return window.confirm(`Delete ${entityLabel}? This can't be undone.`);
}

// ---------------------------------------------------------------------
// Dark mode (bonus feature)
// ---------------------------------------------------------------------

const LV_THEME_KEY = "lv_theme";

function lvApplyStoredTheme() {
  const theme = localStorage.getItem(LV_THEME_KEY) || "light";
  document.body.classList.toggle("lv-dark", theme === "dark");
  return theme;
}

function lvToggleTheme() {
  const isDark = document.body.classList.toggle("lv-dark");
  localStorage.setItem(LV_THEME_KEY, isDark ? "dark" : "light");
  const icon = document.getElementById("lv-theme-icon");
  if (icon) icon.textContent = isDark ? "☀️" : "🌙";
}
