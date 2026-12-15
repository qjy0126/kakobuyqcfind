(() => {
  const AFFCODE = "9v88f";
  const ITEM_BASE = "https://item2.kakobuy.com/item/details";
  const LOCAL_CATALOG = "data/catalog.json";
  const IMG_CDNS = [
    "https://cdn.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/",
    "https://fastly.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/",
    "https://gcore.jsdelivr.net/gh/qjy0126/kakobuyqcsheets@main/",
    "https://raw.githubusercontent.com/qjy0126/kakobuyqcsheets/main/",
  ];
  const LABELS = {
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
    bricks: "Bricks",
    glasses: "Glasses",
  };

  const $ = (sel) => document.querySelector(sel);
  const id = new URLSearchParams(location.search).get("id") || "";

  function expandImage(raw) {
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw) || String(raw).includes("/")) return String(raw);
    return `img/products/${raw}.webp`;
  }

  function imgUrl(path) {
    const s = String(path || "");
    if (!s) return "";
    if (/^https?:\/\//i.test(s)) return s;
    return IMG_CDNS[0] + s.replace(/^\/+/, "");
  }

  function buyUrl(sourceUrl) {
    const src = String(sourceUrl || "").trim();
    if (!src) return "#";
    return `${ITEM_BASE}?url=${encodeURIComponent(src)}&affcode=${AFFCODE}`;
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function normalizeSlim(p) {
    const cover = expandImage(p.i);
    const galleryIds = Array.isArray(p.g) && p.g.length ? p.g : p.i ? [p.i] : [];
    const images = galleryIds.map(expandImage);
    return {
      id: p.id,
      title: p.t || p.id,
      price: Number(p.p || 0),
      rating: Number(p.r || 0),
      images: images.length ? images : cover ? [cover] : [],
      cover,
      sourceUrl: p.s || "",
      buyUrl: buyUrl(p.s || ""),
      qc: Boolean(p.q),
      category: String(p.c || "other").toLowerCase(),
      collection: p.b || "",
      seller: p.se || "",
    };
  }

  function setMeta(p) {
    const url = `https://kakobuyqcfind.com/product.html?id=${encodeURIComponent(p.id)}`;
    const title = `${p.title} QC Photos | Kakobuy Spreadsheet`;
    const desc = `Review QC photos for ${p.title}${p.collection ? ` (${p.collection})` : ""}. Kakobuy spreadsheet find from Taobao & Weidian — then buy on Kakobuy.`;
    document.title = title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute("content", desc);
    $("#canonical")?.setAttribute("href", url);
    $("#og-title")?.setAttribute("content", title);
    $("#og-desc")?.setAttribute("content", desc);
    $("#og-url")?.setAttribute("content", url);
    if (p.cover) $("#og-image")?.setAttribute("content", imgUrl(p.cover));

    const ld = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.title,
      description: desc,
      image: p.images.map(imgUrl),
      sku: p.id,
      brand: p.collection || "Kakobuy Find",
      category: LABELS[p.category] || p.category,
      offers: {
        "@type": "Offer",
        price: p.price,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
        url,
      },
    };
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(ld);
    document.head.appendChild(script);
  }

  function render(p) {
    setMeta(p);
    const catLabel = LABELS[p.category] || p.category;
    $("#crumb-cat").textContent = catLabel;
    $("#crumb-title").textContent = p.title;
    const thumbs = (p.images || [])
      .map(
        (src, i) => `
        <button type="button" class="product-thumb${i === 0 ? " active" : ""}" data-src="${escapeHtml(imgUrl(src))}">
          <img src="${imgUrl(src)}" alt="" loading="lazy" decoding="async" />
        </button>`
      )
      .join("");

    $("#product-root").innerHTML = `
      <div class="product-gallery">
        <img id="product-hero" src="${imgUrl(p.cover)}" alt="${escapeHtml(p.title)} QC photo" />
        <div class="product-thumbs">${thumbs}</div>
      </div>
      <aside class="product-info">
        <div class="hero-kicker">${escapeHtml(catLabel)}${p.qc ? " · QC" : ""}</div>
        <h1>${escapeHtml(p.title)}</h1>
        <p class="product-price">$${p.price.toFixed(2)}</p>
        <p class="product-meta">
          ${p.collection ? `<span>Brand: <strong>${escapeHtml(p.collection)}</strong></span>` : ""}
          ${p.seller ? `<span>Seller: <strong>${escapeHtml(p.seller)}</strong></span>` : ""}
          ${p.rating ? `<span>Rating: <strong>${p.rating.toFixed(1)}</strong></span>` : ""}
        </p>
        <p>Browse this Kakobuy spreadsheet find with QC photos, then continue to Kakobuy for checkout.</p>
        <div class="product-actions">
          <a class="btn btn-solid" href="${escapeHtml(p.buyUrl)}" target="_blank" rel="noopener">Buy on Kakobuy →</a>
          <a class="btn btn-ghost" href="./?cat=${encodeURIComponent(p.category)}">More ${escapeHtml(catLabel)}</a>
        </div>
      </aside>`;

    $("#product-root").addEventListener("click", (e) => {
      const btn = e.target.closest(".product-thumb");
      if (!btn) return;
      const hero = $("#product-hero");
      if (hero) hero.src = btn.dataset.src;
      document.querySelectorAll(".product-thumb").forEach((el) => el.classList.toggle("active", el === btn));
    });
  }

  async function main() {
    if (!id) {
      $("#product-root").innerHTML = `<div class="empty">Missing product id. <a href="./">Back to catalog</a></div>`;
      return;
    }
    try {
      const res = await fetch(LOCAL_CATALOG, { cache: "force-cache" });
      if (!res.ok) throw new Error("catalog " + res.status);
      const data = await res.json();
      const raw = (data.products || []).find((p) => p.id === id);
      if (!raw) {
        $("#product-root").innerHTML = `<div class="empty">Product not found. <a href="./">Back to catalog</a></div>`;
        return;
      }
      render(normalizeSlim(raw));
    } catch (err) {
      console.error(err);
      $("#product-root").innerHTML = `<div class="empty">Failed to load product. <a href="./">Back to catalog</a></div>`;
    }
  }

  main();
})();
