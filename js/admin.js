(() => {
  const TOKEN_KEY = "qc-admin-token";
  const $ = (sel) => document.querySelector(sel);

  const state = {
    token: localStorage.getItem(TOKEN_KEY) || "",
  };

  function setStatus(msg, isError = false) {
    const el = $("#status");
    el.textContent = msg || "";
    el.classList.toggle("error", Boolean(isError));
  }

  function showApp(loggedIn) {
    $("#login-panel").classList.toggle("hidden", loggedIn);
    $("#app-panel").classList.toggle("hidden", !loggedIn);
    $("#logout").classList.toggle("hidden", !loggedIn);
  }

  async function api(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (state.token) headers["X-Admin-Token"] = state.token;
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || res.statusText);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function login(password) {
    const data = await api("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    state.token = data.token;
    localStorage.setItem(TOKEN_KEY, state.token);
    showApp(true);
    await refreshList();
  }

  function logout() {
    state.token = "";
    localStorage.removeItem(TOKEN_KEY);
    showApp(false);
  }

  async function refreshList() {
    const data = await api("/api/products");
    const list = $("#product-list");
    if (!data.products.length) {
      list.innerHTML = `<p class="lede">还没有商品 / No products yet.</p>`;
      return;
    }
    list.innerHTML = data.products
      .map((p) => {
        const title = (p.title && (p.title.zh || p.title.en)) || p.id;
        const cover = p.cover || (p.images && p.images[0]) || "";
        const imgCount = (p.images || []).length;
        const video = p.video ? "· video" : "";
        return `
          <div class="admin-item" data-id="${p.id}">
            <img src="/${cover}" alt="" />
            <div>
              <h3>${escapeHtml(title)}</h3>
              <p>$${Number(p.price || 0).toFixed(2)} · ${imgCount} photos ${video}</p>
            </div>
            <button class="btn btn-ghost" data-del="${p.id}" type="button">删除</button>
          </div>`;
      })
      .join("");
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  async function createProduct(form) {
    const fd = new FormData(form);
    const data = await api("/api/products", {
      method: "POST",
      body: fd,
    });
    return data;
  }

  function bind() {
    $("#login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        setStatus("登录中…");
        await login(($("#password").value || "").trim());
        setStatus("已登录");
      } catch (err) {
        setStatus(err.message || "login failed", true);
      }
    });

    $("#logout").addEventListener("click", () => {
      logout();
      setStatus("");
    });

    $("#create-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      try {
        setStatus("上传中，请稍候…");
        await createProduct(form);
        form.reset();
        setStatus("商品已添加");
        await refreshList();
      } catch (err) {
        if (err.status === 401) {
          logout();
          setStatus("登录已过期，请重新登录", true);
          return;
        }
        setStatus(err.message || "upload failed", true);
      }
    });

    $("#publish-btn").addEventListener("click", async () => {
      try {
        setStatus("正在发布到 https://kakobuyqcfind.com/ …");
        const data = await api("/api/publish", { method: "POST", body: "{}" });
        if (!data.ok) throw new Error(data.error || "publish failed");
        setStatus("已发布：" + (data.url || "https://kakobuyqcfind.com/"));
      } catch (err) {
        if (err.status === 401) {
          logout();
          setStatus("登录已过期，请重新登录", true);
          return;
        }
        setStatus(err.message || "publish failed", true);
      }
    });

    $("#product-list").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-del]");
      if (!btn) return;
      const id = btn.getAttribute("data-del");
      if (!confirm(`删除 ${id}?`)) return;
      try {
        await api(`/api/products/${encodeURIComponent(id)}`, { method: "DELETE" });
        setStatus("已删除");
        await refreshList();
      } catch (err) {
        setStatus(err.message || "delete failed", true);
      }
    });
  }

  bind();
  if (state.token) {
    showApp(true);
    refreshList().catch(() => {
      logout();
      setStatus("请重新登录", true);
    });
  } else {
    showApp(false);
  }
})();
