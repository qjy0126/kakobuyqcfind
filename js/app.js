(() => {
  const state = {
    lang: localStorage.getItem("qc-lang") || "zh",
    products: [],
    query: "",
    activeId: null,
    mode: "photos", // photos | video
    photoIndex: 0,
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const t = (key) => {
    const pack = window.QC_I18N[state.lang] || window.QC_I18N.en;
    return pack[key] || key;
  };

  const titleOf = (p) => {
    const title = p.title || {};
    return title[state.lang] || title.en || title.zh || p.id;
  };

  const money = (p) => {
    const n = Number(p.price || 0);
    return `$${n.toFixed(2)}`;
  };

  // Relative to page / <base href> so /qc/ and root both work.
  const assetUrl = (path) => String(path || "").replace(/^\/+/, "");

  function applyStaticCopy() {
    $$("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      el.textContent = t(key);
    });
    $$("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      el.setAttribute("placeholder", t(key));
    });
    $$(".lang-switch button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === state.lang);
    });
  }

  function filtered() {
    const q = state.query.trim().toLowerCase();
    if (!q) return state.products;
    return state.products.filter((p) => {
      const blob = `${titleOf(p)} ${p.id}`.toLowerCase();
      return blob.includes(q);
    });
  }

  function renderGrid() {
    const grid = $("#grid");
    const list = filtered();
    $("#count").textContent = t("count").replace("{n}", String(list.length));

    if (!list.length) {
      grid.innerHTML = `<div class="empty">${t("empty")}</div>`;
      return;
    }

    grid.innerHTML = list
      .map((p, i) => {
        const hasVideo = Boolean(p.video);
        const cover = p.cover || (p.images && p.images[0]) || "";
        return `
        <article class="card" data-id="${p.id}" style="animation-delay:${Math.min(i, 10) * 40}ms">
          <div class="card-badges">
            <span class="badge photos">${(p.images || []).length} ${t("photos")}</span>
            ${hasVideo ? `<span class="badge video">${t("video")}</span>` : ""}
          </div>
          <div class="card-media">
            <img src="${assetUrl(cover)}" alt="${escapeHtml(titleOf(p))}" loading="lazy" />
          </div>
          <div class="card-body">
            <h3>${escapeHtml(titleOf(p))}</h3>
            <div class="card-meta">
              <span class="price">${money(p)}</span>
              <span class="card-cta">${t("openQc")}</span>
            </div>
          </div>
        </article>`;
      })
      .join("");
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function activeProduct() {
    return state.products.find((p) => p.id === state.activeId) || null;
  }

  function openLightbox(id, mode = "photos") {
    state.activeId = id;
    state.mode = mode;
    state.photoIndex = 0;
    $("#lightbox").classList.add("open");
    document.body.style.overflow = "hidden";
    renderLightbox();
  }

  function closeLightbox() {
    $("#lightbox").classList.remove("open");
    document.body.style.overflow = "";
    const video = $("#viewer-video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    state.activeId = null;
  }

  function renderLightbox() {
    const p = activeProduct();
    if (!p) return;

    $("#lb-title").textContent = titleOf(p);
    $("#lb-price").textContent = money(p);
    $("#lb-buy").href = p.buyUrl || "#";
    $("#lb-hint").textContent =
      state.mode === "video" && !p.video ? t("noVideo") : "";

    $$(".tabs button").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === state.mode);
    });

    const img = $("#viewer-img");
    const video = $("#viewer-video");
    const nav = $("#viewer-nav");
    const thumbs = $("#thumbs");

    if (state.mode === "video" && p.video) {
      img.classList.add("hidden");
      video.classList.remove("hidden");
      video.src = assetUrl(p.video);
      nav.classList.add("hidden");
      thumbs.innerHTML = "";
    } else {
      video.pause();
      video.classList.add("hidden");
      img.classList.remove("hidden");
      const images = p.images || [];
      const src = images[state.photoIndex] || p.cover || "";
      img.src = src ? assetUrl(src) : "";
      nav.classList.toggle("hidden", images.length < 2);
      thumbs.innerHTML = images
        .map(
          (srcPath, i) => `
          <button type="button" data-index="${i}" class="${i === state.photoIndex ? "active" : ""}">
            <img src="${assetUrl(srcPath)}" alt="" loading="lazy" />
          </button>`
        )
        .join("");
    }
  }

  function shiftPhoto(delta) {
    const p = activeProduct();
    if (!p || state.mode !== "photos") return;
    const n = (p.images || []).length;
    if (!n) return;
    state.photoIndex = (state.photoIndex + delta + n) % n;
    renderLightbox();
  }

  async function loadProducts() {
    let data = null;
    try {
      const res = await fetch("/api/products");
      if (res.ok) data = await res.json();
    } catch (_) {
      /* static hosting has no API */
    }
    if (!data || !data.ok) {
      const res = await fetch("/data/products.json");
      data = await res.json();
    }
    state.products = data.products || [];
    renderGrid();
  }

  function bind() {
    $$(".lang-switch button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang;
        localStorage.setItem("qc-lang", state.lang);
        applyStaticCopy();
        renderGrid();
        if (state.activeId) renderLightbox();
      });
    });

    $("#search").addEventListener("input", (e) => {
      state.query = e.target.value;
      renderGrid();
    });

    $("#grid").addEventListener("click", (e) => {
      const card = e.target.closest(".card");
      if (!card) return;
      openLightbox(card.dataset.id, "photos");
    });

    $("#lb-close").addEventListener("click", closeLightbox);
    $("#lightbox").addEventListener("click", (e) => {
      if (e.target.id === "lightbox") closeLightbox();
    });

    $$(".tabs button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.mode = btn.dataset.mode;
        renderLightbox();
      });
    });

    $("#prev-photo").addEventListener("click", () => shiftPhoto(-1));
    $("#next-photo").addEventListener("click", () => shiftPhoto(1));

    $("#thumbs").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-index]");
      if (!btn) return;
      state.photoIndex = Number(btn.dataset.index);
      renderLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (!$("#lightbox").classList.contains("open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") shiftPhoto(-1);
      if (e.key === "ArrowRight") shiftPhoto(1);
    });
  }

  applyStaticCopy();
  bind();
  loadProducts().catch((err) => {
    console.error(err);
    $("#grid").innerHTML = `<div class="empty">Failed to load products. Start server.py</div>`;
  });
})();
