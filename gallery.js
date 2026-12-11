// Renders gallery.json as a grid of flip cards.
(function () {
  const galleryEl = document.getElementById('gallery');
  const statusEl = document.getElementById('status');
  document.getElementById('year').textContent = new Date().getFullYear();

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text; // textContent only: entries are user-entered
    return node;
  }

  function buildCard(art) {
    const li = el('li', 'card');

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
    img.alt = art.title || 'Artwork';
    img.loading = 'lazy';
    img.decoding = 'async';
    const caption = el('div', 'card-caption');
    caption.append(el('span', 'title', art.title || 'Untitled'));
    if (art.year) caption.append(el('span', 'year', art.year));
    front.append(img, caption);

    // Back
    const back = el('div', 'card-face card-back');
    back.setAttribute('aria-hidden', 'true');
    back.append(el('h2', null, art.title || 'Untitled'));
    const dl = el('dl');
    [['Year', art.year], ['Medium', art.medium], ['Size', art.dimensions]].forEach(([k, v]) => {
      if (v) dl.append(el('dt', null, k), el('dd', null, v));
    });
    if (dl.children.length) back.append(dl);
    if (art.description) back.append(el('p', 'description', art.description));
    back.append(el('p', 'hint', 'Click to turn back'));

    inner.append(front, back);
    button.append(inner);
    li.append(button);

    function flip() {
      const flipped = li.classList.toggle('is-flipped');
      button.setAttribute('aria-expanded', String(flipped));
      button.title = flipped ? 'Hide details' : 'Show details';
      back.setAttribute('aria-hidden', String(!flipped));
      front.setAttribute('aria-hidden', String(flipped));
    }
    button.addEventListener('click', flip);
    button.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        flip();
      }
    });

    return li;
  }

  // Cache-buster so newly uploaded works show up despite CDN caching.
  fetch(`gallery.json?v=${Date.now()}`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((items) => {
      if (!Array.isArray(items) || items.length === 0) {
        statusEl.textContent = 'No works yet — check back soon.';
        return;
      }
      statusEl.textContent = '';
      // Newest first
      items.slice().reverse().forEach((art) => galleryEl.append(buildCard(art)));
    })
    .catch((err) => {
      console.error(err);
      statusEl.textContent = 'Could not load the gallery. (If you opened this file directly, serve the folder over http instead.)';
    });
})();
