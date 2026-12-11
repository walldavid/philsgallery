# Phil's Gallery

A static portfolio site. Clicking a piece flips it over to show its details. New pieces are added from an upload page (`admin.html`) in the browser, with no server needed.

## How it works

| File | Purpose |
|---|---|
| `index.html`, `gallery.js`, `styles.css` | The public gallery. It reads `gallery.json` and shows a flip card for each piece, newest first. |
| `gallery.json` | The list of artworks with their details. This is the only "database". |
| `images/` | The artwork image files. |
| `admin.html`, `admin.js` | The upload page. It resizes the photo in the browser, then commits the image and the updated `gallery.json` to GitHub. |

The site is hosted on **GitHub Pages**. An upload is just a commit to the repository, and Pages republishes the site about 1–2 minutes later.

Each entry in `gallery.json` looks like this:

```json
{
  "id": "evening-tide-m1abc",
  "src": "images/evening-tide-m1abc.jpg",
  "title": "Evening Tide",
  "year": "2025",
  "medium": "Oil on canvas",
  "dimensions": "80 × 100 cm",
  "description": "Free text, line breaks are kept."
}
```

## One-time setup

1. **Create a GitHub repository** (for example `philsgallery`) and push these files to its `main` branch.
   The repository must be **public** on a free GitHub account, because Pages isn't available for private repos on the free plan.
2. **Turn on Pages:** go to the repo's *Settings → Pages → Build and deployment*, choose *Deploy from a branch*, then *main* / *(root)*. The site will be at `https://<username>.github.io/philsgallery/`.
3. **Create an access token for uploads:** go to GitHub *Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token*.
   - **Repository access:** *Only select repositories*, then pick this repo.
   - **Permissions → Repository permissions → Contents:** *Read and write*.
   - Pick an expiry date, generate the token and copy it.
4. On the artist's computer or phone, open `https://<username>.github.io/philsgallery/admin.html`, expand **GitHub connection settings**, paste the token, check the username and repo (they are filled in automatically on github.io), and click **Save settings**.

The token is stored only in that browser's local storage. It is never written into the site. `admin.html` is public but does nothing without a token. Anyone who has the token can change the repo, so treat it like a password, and use **Forget token** on shared computers.

## Adding a new piece

1. Open `admin.html`.
2. Choose the image. Photos are resized to 2000px on the long edge and saved as JPEG, so they're fine to upload straight from a phone.
3. Fill in the title, year, medium, size and description.
4. Click **Publish to gallery**. The piece appears on the site within a minute or two.

**Download files instead** is an alternative that needs no GitHub connection. It downloads the resized image and an updated `gallery.json`, which you then put into the repo by hand.

## Editing or removing a piece

There's no edit page yet. To fix a typo or remove a piece, edit `gallery.json` directly on github.com (click the file, then the pencil icon) and commit. Delete the image from `images/` too if you're removing it.

## Running locally

The gallery loads `gallery.json` with `fetch`, so it must be served over HTTP. Opening `index.html` as a file won't work.

```sh
python3 -m http.server 8000
# open http://localhost:8000
```
