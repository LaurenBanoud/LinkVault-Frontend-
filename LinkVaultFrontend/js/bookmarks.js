/**
 * bookmarks.js — page script for bookmarks.html.
 */

lvApplyStoredTheme();
lvRequireAuth();
lvRenderNavbar("bookmarks");

const lvBookmarkModalEl = document.getElementById("lvBookmarkModal");
const lvBookmarkModal = new bootstrap.Modal(lvBookmarkModalEl);

let lvCategoriesForFilter = [];
let lvBookmarksCache = [];

async function lvInitBookmarksPage() {
  await lvLoadCategoriesIntoDropdowns();
  await lvLoadBookmarks();
}

async function lvLoadCategoriesIntoDropdowns() {
  try {
    lvCategoriesForFilter = (await lvGetCategories()) || [];
  } catch (error) {
    lvShowError("alert-container", error);
    return;
  }

  const filterSelect = document.getElementById("filter-category");
  const formSelect = document.getElementById("bookmark-category");

  const options = lvCategoriesForFilter
    .map((c) => `<option value="${c.id}">${lvEscapeHtml(c.name)}</option>`)
    .join("");

  filterSelect.innerHTML = `<option value="">All categories</option>${options}`;
  formSelect.innerHTML = `<option value="" disabled selected>Choose a category…</option>${options}`;
}

function lvCategoryName(categoryId) {
  const category = lvCategoriesForFilter.find((c) => String(c.id) === String(categoryId));
  return category ? category.name : "—";
}

function lvGetCurrentFilters() {
  return {
    categoryId: document.getElementById("filter-category").value || null,
    search: document.getElementById("filter-search").value.trim() || null,
    isFavorite: document.getElementById("filter-favorite").checked,
    isArchived: document.getElementById("filter-archived").checked,
  };
}

async function lvLoadBookmarks() {
  lvRenderTableLoading("lv-bookmarks-tbody", 6);
  try {
    lvBookmarksCache = (await lvGetBookmarks(lvGetCurrentFilters())) || [];
    lvRenderBookmarksTable();
  } catch (error) {
    lvRenderTableEmpty("lv-bookmarks-tbody", 6, "⚠️", "Couldn't load bookmarks.");
    lvShowError("alert-container", error);
  }
}

function lvRenderBookmarksTable() {
  if (!lvBookmarksCache.length) {
    lvRenderTableEmpty(
      "lv-bookmarks-tbody",
      6,
      "🔖",
      "No bookmarks match these filters yet."
    );
    return;
  }

  const tbody = document.getElementById("lv-bookmarks-tbody");
  tbody.innerHTML = lvBookmarksCache
    .map((bookmark) => {
      const categoryLabel = bookmark.categoryName || lvCategoryName(bookmark.categoryId);
      return `
      <tr class="${bookmark.isArchived ? "text-muted" : ""}">
        <td>
          <button class="lv-star ${bookmark.isFavorite ? "" : "lv-off"}" data-id="${bookmark.id}" title="Toggle favorite">
            ${bookmark.isFavorite ? "★" : "☆"}
          </button>
        </td>
        <td>
          <a href="bookmark.html?id=${bookmark.id}" class="fw-semibold text-decoration-none d-block">${lvEscapeHtml(bookmark.title)}</a>
          <a href="${lvEscapeHtml(bookmark.url)}" target="_blank" rel="noopener" class="lv-truncate small text-muted">${lvEscapeHtml(bookmark.url)}</a>
        </td>
        <td><span class="badge text-bg-light border">${lvEscapeHtml(categoryLabel)}</span></td>
        <td class="text-center">
          <input type="checkbox" class="form-check-input lv-archive-toggle" data-id="${bookmark.id}" ${bookmark.isArchived ? "checked" : ""} title="Toggle archived" />
        </td>
        <td class="small text-muted">${lvFormatDate(bookmark.createdAt)}</td>
        <td class="text-end">
          <a href="bookmark.html?id=${bookmark.id}" class="btn btn-sm btn-outline-secondary">Open</a>
          <button class="btn btn-sm btn-outline-secondary lv-edit-bookmark" data-id="${bookmark.id}">Edit</button>
          <button class="btn btn-sm btn-outline-danger lv-delete-bookmark" data-id="${bookmark.id}" data-title="${lvEscapeHtml(bookmark.title)}">Delete</button>
        </td>
      </tr>`;
    })
    .join("");

  tbody.querySelectorAll(".lv-star").forEach((btn) =>
    btn.addEventListener("click", () => lvToggleBookmarkFlag(btn.dataset.id, "isFavorite"))
  );
  tbody.querySelectorAll(".lv-archive-toggle").forEach((checkbox) =>
    checkbox.addEventListener("change", () => lvToggleBookmarkFlag(checkbox.dataset.id, "isArchived"))
  );
  tbody.querySelectorAll(".lv-edit-bookmark").forEach((btn) =>
    btn.addEventListener("click", () => lvOpenEditBookmark(btn.dataset.id))
  );
  tbody.querySelectorAll(".lv-delete-bookmark").forEach((btn) =>
    btn.addEventListener("click", () => lvHandleDeleteBookmark(btn.dataset.id, btn.dataset.title))
  );
}

/**
 * Flips one boolean flag (isFavorite or isArchived) and PUTs the whole
 * bookmark back — required because the API's PUT expects the full body,
 * not a partial patch (see the note in api.js / the assignment brief).
 */
async function lvToggleBookmarkFlag(id, flagName) {
  const bookmark = lvBookmarksCache.find((b) => String(b.id) === String(id));
  if (!bookmark) return;

  const updated = {
    url: bookmark.url,
    title: bookmark.title,
    categoryId: bookmark.categoryId,
    isFavorite: bookmark.isFavorite,
    isArchived: bookmark.isArchived,
  };
  updated[flagName] = !bookmark[flagName];

  try {
    await lvUpdateBookmark(id, updated);
    await lvLoadBookmarks();
  } catch (error) {
    lvShowError("alert-container", error);
  }
}

document.getElementById("lv-new-bookmark-btn").addEventListener("click", () => {
  document.getElementById("lv-bookmark-modal-title").textContent = "New bookmark";
  document.getElementById("lv-bookmark-form").reset();
  document.getElementById("lv-bookmark-form").classList.remove("was-validated");
  document.getElementById("bookmark-id").value = "";
  document.getElementById("bookmark-is-favorite").value = "false";
  document.getElementById("bookmark-is-archived").value = "false";
});

function lvOpenEditBookmark(id) {
  const bookmark = lvBookmarksCache.find((b) => String(b.id) === String(id));
  if (!bookmark) return;
  document.getElementById("lv-bookmark-modal-title").textContent = "Edit bookmark";
  document.getElementById("bookmark-id").value = bookmark.id;
  document.getElementById("bookmark-title").value = bookmark.title;
  document.getElementById("bookmark-url").value = bookmark.url;
  document.getElementById("bookmark-category").value = bookmark.categoryId;
  document.getElementById("bookmark-is-favorite").value = String(bookmark.isFavorite);
  document.getElementById("bookmark-is-archived").value = String(bookmark.isArchived);
  document.getElementById("lv-bookmark-form").classList.remove("was-validated");
  lvBookmarkModal.show();
}

document.getElementById("lv-bookmark-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    return;
  }

  const id = document.getElementById("bookmark-id").value;
  const title = document.getElementById("bookmark-title").value.trim();
  const url = document.getElementById("bookmark-url").value.trim();
  const categoryId = document.getElementById("bookmark-category").value;
  const saveBtn = document.getElementById("lv-bookmark-save-btn");

  saveBtn.disabled = true;
  try {
    if (id) {
      await lvUpdateBookmark(id, {
        title,
        url,
        categoryId,
        isFavorite: document.getElementById("bookmark-is-favorite").value === "true",
        isArchived: document.getElementById("bookmark-is-archived").value === "true",
      });
      lvShowAlert("alert-container", "Bookmark updated.", "success");
    } else {
      await lvCreateBookmark({ title, url, categoryId });
      lvShowAlert("alert-container", "Bookmark created.", "success");
    }
    lvBookmarkModal.hide();
    await lvLoadBookmarks();
  } catch (error) {
    lvShowError("alert-container", error);
  } finally {
    saveBtn.disabled = false;
  }
});

async function lvHandleDeleteBookmark(id, title) {
  if (!lvConfirmDelete(`the bookmark "${title}"`)) return;
  try {
    await lvDeleteBookmark(id);
    lvShowAlert("alert-container", "Bookmark deleted.", "success");
    await lvLoadBookmarks();
  } catch (error) {
    lvShowError("alert-container", error);
  }
}

document.getElementById("lv-filter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  lvLoadBookmarks();
});

document.getElementById("filter-clear-btn").addEventListener("click", () => {
  document.getElementById("lv-filter-form").reset();
  lvLoadBookmarks();
});

lvInitBookmarksPage();
