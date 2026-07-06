/**
 * bookmark.js — page script for bookmark.html (a single bookmark's
 * details plus its nested notes).
 */

lvApplyStoredTheme();
lvRequireAuth();
lvRenderNavbar("bookmarks");

const lvBookmarkId = new URLSearchParams(location.search).get("id");
let lvCurrentBookmark = null;

if (!lvBookmarkId) {
  // No id in the URL — nothing to show, go back to the list.
  location.href = "bookmarks.html";
}

async function lvLoadBookmarkDetail() {
  try {
    lvCurrentBookmark = await lvGetBookmark(lvBookmarkId);
    lvRenderBookmarkDetail();
    await lvLoadNotesForBookmark();
  } catch (error) {
    lvShowError("alert-container", error);
  }
}

function lvRenderBookmarkDetail() {
  const b = lvCurrentBookmark;
  document.getElementById("lv-bookmark-detail-loading").classList.add("d-none");
  document.getElementById("lv-bookmark-detail").classList.remove("d-none");

  document.getElementById("lv-detail-title").textContent = b.title;
  const urlEl = document.getElementById("lv-detail-url");
  urlEl.textContent = b.url;
  urlEl.href = b.url;

  document.getElementById("lv-detail-category").textContent = b.categoryName || "Uncategorized";
  document.getElementById("lv-detail-date").textContent = `Added ${lvFormatDate(b.createdAt)}`;

  const favoriteBadge = document.getElementById("lv-detail-favorite");
  favoriteBadge.textContent = b.isFavorite ? "★ Favorite" : "☆ Not a favorite";

  const archivedBadge = document.getElementById("lv-detail-archived");
  archivedBadge.textContent = b.isArchived ? "Archived" : "Active";

  const favoriteToggle = document.getElementById("lv-detail-favorite-toggle");
  favoriteToggle.textContent = b.isFavorite ? "★" : "☆";
  favoriteToggle.classList.toggle("lv-off", !b.isFavorite);
  favoriteToggle.onclick = lvToggleFavoriteOnDetail;
}

async function lvToggleFavoriteOnDetail() {
  try {
    await lvUpdateBookmark(lvCurrentBookmark.id, {
      title: lvCurrentBookmark.title,
      url: lvCurrentBookmark.url,
      categoryId: lvCurrentBookmark.categoryId,
      isFavorite: !lvCurrentBookmark.isFavorite,
      isArchived: lvCurrentBookmark.isArchived,
    });
    await lvLoadBookmarkDetail();
  } catch (error) {
    lvShowError("alert-container", error);
  }
}

async function lvLoadNotesForBookmark() {
  const listEl = document.getElementById("lv-notes-list");
  listEl.innerHTML = `
    <div class="lv-card p-3 mb-2"><div class="lv-skeleton-bar" style="width: 70%;"></div></div>
    <div class="lv-card p-3"><div class="lv-skeleton-bar" style="width: 50%;"></div></div>
  `;

  try {
    const notes = (await lvGetBookmarkNotes(lvBookmarkId)) || [];
    lvRenderNotesList(notes);
  } catch (error) {
    listEl.innerHTML = "";
    lvShowError("alert-container", error);
  }
}

function lvRenderNotesList(notes) {
  const listEl = document.getElementById("lv-notes-list");

  if (!notes.length) {
    listEl.innerHTML = `
      <div class="lv-empty-state">
        <span class="lv-empty-icon">📝</span>
        No notes on this bookmark yet — add one above.
      </div>`;
    return;
  }

  listEl.innerHTML = notes
    .map(
      (note) => `
      <div class="lv-card p-3 mb-2 d-flex justify-content-between align-items-start gap-3">
        <div>
          <p class="mb-1">${lvEscapeHtml(note.content)}</p>
          <span class="small text-muted">${lvFormatDate(note.createdAt)}</span>
        </div>
        <button class="btn btn-sm btn-outline-danger lv-delete-note" data-id="${note.id}">Delete</button>
      </div>`
    )
    .join("");

  listEl.querySelectorAll(".lv-delete-note").forEach((btn) =>
    btn.addEventListener("click", () => lvHandleDeleteNote(btn.dataset.id))
  );
}

document.getElementById("lv-add-note-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const textarea = document.getElementById("new-note-content");
  const content = textarea.value.trim();
  if (!content) return;

  const addBtn = document.getElementById("lv-add-note-btn");
  addBtn.disabled = true;
  try {
    await lvCreateBookmarkNote(lvBookmarkId, { content });
    textarea.value = "";
    await lvLoadNotesForBookmark();
  } catch (error) {
    lvShowError("alert-container", error);
  } finally {
    addBtn.disabled = false;
  }
});

async function lvHandleDeleteNote(noteId) {
  if (!lvConfirmDelete("this note")) return;
  try {
    await lvDeleteBookmarkNote(lvBookmarkId, noteId);
    await lvLoadNotesForBookmark();
  } catch (error) {
    lvShowError("alert-container", error);
  }
}

lvLoadBookmarkDetail();
