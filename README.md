# Hot Lunch website

A plain HTML, CSS and JavaScript site. There is nothing to install or build: open `index.html` in a browser.

| To change | Edit |
| --- | --- |
| Product names, prices, order, colors | `products.js` |
| Header text, quote form questions | `index.html` |
| How the quote form behaves | `quote.js` |
| Fonts, colors, spacing (branding) | the top of `style.css` |
| Product photos | `images/<product>/<color>.webp` |

`tools/prepare_images.py` made the web photos and `products.js` from the Color Options folder. Run it again only when the photos change.

## Quote form

The form only works when the site is hosted on Netlify, which receives the answers and the logo file.

1. In Netlify, import this repository. Leave the build settings as they are.
2. Under **Forms**, turn on form detection, then deploy the site again.
3. Add an email notification for form submissions, so each request reaches your inbox.

Each request can be up to 8 MB, so the form limits logos to 7 MB.

The Geist fonts are under the SIL Open Font License (`fonts/LICENSE`).
