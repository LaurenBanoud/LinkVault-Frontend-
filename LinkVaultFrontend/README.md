# LinkVault Frontend

A vanilla HTML/CSS/JS frontend for the LinkVault API — no frameworks, no
build step, no npm. Open `login.html` directly in a browser and it works.

## ⚠️ Read this before anything else

I was not able to load the live Swagger document
(`http://linkvaultapi.runasp.net/swagger/index.html`) while building
this — the environment I built it in had restricted network access, and
the Swagger UI itself is a JavaScript app that doesn't expose its
underlying `swagger.json` through a simple page fetch.

So: **everything about how this app talks to the API — endpoint paths,
JWT claim names, request/response field names — is my best-effort
reconstruction from the assignment brief and standard ASP.NET Core Web
API conventions, not something I verified against the real API.**

The good news is that every one of those assumptions lives in exactly
one place: **`js/api.js`**. Before you consider this done:

1. Open the real Swagger page yourself.
2. Go through each function in `js/api.js` and check its path (in
   `LV_CONFIG.paths`) and the field names in its request body against
   what Swagger actually documents.
3. Fix anything that doesn't match — you shouldn't need to touch any
   other file, since every page script calls these functions rather than
   building fetch calls itself.

The table below lists every assumption I made, so you know exactly what
to check first.

| What | My assumption | Where |
|---|---|---|
| Base URL | `http://linkvaultapi.runasp.net/api` | `LV_CONFIG.baseUrl` |
| Register | `POST /Auth/register` with `{ fullName, email, password }`, returns `{ token }` | `lvRegister()` |
| Login | `POST /Auth/login` with `{ email, password }`, returns `{ token }` | `lvLogin()` |
| Categories CRUD | `/Categories`, `/Categories/{id}` | `lvGetCategories()` etc. |
| Bookmarks CRUD | `/Bookmarks`, `/Bookmarks/{id}`, filtered via `?categoryId=&search=&isFavorite=&isArchived=` query params | `lvGetBookmarks()` etc. |
| Bookmark's nested notes | `/Bookmarks/{bookmarkId}/Notes` and `/Bookmarks/{bookmarkId}/Notes/{noteId}` — **this is the one I'm least confident about**, since the brief only says it's "a different endpoint" without specifying the shape | `lvGetBookmarkNotes()` etc. |
| Standalone notes CRUD | `/Notes`, `/Notes/{id}`, filtered via `?categoryId=` | `lvGetNotes()` etc. |
| PUT bodies | Full object required (id + every field), matching the brief's explicit note about this | every `lvUpdate*()` function |
| DELETE response | 204 No Content, no body parsed | `lvApiFetch()` |
| Error shapes | Tries `data.errors` (ASP.NET `ValidationProblemDetails`), then `data.message`, `data.detail`, `data.title`, in that order | `lvExtractErrorMessage()` |
| JWT email claim | Tries `email`, the long `http://schemas.xmlsoap.org/.../emailaddress` URI, `emailaddress`, `unique_name`, `upn`, `sub`, in that order | `LV_EMAIL_CLAIM_KEYS` in `js/auth.js` |

If the real API's field names differ (e.g. `name`/`fullName` reversed,
`isFavorited` instead of `isFavorite`, category filter is `category` not
`categoryId`, etc.), you'll see it immediately — either a validation
error comes back from the API, or a table renders with blank/`undefined`
values. Open the browser console and Network tab; the mismatch is
usually obvious from the request/response bodies shown there.

## How to run it

There's genuinely nothing to install. Just open `login.html` (or
`index.html`, which redirects to the right page) in a browser —
double-click the file, or drag it into a browser tab.

Two things worth knowing:

- **CORS**: the API needs to allow requests from a `file://` origin (or
  wherever you're serving this from) for any of this to work. If every
  request fails with a network-ish error and the browser console shows
  a CORS error, that's a server-side configuration the API needs to
  allow — not something fixable from this frontend alone.
- If you'd rather serve this over `http://` instead of opening files
  directly (some browsers are stricter about `file://` requests), any
  static file server works, e.g. `npx serve .` or Python's
  `python -m http.server`, then visit `http://localhost:<port>/login.html`.
  This is optional — the assignment explicitly allows opening files
  directly.

## Project layout

```
login.html         Login / Register (tabs)
categories.html     Categories CRUD
bookmarks.html      Bookmarks list, filters, favorite/archive toggles
bookmark.html       Single bookmark + its nested notes
notes.html          Standalone notes CRUD
index.html          Convenience redirect to login/bookmarks

css/style.css       All custom styling (on top of Bootstrap 5 via CDN)

js/api.js           Every API call — endpoint paths + request/response shapes
js/auth.js          Token storage, JWT decoding, page guards (lvRequireAuth / lvRedirectIfAuthed)
js/ui.js            Shared alert/toast, loading skeletons, empty states, formatting helpers
js/navbar.js        Renders the shared navbar (active link, user email, logout, dark mode)
js/login.js         login.html page logic
js/categories.js     categories.html page logic
js/bookmarks.js     bookmarks.html page logic
js/bookmark.js      bookmark.html page logic
js/notes.js         notes.html page logic
```

No page uses ES modules (`import`/`export`) on purpose — some browsers
block module imports over `file://` due to CORS, which would break the
"just open the HTML file" requirement. Instead, every `js/*.js` file
declares plain global functions, loaded via ordinary `<script>` tags in
a fixed order (`auth.js` → `api.js` → `ui.js` → `navbar.js` → the
page's own script).

## How each requirement is covered

- **Auth guard**: `lvRequireAuth()` runs at the top of every page except
  `login.html`; `lvRedirectIfAuthed()` runs at the top of `login.html`.
  Both live in `js/auth.js`.
- **Global 401 handling**: `lvApiFetch()` in `js/api.js` checks for a 401
  on every single request, clears the token, and redirects to login —
  this is centralized so no individual page has to remember to do it.
- **Navbar with active link + email + logout**: `js/navbar.js`, called
  once per page as `lvRenderNavbar("<page-key>")`.
- **PUT needs the full body**: every toggle (favorite ★, archived
  checkbox, pinned 📌) reads the full cached object, flips one field,
  and sends the whole thing back via the same `lvUpdateBookmark` /
  `lvUpdateNote` functions the edit forms use — see
  `lvToggleBookmarkFlag()` in `js/bookmarks.js` and `lvTogglePin()` in
  `js/notes.js`.
- **DELETE returns 204**: `lvApiFetch()` special-cases status 204 and
  returns `null` without attempting to parse a body.
- **Bootstrap modals** for every create/edit form; **Bootstrap alerts**
  (auto-dismissing after 5s) for every success/error message, via
  `lvShowAlert()` / `lvShowError()` in `js/ui.js`.
- **Loading state**: `lvRenderTableLoading()` renders animated skeleton
  rows while a fetch is in flight.
- **Empty state**: `lvRenderTableEmpty()` renders a friendly icon +
  message when a list comes back empty.
- **`confirm()` before every delete**: `lvConfirmDelete()`.
- **Responsive**: Bootstrap's grid/nav classes throughout
  (`navbar-expand-md`, `table-responsive`, `row`/`col-*`); test by
  resizing the browser or using dev tools' device toolbar.

## Bonus features implemented

- **Dark mode toggle** — the 🌙/☀️ button in the navbar, persisted in
  `localStorage` (`js/ui.js`: `lvApplyStoredTheme()` / `lvToggleTheme()`).

## Bonus features NOT implemented (left for you, if you want them)

To keep this submission honest about its scope, these bonus items from
the brief aren't built: pagination, sort controls, drag-and-drop
reordering, toast notifications (Bootstrap alerts are used instead, per
the base UI requirement), keyboard shortcuts, JSON export, and category
row count badges. None of these require touching `js/api.js` — they're
all presentation-layer additions to the existing page scripts.
