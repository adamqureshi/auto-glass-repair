# auto-glass-mvp

Mobile-first demo: **Auto Glass Quote / Estimate Tool** for **Impex Auto Glass**.

- ✅ No build step (plain HTML/CSS/JS)
- ✅ Multi-step intake with progress indicator
- ✅ “Save for later” (localStorage) + optional share-link restore
- ✅ Tiny helper chat bubble (“Auto Glass AI”) — rule-based demo

> **Demo-only disclaimer:** Estimate pricing is placeholder logic for showing UX flow. In a real project, pricing should be driven by your actual pricing rules, part availability, and technician review.

## Files

- `index.html` — Landing + wizard container + chat bubble
- `styles.css` — Mobile-first styles (light gray background, high contrast)
- `app.js` — Wizard steps, save/restore, estimate logic (demo), chat logic

## Run locally

Just open `index.html`:

- macOS: double-click, or `open index.html`
- Windows: double-click, or “Open with” your browser

## Deploy on GitHub Pages

1. Create a new repo named `auto-glass-mvp`
2. Upload these files to the repo root
3. In GitHub: **Settings → Pages**
4. Source: **Deploy from a branch**
5. Branch: `main` and folder `/ (root)`
6. Save — after it publishes, your demo will be live.

## Customizing the demo quickly

- **Business name + H1**: edit in `index.html` inside the `.hero__title`
- **Steps / wording**: update the `steps` array inside `app.js`
- **Estimate math (demo)**: adjust `buildEstimate()` inside `app.js`
- **Colors**: change CSS vars in `styles.css` (`--bg`, `--brand`, etc.)

## Privacy note (important)

This demo does **not** send data anywhere. It stores progress:

- On-device in `localStorage`
- Optionally inside a shareable link (URL hash). **That link contains the user’s answers**, so treat it like sensitive info.

