# Phil Daly — Paintings

A one-page static portfolio site for Phil Daly: a hero, the work, an about section and a contact form. Clicking a painting flips it over to show its details, and **View full size** on the back opens it large. Paintings are added, edited and removed from a manage page (`admin.html`) in the browser, with no server needed.

## How it works

| File | Purpose |
|---|---|
| `index.html`, `gallery.js`, `styles.css` | The public site. `gallery.js` reads `gallery.json` and shows a flip card for each painting, newest first. |
| `contact.js`, `config.js` | The contact form, and the settings it sends messages with (see *Contact form* below). |
| `gallery.json` | The list of artworks with their details. This is the only "database". |
| `images/` | The artwork image files. |
| `admin.html`, `admin.js` | The manage page. It adds, edits and removes paintings by committing images and the updated `gallery.json` to GitHub. |

The site is hosted on **GitHub Pages**. An upload is just a commit to the repository, and Pages republishes the site about 1–2 minutes later.

Each entry in `gallery.json` looks like this:

```json
{
  "id": "evening-tide-m1abc",
  "src": "images/evening-tide-m1abc.jpg",
  "width": 1600,
  "height": 1200,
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

On `admin.html`, the **Your paintings** list has an **Edit** and a **Remove** button for each painting.
- **Edit** loads the painting's details into the form. You can also choose a new image to replace the photo.
- **Remove** takes the painting off the site and deletes its image file.

`width` and `height` are the image's pixel size. The manage page fills them in, and the site uses them to lay out the grid before the images load.

## Contact form

GitHub Pages only serves files and can't receive form submissions, so the form sends messages through a form service. Messages then arrive in Phil's email.

1. Create a free form at [Formspree](https://formspree.io) using Phil's email address, and copy its endpoint (it looks like `https://formspree.io/f/abcdwxyz`). Any service that accepts a JSON `POST` works the same way.
2. In `config.js`, set `contactEndpoint` to that URL. Also set `contactEmail` to Phil's address so it appears if a message fails to send.
3. Commit. The form is live once Pages updates.

Until `contactEndpoint` is set, the form opens the visitor's email app addressed to `contactEmail`. If neither is set, it says the form isn't set up yet.

The form includes a hidden "honeypot" field that catches most spam bots.

## Running locally

The gallery loads `gallery.json` with `fetch`, so it must be served over HTTP. Opening `index.html` as a file won't work.

```sh
python3 -m http.server 8000
# open http://localhost:8000
```
