# Free Subtitle Maker

Free, browser-only subtitle generator and editor (Whisper AI via transformers.js). Static site: no server, no database.

## Files
index.html (editor + landing page), about.html, privacy.html, terms.html, contact.html,
site.css, logo.svg, favicon.svg, og-image.png, robots.txt, sitemap.xml, ads.txt

## Before going live (find and replace in all files)
1. Site URL is `https://freesubtitlemaker.com` (custom domain via the CNAME file and GitHub Pages).
2. `contact@freesubtitlemaker.com` works only after the domain and email forwarding are set up.
3. AdSense publisher ID ca-pub-5569513112441496 is set (head script on every page, ads.txt). For manual ad units, put the slot IDs into data-slot of the .ad boxes in index.html.
   `pub-XXXXXXXXXXXXXXXX` in ads.txt, and the ad slot IDs `1111111111` / `2222222222` in index.html.
   Ads only load when a real ID is set; until then a dashed "Ad space" box shows.

## Hosting (free)
GitHub Pages or Netlify/Cloudflare Pages. Point your domain's DNS there, then submit sitemap.xml in Google Search Console.

## Free plan limit
Videos up to 1 h 30 min (constant `LIMIT` in index.html, in seconds).
