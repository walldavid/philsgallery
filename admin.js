// Manage page: add, edit and remove paintings. Images are resized in the browser,
// then committed with an updated gallery.json to the GitHub repo behind GitHub Pages.
// The storage layer is isolated in `GitHubStore` so it can be swapped for another backend.
(function () {
  const MAX_EDGE = 2000;
  const JPEG_QUALITY = 0.85;
  const SETTINGS_KEY = 'gallery-admin-settings';

  const $ = (id) => document.getElementById(id);

  // ---------- Settings (stored only in this browser) ----------
  function loadSettings() {
    try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; }
  }
  function saveSettings(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); return true; } catch { return false; }
  }

  // Guess owner/repo when hosted at https://<owner>.github.io/<repo>/
  function guessFromLocation() {
    const m = location.hostname.match(/^([^.]+)\.github\.io$/i);
    if (!m) return {};
    const firstSeg = location.pathname.split('/').filter(Boolean)[0];
    const repo = firstSeg && !firstSeg.endsWith('.html') ? firstSeg : `${m[1]}.github.io`;
    return { owner: m[1], repo };
  }

  const settings = Object.assign({ branch: 'main' }, guessFromLocation(), loadSettings());
  $('owner').value = settings.owner || '';
  $('repo').value = settings.repo || '';
  $('branch').value = settings.branch || 'main';
  $('token').value = settings.token || '';
  if (!settings.token) $('settings-panel').open = true;

  const connected = () => Boolean(settings.owner && settings.repo && settings.token);

  function setMsg(el, text, kind) {
    el.textContent = text;
    el.className = `msg ${kind || 'info'}`;
  }

  $('settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    Object.assign(settings, {
      owner: $('owner').value.trim(),
      repo: $('repo').value.trim(),
      branch: $('branch').value.trim() || 'main',
      token: $('token').value.trim(),
    });
    const ok = saveSettings(settings);
    setMsg($('settings-msg'), ok ? 'Saved.' : 'Saved for this visit only (browser storage is blocked).', ok ? 'ok' : 'info');
    refreshList();
  });

  $('forget').addEventListener('click', () => {
    settings.token = '';
    $('token').value = '';
    saveSettings(settings);
    setMsg($('settings-msg'), 'Token removed from this browser.', 'ok');
  });

  // ---------- Image handling ----------
  let prepared = null; // { blob, ext, width, height, previewUrl }

  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image.')); };
      img.src = url;
    });
  }

  async function prepareImage(file) {
    const img = await loadImage(file);
    // Keep vector/animated formats untouched.
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
      return { blob: file, ext: file.type === 'image/gif' ? 'gif' : 'svg', width: img.naturalWidth, height: img.naturalHeight };
    }
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * scale);
    const h = Math.round(img.naturalHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // flatten transparency for JPEG
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', JPEG_QUALITY));
    if (!blob) throw new Error('Could not process the image.');
    return { blob, ext: 'jpg', width: w, height: h };
  }

  function showPreview(src) {
    const preview = $('preview');
    preview.textContent = '';
    if (!src) return;
    const img = document.createElement('img');
    img.src = src;
    img.alt = 'Preview';
    preview.append(img);
  }

  function clearPrepared() {
    if (prepared && prepared.previewUrl) URL.revokeObjectURL(prepared.previewUrl);
    prepared = null;
  }

  $('image').addEventListener('change', async () => {
    const file = $('image').files[0];
    clearPrepared();
    showPreview(editing ? editing.src : null);
    if (!file) return;
    try {
      prepared = await prepareImage(file);
      prepared.previewUrl = URL.createObjectURL(prepared.blob);
      showPreview(prepared.previewUrl);
      if (!$('title').value) $('title').value = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    } catch (err) {
      setMsg($('upload-msg'), err.message, 'err');
    }
  });

  // ---------- Encoding helpers ----------
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = () => reject(r.error);
      r.readAsDataURL(blob);
    });
  }
  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  function slugify(s) {
    return (s || 'artwork').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'artwork';
  }

  function readFields() {
    return {
      title: $('title').value.trim(),
      year: $('year').value.trim(),
      medium: $('medium').value.trim(),
      dimensions: $('dimensions').value.trim(),
      description: $('description').value.trim(),
    };
  }

  // ---------- GitHub storage backend ----------
  const GitHubStore = {
    async request(path, opts = {}) {
      const { owner, repo, token } = settings;
      const res = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path}`, {
        ...opts,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'X-GitHub-Api-Version': '2022-11-28',
          ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
      if (!res.ok) {
        let detail = '';
        try { detail = (await res.json()).message || ''; } catch {}
        const err = new Error(`GitHub ${res.status}${detail ? `: ${detail}` : ''}`);
        err.status = res.status;
        throw err;
      }
      return res.json();
    },

    putFile(path, base64, message, sha) {
      return this.request(path, {
        method: 'PUT',
        body: JSON.stringify({ message, content: base64, branch: settings.branch, ...(sha ? { sha } : {}) }),
      });
    },

    async deleteFile(path, message) {
      const meta = await this.request(`${path}?ref=${encodeURIComponent(settings.branch)}`);
      return this.request(path, {
        method: 'DELETE',
        body: JSON.stringify({ message, sha: meta.sha, branch: settings.branch }),
      });
    },

    async getManifest() {
      const data = await this.request(`gallery.json?ref=${encodeURIComponent(settings.branch)}`);
      return { items: JSON.parse(base64ToUtf8(data.content)), sha: data.sha };
    },

    // Read-modify-write gallery.json; `change` mutates the array and returns a commit message.
    // Retries once if someone else changed the file in between.
    async updateManifest(change) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const { items, sha } = await this.getManifest();
        const message = change(items);
        try {
          await this.putFile('gallery.json', utf8ToBase64(JSON.stringify(items, null, 2) + '\n'), message, sha);
          return items;
        } catch (err) {
          if (attempt === 0 && (err.status === 409 || err.status === 422)) continue;
          throw err;
        }
      }
    },

    async uploadImage(id, p) {
      const path = `images/${id}.${p.ext}`;
      await this.putFile(path, await blobToBase64(p.blob), `Add image ${path}`);
      return path;
    },
  };

  function friendlyError(err) {
    if (err.status === 401) return 'The access token was rejected. Check it in the settings above.';
    if (err.status === 403) return 'The token does not have permission to write to this repository (needs Contents: Read and write).';
    if (err.status === 404) return 'Repository, branch or file not found. Check the settings above.';
    return err.message || 'Something went wrong.';
  }

  // ---------- Painting list (manage) ----------
  let currentItems = [];

  async function fetchItems() {
    if (connected()) {
      try { return (await GitHubStore.getManifest()).items; } catch (err) { console.warn(err); }
    }
    const res = await fetch(`gallery.json?v=${Date.now()}`);
    return res.ok ? res.json() : [];
  }

  function renderList(items) {
    currentItems = items;
    const list = $('manage-list');
    list.textContent = '';
    items.slice().reverse().forEach((art) => {
      const li = document.createElement('li');
      const img = document.createElement('img');
      img.src = art.src;
      img.alt = '';
      img.loading = 'lazy';
      const text = document.createElement('div');
      const t = document.createElement('div');
      t.className = 't';
      t.textContent = art.title || 'Untitled';
      const s = document.createElement('div');
      s.className = 's';
      s.textContent = [art.year, art.medium, art.dimensions].filter(Boolean).join(' · ') || 'No details yet';
      text.append(t, s);
      const btns = document.createElement('div');
      btns.className = 'btns';
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'btn secondary btn-sm';
      edit.textContent = 'Edit';
      edit.addEventListener('click', () => startEdit(art));
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn secondary btn-sm';
      del.textContent = 'Remove';
      del.addEventListener('click', () => removeArt(art, del));
      btns.append(edit, del);
      li.append(img, text, btns);
      list.append(li);
    });
    if (!items.length) setMsg($('manage-msg'), 'No paintings yet.', 'info');
  }

  async function refreshList() {
    try { renderList(await fetchItems()); } catch (err) { setMsg($('manage-msg'), friendlyError(err), 'err'); }
  }

  // ---------- Edit mode ----------
  let editing = null;

  function startEdit(art) {
    editing = art;
    clearPrepared();
    $('image').value = '';
    $('title').value = art.title || '';
    $('year').value = art.year || '';
    $('medium').value = art.medium || '';
    $('dimensions').value = art.dimensions || '';
    $('description').value = art.description || '';
    showPreview(art.src);
    $('editor-title').textContent = `Edit “${art.title || 'Untitled'}”`;
    $('publish').textContent = 'Save changes';
    $('cancel-edit').hidden = false;
    $('export').hidden = true;
    $('editor-panel').classList.add('is-editing');
    setMsg($('upload-msg'), '', 'info');
    $('editor-panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('title').focus({ preventScroll: true });
  }

  function endEdit() {
    editing = null;
    clearPrepared();
    $('upload-form').reset();
    showPreview(null);
    $('editor-title').textContent = 'Add a new painting';
    $('publish').textContent = 'Publish to gallery';
    $('cancel-edit').hidden = true;
    $('export').hidden = false;
    $('editor-panel').classList.remove('is-editing');
  }
  $('cancel-edit').addEventListener('click', () => { endEdit(); setMsg($('upload-msg'), '', 'info'); });

  function requireConnection(msgEl) {
    if (connected()) return true;
    $('settings-panel').open = true;
    setMsg(msgEl, 'Fill in and save the GitHub connection settings first.', 'err');
    return false;
  }

  // ---------- Publish / save ----------
  $('upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('upload-msg');
    const fields = readFields();
    if (!fields.title) return setMsg(msg, 'Add a title.', 'err');
    if (!editing && !prepared) return setMsg(msg, 'Choose an image first.', 'err');
    if (!requireConnection(msg)) return;

    const btn = $('publish');
    btn.disabled = true;
    try {
      if (editing) {
        const id = editing.id;
        let imageChange = null;
        if (prepared) {
          setMsg(msg, 'Uploading new image…', 'info');
          const src = await GitHubStore.uploadImage(`${slugify(fields.title)}-${Date.now().toString(36)}`, prepared);
          imageChange = { src, width: prepared.width, height: prepared.height };
        }
        setMsg(msg, 'Saving changes…', 'info');
        const items = await GitHubStore.updateManifest((list) => {
          const entry = list.find((a) => a.id === id);
          if (!entry) throw new Error('That painting is no longer in the gallery (it may have been removed).');
          Object.assign(entry, fields, imageChange || {});
          return `Update "${fields.title}"`;
        });
        endEdit();
        renderList(items);
        setMsg(msg, `Saved “${fields.title}”. The site updates in a minute or two.`, 'ok');
      } else {
        const id = `${slugify(fields.title)}-${Date.now().toString(36)}`;
        setMsg(msg, 'Uploading image…', 'info');
        const src = await GitHubStore.uploadImage(id, prepared);
        setMsg(msg, 'Updating gallery…', 'info');
        const items = await GitHubStore.updateManifest((list) => {
          list.push({ id, src, width: prepared.width, height: prepared.height, ...fields });
          return `Add "${fields.title}" to gallery`;
        });
        endEdit();
        renderList(items);
        setMsg(msg, `“${fields.title}” was published. It will appear on the site in a minute or two.`, 'ok');
      }
    } catch (err) {
      console.error(err);
      setMsg(msg, friendlyError(err), 'err');
    } finally {
      btn.disabled = false;
    }
  });

  // ---------- Remove ----------
  async function removeArt(art, btn) {
    const msg = $('manage-msg');
    if (!requireConnection(msg)) return;
    if (!confirm(`Remove “${art.title || 'Untitled'}” from the gallery?`)) return;
    btn.disabled = true;
    try {
      setMsg(msg, 'Removing…', 'info');
      const items = await GitHubStore.updateManifest((list) => {
        const i = list.findIndex((a) => a.id === art.id);
        if (i !== -1) list.splice(i, 1);
        return `Remove "${art.title}" from gallery`;
      });
      if (editing && editing.id === art.id) endEdit();
      renderList(items);
      // Best effort: delete the image file too, unless another entry still uses it.
      if (art.src && art.src.startsWith('images/') && !items.some((a) => a.src === art.src)) {
        try { await GitHubStore.deleteFile(art.src, `Delete image ${art.src}`); } catch (err) { console.warn('Image not deleted', err); }
      }
      setMsg(msg, `Removed “${art.title}”. The site updates in a minute or two.`, 'ok');
    } catch (err) {
      console.error(err);
      setMsg(msg, friendlyError(err), 'err');
      btn.disabled = false;
    }
  }

  // ---------- Offline fallback: download files to add manually ----------
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  $('export').addEventListener('click', async () => {
    const msg = $('upload-msg');
    const fields = readFields();
    if (!prepared) return setMsg(msg, 'Choose an image first.', 'err');
    if (!fields.title) return setMsg(msg, 'Add a title first.', 'err');
    try {
      const id = `${slugify(fields.title)}-${Date.now().toString(36)}`;
      const fileName = `${id}.${prepared.ext}`;
      const res = await fetch(`gallery.json?v=${Date.now()}`);
      const items = res.ok ? await res.json() : [];
      items.push({ id, src: `images/${fileName}`, width: prepared.width, height: prepared.height, ...fields });
      download(prepared.blob, fileName);
      download(new Blob([JSON.stringify(items, null, 2) + '\n'], { type: 'application/json' }), 'gallery.json');
      setMsg(msg, `Downloaded ${fileName} and gallery.json. Put the image in the images/ folder and replace gallery.json with the new one.`, 'ok');
    } catch (err) {
      setMsg(msg, err.message, 'err');
    }
  });

  refreshList();
})();
