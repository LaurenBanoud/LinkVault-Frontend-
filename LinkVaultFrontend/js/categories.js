/**
 * categories.js — page script for categories.html.
 */

lvApplyStoredTheme();
lvRequireAuth();
lvRenderNavbar("categories");

const lvCategoryModalEl = document.getElementById("lvCategoryModal");
const lvCategoryModal = new bootstrap.Modal(lvCategoryModalEl);

let lvCategoriesCache = [];

async function lvLoadCategories() {
  lvRenderTableLoading("lv-categories-tbody", 3);
  try {
    lvCategoriesCache = (await lvGetCategories()) || [];
    lvRenderCategoriesTable();
  } catch (error) {
    lvRenderTableEmpty("lv-categories-tbody", 3, "⚠️", "Couldn't load categories.");
    lvShowError("alert-container", error);
  }
}

function lvRenderCategoriesTable() {
  if (!lvCategoriesCache.length) {
    lvRenderTableEmpty(
      "lv-categories-tbody",
      3,
      "🗂️",
      "No categories yet — create one to start organizing your bookmarks and notes."
    );
    return;
  }

  const tbody = document.getElementById("lv-categories-tbody");
  tbody.innerHTML = lvCategoriesCache
    .map(
      (category) => `
      <tr>
        <td class="fw-semibold">${lvEscapeHtml(category.name)}</td>
        <td class="text-muted">${lvEscapeHtml(category.description) || "—"}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-secondary lv-edit-category" data-id="${category.id}">Edit</button>
          <button class="btn btn-sm btn-outline-danger lv-delete-category" data-id="${category.id}" data-name="${lvEscapeHtml(category.name)}">Delete</button>
        </td>
      </tr>`
    )
    .join("");

  tbody.querySelectorAll(".lv-edit-category").forEach((btn) =>
    btn.addEventListener("click", () => lvOpenEditCategory(btn.dataset.id))
  );
  tbody.querySelectorAll(".lv-delete-category").forEach((btn) =>
    btn.addEventListener("click", () => lvHandleDeleteCategory(btn.dataset.id, btn.dataset.name))
  );
}

document.getElementById("lv-new-category-btn").addEventListener("click", () => {
  document.getElementById("lv-category-modal-title").textContent = "New category";
  document.getElementById("lv-category-form").reset();
  document.getElementById("lv-category-form").classList.remove("was-validated");
  document.getElementById("category-id").value = "";
});

function lvOpenEditCategory(id) {
  const category = lvCategoriesCache.find((c) => String(c.id) === String(id));
  if (!category) return;
  document.getElementById("lv-category-modal-title").textContent = "Edit category";
  document.getElementById("category-id").value = category.id;
  document.getElementById("category-name").value = category.name;
  document.getElementById("category-description").value = category.description || "";
  document.getElementById("lv-category-form").classList.remove("was-validated");
  lvCategoryModal.show();
}

document.getElementById("lv-category-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    return;
  }

  const id = document.getElementById("category-id").value;
  const name = document.getElementById("category-name").value.trim();
  const description = document.getElementById("category-description").value.trim();
  const saveBtn = document.getElementById("lv-category-save-btn");

  saveBtn.disabled = true;
  try {
    if (id) {
      await lvUpdateCategory(id, { name, description });
      lvShowAlert("alert-container", "Category updated.", "success");
    } else {
      await lvCreateCategory({ name, description });
      lvShowAlert("alert-container", "Category created.", "success");
    }
    lvCategoryModal.hide();
    await lvLoadCategories();
  } catch (error) {
    lvShowError("alert-container", error);
  } finally {
    saveBtn.disabled = false;
  }
});

async function lvHandleDeleteCategory(id, name) {
  if (!lvConfirmDelete(`the category "${name}"`)) return;
  try {
    await lvDeleteCategory(id);
    lvShowAlert("alert-container", "Category deleted.", "success");
    await lvLoadCategories();
  } catch (error) {
    // This is where "API will reject if it has bookmarks or notes" surfaces.
    lvShowError("alert-container", error);
  }
}

lvLoadCategories();
