const API = {
  tokenKey: "nagi_token",
  userKey: "nagi_user",

  getToken() {
    return localStorage.getItem(this.tokenKey);
  },

  getUser() {
    const raw = localStorage.getItem(this.userKey);
    return raw ? JSON.parse(raw) : null;
  },

  setSession(token, user) {
    localStorage.setItem(this.tokenKey, token);
    localStorage.setItem(this.userKey, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
  },

  async request(url, options = {}) {
    const headers = options.headers || {};
    const token = this.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (!headers["Content-Type"] && options.body) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(url, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || "Erro na requisicao.");
    }
    return data;
  }
};

function formatDate(value) {
  return new Date(value).toLocaleString("pt-PT");
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-MZ", {
    style: "currency",
    currency: "MZN"
  }).format(Number(value));
}
