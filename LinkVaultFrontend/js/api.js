/**
 * api.js — everything that talks to the LinkVault API lives here.
 *
 * IMPORTANT FOR WHOEVER PICKS THIS UP:
 * I was not able to load the live Swagger document while building this
 * (network access was restricted in the environment this was written in).
 * Everything below — endpoint paths, field names, and response shapes —
 * is my best-effort reconstruction from the assignment brief and standard
 * ASP.NET Core Web API / Identity conventions. Before you rely on this,
 * open http://linkvaultapi.runasp.net/swagger/index.html yourself and
 * check every endpoint below against it. Almost everything you'd need to
 * change lives in the LV_CONFIG object right here at the top — paths,
 * and the field names sent in request bodies.
 */

const LV_CONFIG = {
  baseUrl: "http://linkvaultapi.runasp.net/api",

  // Endpoint paths. Adjust here if Swagger shows something different —
  // nothing else in the codebase hardcodes a path string.
  paths: {
    register: "/Auth/register",
    login: "/Auth/login",

    categories: "/Categories",
    categoryById: (id) => `/Categories/${id}`,

    bookmarks: "/Bookmarks",
    bookmarkById: (id) => `/Bookmarks/${id}`,

    // The brief says bookmark notes are nested and use a different
    // endpoint than standalone notes. Guessed as a sub-resource route —
    // verify in Swagger (it might instead be something like
    // "/Notes/bookmark/{id}" or take a query string).
    bookmarkNotes: (bookmarkId) => `/Bookmarks/${bookmarkId}/Notes`,
    bookmarkNoteById: (bookmarkId, noteId) => `/Bookmarks/${bookmarkId}/Notes/${noteId}`,

    notes: "/Notes",
    noteById: (id) => `/Notes/${id}`,
  },
};

/**
 * Low-level fetch wrapper. Attaches the JWT (if present), parses JSON
 * responses, handles the API's various error shapes, and — per the
 * assignment's global auth rule — clears the token and bounces to the
 * login page on any 401 from any request.
 *
 * @param {string} path - one of LV_CONFIG.paths (already interpolated)
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {object} [options.body] - will be JSON.stringify'd
 * @returns {Promise<any>} parsed JSON body, or null for 204 No Content
 */
async function lvApiFetch(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = lvGetToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(LV_CONFIG.baseUrl + path, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (networkError) {
    throw new LvApiError("Couldn't reach the server. Check your connection and try again.", 0);
  }

  // Global rule: any 401 anywhere clears the session and sends the user
  // back to login, regardless of which page/request triggered it.
  if (response.status === 401) {
    lvClearToken();
    if (!location.pathname.endsWith("login.html")) {
      location.href = "login.html";
    }
    throw new LvApiError("Your session expired. Please log in again.", 401);
  }

  // DELETE (and some POST/PUT) endpoints return 204 No Content — there is
  // no body to parse.
  if (response.status === 204) {
    return null;
  }

  const rawText = await response.text();
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText; // not JSON — fall back to raw text (rare, but harmless)
    }
  }

  if (!response.ok) {
    throw new LvApiError(lvExtractErrorMessage(data, response), response.status, data);
  }

  return data;
}

/** Custom error type so callers can branch on status code if they need to. */
class LvApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "LvApiError";
    this.status = status;
    this.data = data;
  }
}

/**
 * ASP.NET Core APIs return errors in a few different common shapes.
 * This tries each one, in order, and falls back to a generic message.
 */
function lvExtractErrorMessage(data, response) {
  if (!data) return `Request failed (${response.status}).`;
  if (typeof data === "string") return data;

  // ASP.NET Core's default ValidationProblemDetails: { errors: { Field: ["msg"] } }
  if (data.errors && typeof data.errors === "object") {
    const messages = Object.values(data.errors).flat();
    if (messages.length) return messages.join(" ");
  }

  // Common custom shapes: { message: "..." }, { detail: "..." }, { title: "..." }
  if (data.message) return data.message;
  if (data.detail) return data.detail;
  if (data.title) return data.title;

  return `Request failed (${response.status}).`;
}

// ---------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------

function lvRegister({ fullName, email, password }) {
  return lvApiFetch(LV_CONFIG.paths.register, {
    method: "POST",
    body: { fullName, email, password },
  });
}

function lvLogin({ email, password }) {
  return lvApiFetch(LV_CONFIG.paths.login, {
    method: "POST",
    body: { email, password },
  });
}

// ---------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------

function lvGetCategories() {
  return lvApiFetch(LV_CONFIG.paths.categories);
}

function lvCreateCategory({ name, description }) {
  return lvApiFetch(LV_CONFIG.paths.categories, {
    method: "POST",
    body: { name, description: description || null },
  });
}

function lvUpdateCategory(id, { name, description }) {
  // Per the brief: PUT requires the full body, not just changed fields.
  return lvApiFetch(LV_CONFIG.paths.categoryById(id), {
    method: "PUT",
    body: { id, name, description: description || null },
  });
}

function lvDeleteCategory(id) {
  return lvApiFetch(LV_CONFIG.paths.categoryById(id), { method: "DELETE" });
}

// ---------------------------------------------------------------------
// Bookmarks
// ---------------------------------------------------------------------

function lvGetBookmarks(filters = {}) {
  const params = new URLSearchParams();
  if (filters.categoryId) params.set("categoryId", filters.categoryId);
  if (filters.search) params.set("search", filters.search);
  if (filters.isFavorite) params.set("isFavorite", "true");
  if (filters.isArchived) params.set("isArchived", "true");
  const query = params.toString();
  return lvApiFetch(LV_CONFIG.paths.bookmarks + (query ? `?${query}` : ""));
}

function lvGetBookmark(id) {
  return lvApiFetch(LV_CONFIG.paths.bookmarkById(id));
}

function lvCreateBookmark({ url, title, categoryId }) {
  return lvApiFetch(LV_CONFIG.paths.bookmarks, {
    method: "POST",
    body: { url, title, categoryId },
  });
}

/**
 * Full-body PUT. Used both by the edit form AND by the favorite/archive
 * toggle buttons — since PUT needs every field, toggling a flag means
 * sending the bookmark's current data back with just that one flag
 * flipped (see lvToggleBookmarkFlag in bookmarks.js / bookmark.js).
 */
function lvUpdateBookmark(id, { url, title, categoryId, isFavorite, isArchived }) {
  return lvApiFetch(LV_CONFIG.paths.bookmarkById(id), {
    method: "PUT",
    body: { id, url, title, categoryId, isFavorite: !!isFavorite, isArchived: !!isArchived },
  });
}

function lvDeleteBookmark(id) {
  return lvApiFetch(LV_CONFIG.paths.bookmarkById(id), { method: "DELETE" });
}

// ---------------------------------------------------------------------
// Notes nested under a bookmark
// ---------------------------------------------------------------------

function lvGetBookmarkNotes(bookmarkId) {
  return lvApiFetch(LV_CONFIG.paths.bookmarkNotes(bookmarkId));
}

function lvCreateBookmarkNote(bookmarkId, { content }) {
  return lvApiFetch(LV_CONFIG.paths.bookmarkNotes(bookmarkId), {
    method: "POST",
    body: { bookmarkId, content },
  });
}

function lvDeleteBookmarkNote(bookmarkId, noteId) {
  return lvApiFetch(LV_CONFIG.paths.bookmarkNoteById(bookmarkId, noteId), { method: "DELETE" });
}

// ---------------------------------------------------------------------
// Standalone notes
// ---------------------------------------------------------------------

function lvGetNotes(filters = {}) {
  const params = new URLSearchParams();
  if (filters.categoryId) params.set("categoryId", filters.categoryId);
  const query = params.toString();
  return lvApiFetch(LV_CONFIG.paths.notes + (query ? `?${query}` : ""));
}

function lvCreateNote({ title, content, categoryId }) {
  return lvApiFetch(LV_CONFIG.paths.notes, {
    method: "POST",
    body: { title, content, categoryId },
  });
}

function lvUpdateNote(id, { title, content, categoryId, isPinned }) {
  return lvApiFetch(LV_CONFIG.paths.noteById(id), {
    method: "PUT",
    body: { id, title, content, categoryId, isPinned: !!isPinned },
  });
}

function lvDeleteNote(id) {
  return lvApiFetch(LV_CONFIG.paths.noteById(id), { method: "DELETE" });
}
