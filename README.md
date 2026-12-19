# Bridge The Gap website

Hand-written HTML, CSS and JavaScript. No frameworks, no build step, no external requests.

```
index.html          the whole page
assets/styles.css   all styling
assets/main.js      interactions (scroll effects, pricing toggle, menu, form)
assets/favicon.svg  icon
```

Preview locally: open `index.html` in a browser, or run `python3 -m http.server` here.

## Before launch

- **Contact email:** set `CONTACT_EMAIL` at the top of `assets/main.js`. Until then the form only says "this is a preview".
- **Domain:** none is hard-coded. Once chosen, add a canonical URL, an absolute `og:image` and a sitemap.
- **Prices:** live in `index.html` (pricing section). Keep them in sync with the pricing guide and `pricing-notes.md`.
- **Founding client offer:** remove the line under the pricing cards once three founding clients have signed.
