# Bridge The Gap website

Hand-written HTML, CSS and JavaScript. No frameworks, no build step. The main page makes no external requests; only the login test pages talk to Supabase.

```
index.html          the whole page
assets/styles.css   all styling
assets/main.js      interactions (scroll effects, pricing toggle, menu, form)
web-design-boca-raton/, data-dashboards/, market-research/  service pages
assets/services-menu.js  the Services dropdown in the top bar
assets/pages.css    extra styling for the service pages
assets/favicon.svg  icon
CNAME               custom domain for GitHub Pages
robots.txt, sitemap.xml
404.html            custom "page not found" page
assets/og-image.png link-preview image (1200x630)
assets/supabase-client.js  Supabase address and public key (login test pages only)
assets/vendor/      Supabase's browser library, unmodified (v2.121.0, MIT)
login-test/         login test, linked from the menu: login, customer, employee, and account pages
supabase/migrations every database change, in order
```

Preview locally: open `index.html` in a browser, or run `python3 -m http.server` here.

## Supabase

The publishable key is meant to be public. Never commit the secret key or the database password: this repo is public. Database changes go in `supabase/migrations`, named with the version Supabase records.

## Before launch

- **Contact email:** set `CONTACT_EMAIL` at the top of `assets/main.js`. Until then the form only says "this is a preview".
- **Domain:** bridgethegapweb.com (registered on Cloudflare). The `CNAME` file tells GitHub Pages to serve it; the canonical link, `og:url`, `robots.txt` and `sitemap.xml` all use it.
- **Prices:** live in `index.html` (pricing section). Keep them in sync with the pricing guide and `pricing-notes.md`.
