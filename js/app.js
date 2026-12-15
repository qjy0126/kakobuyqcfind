(() => {
  const AFFCODE = "9v88f";
  const ITEM_BASE = "https://item2.kakobuy.com/item/details";
  const PAGE_SIZE = 48;
  const CATALOG_URLS = [
    "https://cdn.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/js/catalog.js",
    "https://fastly.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/js/catalog.js",
    "https://gcore.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/js/catalog.js",
    "https://raw.githubusercontent.com/qjy0126/kakobuyqcsheets/main/js/catalog.js",
  ];
  const IMG_CDNS = [
    "https://cdn.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/",
    "https://fastly.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/",
    "https://gcore.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/",
    "https://raw.githubusercontent.com/qjy0126/kakobuyqcsheets/main/",
  ];
  const CATEGORY_ORDER = [
    "shoes",
    "jackets",
    "hoodies",
    "t-shirts",
    "sets",
    "pants",
    "shorts",
    "jeans",
    "jersey",
    "headwear",
    "bags",
    "accessories",
    "watches",
    "underwear",
    "perfume",
    "other",
  ];
  const CATEGORY_LABELS = {
    shoes: "Shoes",
    jackets: "Jackets",
    hoodies: "Hoodies",
    "t-shirts": "T-Shirts",
    sets: "Sets",
    pants: "Pants",
    shorts: "Shorts",
    jeans: "Jeans",
    jersey: "Jersey",
    headwear: "Headwear",
    bags: "Bags",
    accessories: "Accessories",
    watches: "Watches",
    underwear: "Underwear",
    perfume: "Perfume",
    other: "Other",
  };

  const state = {
    products: [],
    query: "",
    category: "all",
    sort: "default",
    visible: PAGE_SIZE,
    activeId: null,
    photoIndex: 0,
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const money = (p) => `$${Number(p.price || 0).toFixed(2)}`;

  function buyUrl(sourceUrl) {
    const src = String(sourceUrl || "").trim();
    if (!src) return "#";
    return `${ITEM_BASE}?url=${encodeURIComponent(src)}&affcode=${AFFCODE}`;
  }

  function imgUrl(path) {
    const s = String(path || "");
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    const clean = s.replace(/^\.\//, "").replace(/^\/+/, "");
    return IMG_CDNS[0] + clean;
  }

  function onImgError(img) {
    const path = img.dataset.path;
    let idx = Number(img.dataset.cdn || 0);
    if (!path || idx >= IMG_CDNS.length - 1) return;
    idx += 1;
    img.dataset.cdn = String(idx);
    img.src = IMG_CDNS[idx] + path;
  }

  function normalize(raw) {
    const gallery = Array.isArray(raw.gallery) && raw.gallery.length
      ? raw.gallery
      : raw.image
        ? [raw.image]
        : [];
    return {
      id: raw.id,
      title: raw.title || raw.id,
      price: Number(raw.price || 0),
      rating: Number(raw.rating || 0),
      images: gallery,
      cover: raw.image || gallery[0] || "",
      sourceUrl: raw.sourceUrl || "",
      buyUrl: buyUrl(raw.sourceUrl),
      qc: Boolean(raw.qc),
      category: String(raw.category || "other").toLowerCase(),
      collection: raw.collection || "",
      seller: raw.seller || "",
      source: raw.source || "",
      summary: raw.summary || "",
    };
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function labelOf(slug) {
    if (CATEGORY_LABELS[slug]) return CATEGORY_LABELS[slug];
    return slug
      .split(/[-_\s]+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }

  function categoryList() {
    const counts = new Map();
    state.products.forEach((p) => {
      const key = p.category || "other";
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const known = CATEGORY_ORDER.filter((c) => counts.has(c));
    const rest = [...counts.keys()]
      .filter((c) => !CATEGORY_ORDER.includes(c))
      .sort((a, b) => labelOf(a).localeCompare(labelOf(b)));
    return [...known, ...rest].map((slug) => ({
      slug,
      label: labelOf(slug),
      count: counts.get(slug) || 0,
    }));
  }

  function filtered() {
    const q = state.query.trim().toLowerCase();
    let list = state.products;
    if (state.category !== "all") {
      list = list.filter((p) => p.category === state.category);
    }
    if (q) {
      list = list.filter((p) => {
        const blob = `${p.title} ${p.id} ${p.collection} ${p.category} ${p.seller} ${p.source} ${p.summary}`.toLowerCase();
        return blob.includes(q);
      });
    }
    const sorted = list.slice();
    switch (state.sort) {
      case "rating":
        sorted.sort((a, b) => b.rating - a.rating || a.title.localeCompare(b.title));
        break;
      case "price-asc":
        sorted.sort((a, b) => a.price - b.price || a.title.localeCompare(b.title));
        break;
      case "price-desc":
        sorted.sort((a, b) => b.price - a.price || a.title.localeCompare(b.title));
        break;
      case "title":
        sorted.sort((a, b) => a.title.localeCompare(b.title));
        break;
      default:
        break;
    }
    return sorted;
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (state.query.trim()) params.set("q", state.query.trim());
    if (state.category !== "all") params.set("cat", state.category);
    if (state.sort !== "default") params.set("sort", state.sort);
    const qs = params.toString();
    const next = qs ? `${location.pathname}?${qs}` : location.pathname;
    history.replaceState(null, "", next);
  }

  function renderFilters() {
    const nav = $("#filters");
    if (!nav) return;
    const cats = categoryList();
    const total = state.products.length;
    const buttons = [
      { slug: "all", label: "All", count: total },
      ...cats,
    ];
    nav.innerHTML = buttons
      .map(
        (c) => `
        <button type="button" class="filter-chip${state.category === c.slug ? " active" : ""}" data-cat="${escapeHtml(c.slug)}">
          ${escapeHtml(c.label)} <span>${c.count}</span>
        </button>`
      )
      .join("");
  }

  function renderGrid() {
    const grid = $("#grid");
    const list = filtered();
    const shown = list.slice(0, state.visible);
    $("#count").textContent = `${list.length} products`;
    renderFilters();
    syncUrl();

    if (!list.length) {
      grid.innerHTML = `<div class="empty">No products match your search or category.</div>`;
      $("#load-more").classList.add("hidden");
      return;
    }

    grid.innerHTML = shown
      .map((p, i) => {
        const coverPath = String(p.cover || "").replace(/^\.\//, "").replace(/^\/+/, "");
        const n = (p.images || []).length;
        return `
        <article class="card" data-id="${escapeHtml(p.id)}" style="animation-delay:${Math.min(i, 10) * 40}ms">
          <div class="card-badges">
            <span class="badge photos">${n} Photos</span>
            ${p.qc ? `<span class="badge video">QC</span>` : ""}
          </div>
          <div class="card-media">
            <img src="${imgUrl(p.cover)}" data-path="${escapeHtml(coverPath)}" data-cdn="0" alt="${escapeHtml(p.title)}" loading="lazy" />
          </div>
          <div class="card-body">
            <h3>${escapeHtml(p.title)}</h3>
            <div class="card-meta">
              <span class="price">${money(p)}</span>
              <span class="card-cta">Open QC</span>
            </div>
          </div>
        </article>`;
      })
      .join("");

    const more = $("#load-more");
    if (shown.length < list.length) {
      more.classList.remove("hidden");
      more.textContent = `Load more (${shown.length}/${list.length})`;
    } else {
      more.classList.add("hidden");
    }
  }

  function activeProduct() {
    return state.products.find((p) => p.id === state.activeId) || null;
  }

  function openLightbox(id) {
    state.activeId = id;
    state.photoIndex = 0;
    $("#lightbox").classList.add("open");
    document.body.style.overflow = "hidden";
    renderLightbox();
  }

  function closeLightbox() {
    $("#lightbox").classList.remove("open");
    document.body.style.overflow = "";
    state.activeId = null;
  }

  function renderLightbox() {
    const p = activeProduct();
    if (!p) return;

    $("#lb-title").textContent = p.title;
    $("#lb-price").textContent = money(p);
    $("#lb-buy").href = p.buyUrl || "#";

    const img = $("#viewer-img");
    const nav = $("#viewer-nav");
    const thumbs = $("#thumbs");
    const images = p.images || [];
    const srcPath = images[state.photoIndex] || p.cover || "";
    const clean = String(srcPath).replace(/^\.\//, "").replace(/^\/+/, "");
    img.src = imgUrl(srcPath);
    img.dataset.path = clean;
    img.dataset.cdn = "0";
    nav.classList.toggle("hidden", images.length < 2);
    thumbs.innerHTML = images
      .map((srcPathItem, i) => {
        const c = String(srcPathItem).replace(/^\.\//, "").replace(/^\/+/, "");
        return `
          <button type="button" data-index="${i}" class="${i === state.photoIndex ? "active" : ""}">
            <img src="${imgUrl(srcPathItem)}" data-path="${escapeHtml(c)}" data-cdn="0" alt="" loading="lazy" />
          </button>`;
      })
      .join("");
  }

  function shiftPhoto(delta) {
    const p = activeProduct();
    if (!p) return;
    const n = (p.images || []).length;
    if (!n) return;
    state.photoIndex = (state.photoIndex + delta + n) % n;
    renderLightbox();
  }

  function loadScript(url) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = url;
      s.async = true;
      s.onload = () => resolve(url);
      s.onerror = () => reject(new Error(`Failed ${url}`));
      document.head.appendChild(s);
    });
  }

  async function loadCatalog() {
    window.KF = window.KF || {};
    let lastErr = null;
    for (const url of CATALOG_URLS) {
      try {
        await loadScript(url);
        const raw = (window.KF && window.KF.products) || window.PRODUCTS || [];
        if (Array.isArray(raw) && raw.length) {
          state.products = raw.map(normalize);
          return;
        }
        lastErr = new Error("Catalog empty after " + url);
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("Failed to load catalog");
  }

  function resetVisibleAndRender() {
    state.visible = PAGE_SIZE;
    renderGrid();
  }

  function bind() {
    $("#search").addEventListener("input", (e) => {
      state.query = e.target.value;
      resetVisibleAndRender();
    });

    $("#sort").addEventListener("change", (e) => {
      state.sort = e.target.value || "default";
      resetVisibleAndRender();
    });

    $("#filters").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat || "all";
      resetVisibleAndRender();
    });

    $("#load-more").addEventListener("click", () => {
      state.visible += PAGE_SIZE;
      renderGrid();
    });

    $("#grid").addEventListener("click", (e) => {
      const card = e.target.closest(".card");
      if (!card) return;
      openLightbox(card.dataset.id);
    });

    $("#grid").addEventListener(
      "error",
      (e) => {
        if (e.target && e.target.tagName === "IMG") onImgError(e.target);
      },
      true
    );

    $("#lightbox").addEventListener(
      "error",
      (e) => {
        if (e.target && e.target.tagName === "IMG") onImgError(e.target);
      },
      true
    );

    $("#lb-close").addEventListener("click", closeLightbox);
    $("#lightbox").addEventListener("click", (e) => {
      if (e.target.id === "lightbox") closeLightbox();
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

  bind();
  const params = new URLSearchParams(location.search);
  const q = params.get("q");
  const cat = params.get("cat");
  const sort = params.get("sort");
  if (q) {
    state.query = q;
    $("#search").value = q;
  }
  if (cat) state.category = cat.toLowerCase();
  if (sort) {
    state.sort = sort;
    $("#sort").value = sort;
  }
  $("#grid").innerHTML = `<div class="empty">Loading catalog…</div>`;
  loadCatalog()
    .then(() => renderGrid())
    .catch((err) => {
      console.error(err);
      $("#grid").innerHTML = `<div class="empty">Failed to load remote catalog.</div>`;
    });
})();
