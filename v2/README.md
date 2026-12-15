# V2 review preview

V1 remains at the repository root. Once this additive PR is merged and GitHub Pages deploys main, V2 is at /philsgallery/v2/ and the studio preview is at /philsgallery/v2/admin.html. A feature branch by itself is not a Pages deployment.

V2 reads the existing gallery.json and images without modifying them. metadata.json stores only optional V2 fields keyed by existing artwork ID. Missing availability means unknown, not available. Do not enter invented prices or collections. The preview is noindex, not private. The studio editor stores non-secret metadata drafts locally and exports JSON; it cannot publish or change artwork. Existing V1 admin is unchanged, including its token handling and deletion risks.

## Review checklist
- Compare V1 and V2 on desktop and iPhone Safari.
- Verify every painting opens, arrow keys and swipe navigation work, zoom and close work, flip cards and deep links work.
- Confirm title, attribution, metadata, colour and crop with Phil.
- Try enquiry prefilling; sending is disabled until root config has a contact endpoint or email. Test actual delivery separately.
- Edit metadata in studio preview, export, review and commit only to v2/metadata.json.
- No indexing until approved.

## Remaining work before promotion
- Configure contact delivery with Phil's consent; add privacy notice and spam protection.
- Replace V1 token-based admin with authenticated backend, atomic publishing and protected assets; enforce raster upload limits and cleanup.
- Generate real responsive image variants (gallery supports optional thumbnail and mediumImage paths, but no variants generated yet); verify widths and benchmark Lighthouse.
- Add static artwork pages, structured data, sitemap, verified exhibition/commission content, accessibility and browser tests, deployment checks, analytics only if approved.
- Review restored V1 masonry layout and flip animation, test focus and gestures, consider true pinch zoom.
- Keep V1 unchanged until Phil approves migration.

Public V2 uses a dedicated stylesheet based on V1's visual design; studio styles remain isolated. The preview links are in the footer.
