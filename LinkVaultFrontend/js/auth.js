/**
 * auth.js — token storage, JWT decoding, and the page-guard functions
 * every page (except login) calls at the top of its script.
 */

const LV_TOKEN_KEY = "lv_token";

function lvGetToken() {
  return localStorage.getItem(LV_TOKEN_KEY);
}

function lvSetToken(token) {
  localStorage.setItem(LV_TOKEN_KEY, token);
}

function lvClearToken() {
  localStorage.removeItem(LV_TOKEN_KEY);
}

function lvIsLoggedIn() {
  const token = lvGetToken();
  if (!token) return false;
  const payload = lvDecodeJwt(token);
  if (!payload) return false;
  // exp is in seconds since epoch; if it's expired, treat as logged out.
  if (payload.exp && Date.now() >= payload.exp * 1000) {
    lvClearToken();
    return false;
  }
  return true;
}

/**
 * Decodes a JWT's payload (no signature verification — this runs
 * entirely client-side just to read claims like email, purely for
 * display; the server is what actually enforces auth).
 */
function lvDecodeJwt(token) {
  try {
    const payloadBase64 = token.split(".")[1];
    const normalized = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "===".slice((normalized.length + 3) % 4);
    const json = decodeURIComponent(
      atob(padded)
        .split("")
        .map((c) => "%" + c.charCodeAt(0).toString(16).padStart(2, "0"))
        .join("")
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * ASP.NET Core Identity/JWT issues claims under long XML-namespace-style
 * URIs instead of short names (e.g. "email" comes back as
 * "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress").
 * This tries every key we've seen an ASP.NET JWT use for email, in
 * order, so the navbar shows the right thing regardless of which
 * convention the API happens to use.
 */
const LV_EMAIL_CLAIM_KEYS = [
  "email",
  "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress",
  "emailaddress",
  "unique_name",
  "upn",
  "sub",
];

function lvGetCurrentUserEmail() {
  const token = lvGetToken();
  if (!token) return null;
  const payload = lvDecodeJwt(token);
  if (!payload) return null;
  for (const key of LV_EMAIL_CLAIM_KEYS) {
    if (payload[key]) return payload[key];
  }
  return null;
}

/**
 * Call at the top of every page except login.html. Sends anonymous
 * visitors to the login page.
 */
function lvRequireAuth() {
  if (!lvIsLoggedIn()) {
    location.href = "login.html";
  }
}

/**
 * Call at the top of login.html. If the user is already logged in,
 * there's no reason for them to see the login form.
 */
function lvRedirectIfAuthed() {
  if (lvIsLoggedIn()) {
    location.href = "bookmarks.html";
  }
}

function lvLogout() {
  lvClearToken();
  location.href = "login.html";
}
