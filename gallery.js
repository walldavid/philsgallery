// Renders gallery.json as a masonry grid of flip cards, plus nav and lightbox behaviour.
(function () {
  const galleryEl = document.getElementById('gallery');
  const statusEl = document.getElementById('status');
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // ---------- Nav: solid background once past the hero ----------
  const nav = document.querySelector('.site-nav');
  if (nav) {
    const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > window.innerHeight * 0.6);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text; // textContent only: entries are user-entered
    return node;
  }

  // ---------- Lightbox ----------
  const lightbox = document.getElementById('lightbox');
  let lastFocus = null;
  function openLightbox(art) {
    if (!lightbox || typeof lightbox.showModal !== 'function') {
      window.open(art.src, '_blank', 'noopener');
      return;
    }
    lastFocus = document.activeElement;
    const img = document.getElementById('lightbox-img');
    img.src = art.src;
    img.alt = art.title || 'Painting';
    document.getElementById('lightbox-caption').textContent =
      [art.title, art.year].filter(Boolean).join(', ');
    lightbox.showModal();
  }
  if (lightbox) {
    lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.close());
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) lightbox.close(); });
    lightbox.addEventListener('close', () => { if (lastFocus) lastFocus.focus(); });
  }

  // ---------- Masonry: each card spans enough 4px rows to fit its height ----------
  const ROW = 4;
  function sizeCard(card) {
    const h = card.firstElementChild.getBoundingClientRect().height;
    const gap = parseFloat(getComputedStyle(card).marginBottom) || 0;
    card.style.gridRowEnd = `span ${Math.ceil((h + gap) / ROW)}`;
  }
  const ro = 'ResizeObserver' in window
    ? new ResizeObserver((entries) => entries.forEach((e) => sizeCard(e.target.parentElement)))
    : null;

  // ---------- Card ----------
  function buildCard(art) {
    const li = el('li', 'card');
    const title = art.title || 'Untitled';

    // A focusable div (not <button>) so the back's headings/lists stay readable by screen readers.
    const button = el('div', 'card-button');
    button.tabIndex = 0;
    button.setAttribute('aria-expanded', 'false');
    button.title = 'Show details';

    const inner = el('div', 'card-inner');

    // Front
    const front = el('div', 'card-face card-front');
    const img = el('img');
    img.src = art.src;
    img.alt = title;
    if (art.width && art.height) { img.width = art.width; img.height = art.height; }
    img.loading = 'lazy';
    img.decoding = 'async';
    const caption = el('div', 'card-caption');
    caption.append(el('span', 'title', title));
    const meta = art.year || art.medium;
    if (meta) caption.append(el('span', 'meta', meta));
    front.append(img, caption);

    // Back
    const back = el('div', 'card-face card-back');
    back.setAttribute('aria-hidden', 'true');
    back.inert = true;
    back.append(el('h3', null, title));
    const dl = el('dl');
    [['Year', art.year], ['Medium', art.medium], ['Size', art.dimensions]].forEach(([k, v]) => {
      if (v) dl.append(el('dt', null, k), el('dd', null, v));
    });
    if (dl.children.length) back.append(dl);
    if (art.description) back.append(el('p', 'description', art.description));
    const actions = el('div', 'back-actions');
    const view = el('button', 'view-btn', 'View full size');
    view.type = 'button';
    view.addEventListener('click', (e) => { e.stopPropagation(); openLightbox(art); });
    actions.append(view, el('span', 'hint', 'Tap to turn back'));
    back.append(actions);

    inner.append(front, back);
    button.append(inner);
    li.append(button);

    function flip() {
      const flipped = li.classList.toggle('is-flipped');
      button.setAttribute('aria-expanded', String(flipped));
      button.title = flipped ? 'Hide details' : 'Show details';
      back.setAttribute('aria-hidden', String(!flipped));
      back.inert = !flipped;
      front.setAttribute('aria-hidden', String(flipped));
    }
    button.addEventListener('click', flip);
    button.addEventListener('keydown', (e) => {
      if (e.target !== button) return; // let the inner "View full size" button handle its own keys
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    });

    return li;
  }

  if (!galleryEl) return;

  // Cache-buster so newly uploaded works show up despite CDN caching.
  fetch(`gallery.json?v=${Date.now()}`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((items) => {
      if (!Array.isArray(items) || items.length === 0) {
        statusEl.textContent = 'New paintings coming soon.';
        return;
      }
      statusEl.textContent = '';
      // Newest first
      items.slice().reverse().forEach((art) => {
        const card = buildCard(art);
        galleryEl.append(card);
        sizeCard(card);
        if (ro) ro.observe(card.firstElementChild);
        else card.querySelector('img').addEventListener('load', () => sizeCard(card));
      });
      if (!ro) window.addEventListener('resize', () => galleryEl.querySelectorAll('.card').forEach(sizeCard));
    })
    .catch((err) => {
      console.error(err);
      statusEl.textContent = 'Could not load the paintings. (If you opened this file directly, serve the folder over http instead.)';
    });
})();
