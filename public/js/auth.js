const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const loginTab = document.getElementById("tab-login");
const registerTab = document.getElementById("tab-register");
const message = document.getElementById("auth-message");

const existingUser = API.getUser();
if (existingUser) {
  window.location.href = existingUser.role === "admin" ? "./admin.html" : "./client.html";
}

function setMessage(text) {
  message.textContent = text || "";
}

function setTab(mode) {
  const loginMode = mode === "login";
  loginTab.classList.toggle("active", loginMode);
  registerTab.classList.toggle("active", !loginMode);
  loginForm.classList.toggle("hidden", !loginMode);
  registerForm.classList.toggle("hidden", loginMode);
  setMessage("");
}

loginTab.addEventListener("click", () => setTab("login"));
registerTab.addEventListener("click", () => setTab("register"));

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage("");

  const formData = new FormData(loginForm);
  const payload = {
    email: formData.get("email"),
    password: formData.get("password")
  };

  try {
    const data = await API.request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    API.setSession(data.token, data.user);
    window.location.href = data.user.role === "admin" ? "./admin.html" : "./client.html";
  } catch (error) {
    setMessage(error.message);
  }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage("");

  const formData = new FormData(registerForm);
  const payload = {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password")
  };

  try {
    const data = await API.request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    API.setSession(data.token, data.user);
    window.location.href = "./client.html";
  } catch (error) {
    setMessage(error.message);
  }
});
