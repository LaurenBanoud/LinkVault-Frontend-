/**
 * login.js — page script for login.html.
 */

lvApplyStoredTheme();
lvRedirectIfAuthed(); // already logged in? bounce to the app.

function lvSetButtonBusy(button, busy, busyText = "Working…") {
  button.disabled = busy;
  const textEl = button.querySelector(".lv-btn-text");
  if (!textEl) return;
  if (busy) {
    textEl.dataset.originalText = textEl.dataset.originalText || textEl.textContent;
    textEl.textContent = busyText;
  } else {
    textEl.textContent = textEl.dataset.originalText || textEl.textContent;
  }
}

document.getElementById("lv-login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;

  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    return;
  }

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const submitBtn = document.getElementById("lv-login-submit");

  lvSetButtonBusy(submitBtn, true, "Logging in…");
  try {
    const result = await lvLogin({ email, password });
    if (!result || !result.token) {
      throw new Error("Login succeeded but no token was returned by the API.");
    }
    lvSetToken(result.token);
    location.href = "bookmarks.html";
  } catch (error) {
    // Login errors are shown right on the form, per the assignment brief.
    lvShowAlert("alert-container", error.status === 401 || error.status === 400
      ? "Invalid email or password."
      : error.message, "danger");
  } finally {
    lvSetButtonBusy(submitBtn, false);
  }
});

document.getElementById("lv-register-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;

  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    return;
  }

  const fullName = document.getElementById("register-name").value.trim();
  const email = document.getElementById("register-email").value.trim();
  const password = document.getElementById("register-password").value;
  const submitBtn = document.getElementById("lv-register-submit");

  lvSetButtonBusy(submitBtn, true, "Creating account…");
  try {
    const result = await lvRegister({ fullName, email, password });
    if (!result || !result.token) {
      throw new Error("Account created but no token was returned by the API.");
    }
    lvSetToken(result.token);
    location.href = "bookmarks.html";
  } catch (error) {
    lvShowAlert("alert-container", error.message, "danger");
  } finally {
    lvSetButtonBusy(submitBtn, false);
  }
});
