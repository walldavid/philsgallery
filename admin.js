// Upload page: resizes the image in the browser, then commits it and an updated
// gallery.json to the GitHub repo that hosts the site (GitHub Pages).
// The upload layer is isolated in `GitHubStore` so it can be swapped for another backend.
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
  });

  $('forget').addEventListener('click', () => {
    settings.token = '';
    $('token').value = '';
    saveSettings(settings);
    setMsg($('settings-msg'), 'Token removed from this browser.', 'ok');
  });

  // ---------- Image handling ----------
  let prepared = null; // { blob, ext, previewUrl }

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
    // Keep vector/animated formats untouched.
    if (file.type === 'image/svg+xml') return { blob: file, ext: 'svg' };
    if (file.type === 'image/gif') return { blob: file, ext: 'gif' };

    const img = await loadImage(file);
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
    return { blob, ext: 'jpg' };
  }

  $('image').addEventListener('change', async () => {
    const file = $('image').files[0];
    const preview = $('preview');
    preview.textContent = '';
    if (prepared && prepared.previewUrl) URL.revokeObjectURL(prepared.previewUrl);
    prepared = null;
    if (!file) return;
    try {
      prepared = await prepareImage(file);
      prepared.previewUrl = URL.createObjectURL(prepared.blob);
      const img = document.createElement('img');
      img.src = prepared.previewUrl;
      img.alt = 'Preview';
      preview.append(img);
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

  function readEntry(id, src) {
    return {
      id,
      src,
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

    async getManifest() {
      const data = await this.request(`gallery.json?ref=${encodeURIComponent(settings.branch)}`);
      return { items: JSON.parse(base64ToUtf8(data.content)), sha: data.sha };
    },

    async addArtwork(imagePath, imageBase64, buildEntry) {
      await this.putFile(imagePath, imageBase64, `Add image ${imagePath}`);
      // Read-modify-write the manifest; retry once if it changed underneath us.
      for (let attempt = 0; attempt < 2; attempt++) {
        const { items, sha } = await this.getManifest();
        const entry = buildEntry();
        items.push(entry);
        try {
          await this.putFile('gallery.json', utf8ToBase64(JSON.stringify(items, null, 2) + '\n'), `Add "${entry.title}" to gallery`, sha);
          return entry;
        } catch (err) {
          if (attempt === 0 && (err.status === 409 || err.status === 422)) continue;
          throw err;
        }
      }
    },
  };

  function friendlyError(err) {
    if (err.status === 401) return 'The access token was rejected. Check it in the settings above.';
    if (err.status === 403) return 'The token does not have permission to write to this repository (needs Contents: Read and write).';
    if (err.status === 404) return 'Repository, branch or gallery.json not found. Check the settings above.';
    return err.message || 'Something went wrong.';
  }

  // ---------- Publish ----------
  $('upload-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('upload-msg');
    if (!prepared) return setMsg(msg, 'Choose an image first.', 'err');
    if (!settings.owner || !settings.repo || !settings.token) {
      $('settings-panel').open = true;
      return setMsg(msg, 'Fill in and save the GitHub connection settings first.', 'err');
    }

    const btn = $('publish');
    btn.disabled = true;
    try {
      const id = `${slugify($('title').value)}-${Date.now().toString(36)}`;
      const imagePath = `images/${id}.${prepared.ext}`;
      setMsg(msg, 'Uploading image…', 'info');
      const base64 = await blobToBase64(prepared.blob);
      const entry = await GitHubStore.addArtwork(imagePath, base64, () => {
        setMsg(msg, 'Updating gallery…', 'info');
        return readEntry(id, imagePath);
      });
      setMsg(msg, `“${entry.title}” was published. It will appear on the site in a minute or two while GitHub Pages updates.`, 'ok');
      $('upload-form').reset();
      $('preview').textContent = '';
      prepared = null;
    } catch (err) {
      console.error(err);
      setMsg(msg, friendlyError(err), 'err');
    } finally {
      btn.disabled = false;
    }
  });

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
    if (!prepared) return setMsg(msg, 'Choose an image first.', 'err');
    if (!$('title').value.trim()) return setMsg(msg, 'Add a title first.', 'err');
    try {
      const id = `${slugify($('title').value)}-${Date.now().toString(36)}`;
      const fileName = `${id}.${prepared.ext}`;
      const res = await fetch(`gallery.json?v=${Date.now()}`);
      const items = res.ok ? await res.json() : [];
      items.push(readEntry(id, `images/${fileName}`));
      download(prepared.blob, fileName);
      download(new Blob([JSON.stringify(items, null, 2) + '\n'], { type: 'application/json' }), 'gallery.json');
      setMsg(msg, `Downloaded ${fileName} and gallery.json. Put the image in the images/ folder and replace gallery.json with the new one.`, 'ok');
    } catch (err) {
      setMsg(msg, err.message, 'err');
    }
  });
})();
