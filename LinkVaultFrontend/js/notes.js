/**
 * notes.js — page script for notes.html (standalone notes, distinct
 * from the notes nested under a bookmark on bookmark.html).
 */

lvApplyStoredTheme();
lvRequireAuth();
lvRenderNavbar("notes");

const lvNoteModalEl = document.getElementById("lvNoteModal");
const lvNoteModal = new bootstrap.Modal(lvNoteModalEl);

let lvCategoriesForNotes = [];
let lvNotesCache = [];

async function lvInitNotesPage() {
  await lvLoadCategoriesForNotes();
  await lvLoadNotes();
}

async function lvLoadCategoriesForNotes() {
  try {
    lvCategoriesForNotes = (await lvGetCategories()) || [];
  } catch (error) {
    lvShowError("alert-container", error);
    return;
  }

  const filterSelect = document.getElementById("notes-filter-category");
  const formSelect = document.getElementById("note-category");
  const options = lvCategoriesForNotes
    .map((c) => `<option value="${c.id}">${lvEscapeHtml(c.name)}</option>`)
    .join("");

  filterSelect.innerHTML = `<option value="">All categories</option>${options}`;
  formSelect.innerHTML = `<option value="" disabled selected>Choose a category…</option>${options}`;
}

function lvNoteCategoryName(categoryId) {
  const category = lvCategoriesForNotes.find((c) => String(c.id) === String(categoryId));
  return category ? category.name : "—";
}

async function lvLoadNotes() {
  lvRenderTableLoading("lv-notes-tbody", 5);
  try {
    const categoryId = document.getElementById("notes-filter-category").value || null;
    lvNotesCache = (await lvGetNotes({ categoryId })) || [];
    lvRenderNotesTable();
  } catch (error) {
    lvRenderTableEmpty("lv-notes-tbody", 5, "⚠️", "Couldn't load notes.");
    lvShowError("alert-container", error);
  }
}

function lvRenderNotesTable() {
  if (!lvNotesCache.length) {
    lvRenderTableEmpty("lv-notes-tbody", 5, "🗒️", "No notes yet — create one to get started.");
    return;
  }

  const tbody = document.getElementById("lv-notes-tbody");
  tbody.innerHTML = lvNotesCache
    .map((note) => {
      const categoryLabel = note.categoryName || lvNoteCategoryName(note.categoryId);
      return `
      <tr>
        <td>
          <button class="lv-pin" data-id="${note.id}" title="Toggle pinned">${note.isPinned ? "📌" : "📍"}</button>
        </td>
        <td class="fw-semibold">${lvEscapeHtml(note.title)}</td>
        <td class="text-muted lv-truncate">${lvEscapeHtml(lvTruncate(note.content, 90))}</td>
        <td><span class="badge text-bg-light border">${lvEscapeHtml(categoryLabel)}</span></td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-secondary lv-edit-note" data-id="${note.id}">Edit</button>
          <button class="btn btn-sm btn-outline-danger lv-delete-note" data-id="${note.id}" data-title="${lvEscapeHtml(note.title)}">Delete</button>
        </td>
      </tr>`;
    })
    .join("");

  tbody.querySelectorAll(".lv-pin").forEach((btn) =>
    btn.addEventListener("click", () => lvTogglePin(btn.dataset.id))
  );
  tbody.querySelectorAll(".lv-edit-note").forEach((btn) =>
    btn.addEventListener("click", () => lvOpenEditNote(btn.dataset.id))
  );
  tbody.querySelectorAll(".lv-delete-note").forEach((btn) =>
    btn.addEventListener("click", () => lvHandleDeleteNote(btn.dataset.id, btn.dataset.title))
  );
}

/** Same full-body-PUT pattern as bookmark favorite/archive toggles. */
async function lvTogglePin(id) {
  const note = lvNotesCache.find((n) => String(n.id) === String(id));
  if (!note) return;
  try {
    await lvUpdateNote(id, {
      title: note.title,
      content: note.content,
      categoryId: note.categoryId,
      isPinned: !note.isPinned,
    });
    await lvLoadNotes();
  } catch (error) {
    lvShowError("alert-container", error);
  }
}

document.getElementById("lv-new-note-btn").addEventListener("click", () => {
  document.getElementById("lv-note-modal-title").textContent = "New note";
  document.getElementById("lv-note-form").reset();
  document.getElementById("lv-note-form").classList.remove("was-validated");
  document.getElementById("note-id").value = "";
  document.getElementById("note-is-pinned").value = "false";
});

function lvOpenEditNote(id) {
  const note = lvNotesCache.find((n) => String(n.id) === String(id));
  if (!note) return;
  document.getElementById("lv-note-modal-title").textContent = "Edit note";
  document.getElementById("note-id").value = note.id;
  document.getElementById("note-title").value = note.title;
  document.getElementById("note-content").value = note.content;
  document.getElementById("note-category").value = note.categoryId;
  document.getElementById("note-is-pinned").value = String(note.isPinned);
  document.getElementById("lv-note-form").classList.remove("was-validated");
  lvNoteModal.show();
}

document.getElementById("lv-note-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    return;
  }

  const id = document.getElementById("note-id").value;
  const title = document.getElementById("note-title").value.trim();
  const content = document.getElementById("note-content").value.trim();
  const categoryId = document.getElementById("note-category").value;
  const saveBtn = document.getElementById("lv-note-save-btn");

  saveBtn.disabled = true;
  try {
    if (id) {
      await lvUpdateNote(id, {
        title,
        content,
        categoryId,
        isPinned: document.getElementById("note-is-pinned").value === "true",
      });
      lvShowAlert("alert-container", "Note updated.", "success");
    } else {
      await lvCreateNote({ title, content, categoryId });
      lvShowAlert("alert-container", "Note created.", "success");
    }
    lvNoteModal.hide();
    await lvLoadNotes();
  } catch (error) {
    lvShowError("alert-container", error);
  } finally {
    saveBtn.disabled = false;
  }
});

async function lvHandleDeleteNote(id, title) {
  if (!lvConfirmDelete(`the note "${title}"`)) return;
  try {
    await lvDeleteNote(id);
    lvShowAlert("alert-container", "Note deleted.", "success");
    await lvLoadNotes();
  } catch (error) {
    lvShowError("alert-container", error);
  }
}

document.getElementById("notes-filter-category").addEventListener("change", lvLoadNotes);

lvInitNotesPage();
