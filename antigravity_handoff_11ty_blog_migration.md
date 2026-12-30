# Handoff: Migrate `blog.inexactpuzzles.com` from WordPress to 11ty + GitHub Pages

## Goal
Build a lightweight, fast, zero-bloat static blog using **11ty (Eleventy)** hosted on **GitHub Pages** to replace the existing WordPress blog at `https://blog.inexactpuzzles.com/`.

- **Staging domain:** `blog2.inexactpuzzles.com` (build and test here first)
- **Production domain:** `blog.inexactpuzzles.com` (final DNS cutover after testing)
- **Content type:** Mostly text posts and embedded crosswords (raw HTML `<iframe>` embeds, e.g., PuzzleMe).

---

## Tech Stack & Hosting
- **Generator:** `@11ty/eleventy`
- **RSS Plugin:** `@11ty/eleventy-plugin-rss`
- **Templating:** Nunjucks (`.njk`) for layouts/feeds, Markdown (`.md`) for posts.
- **Deployment:** GitHub Actions → GitHub Pages (custom subdomain).
- **Important:** Because this deploys to a custom subdomain (`blog2.inexactpuzzles.com`), do **NOT** use `--pathprefix`.

---

## Required Project Setup

### 1. Package Scripts (`package.json`)
```json
{
  "scripts": {
    "start": "npx @11ty/eleventy --serve",
    "build": "npx @11ty/eleventy"
  }
}
```

### 2. `.gitignore`
Ignore `node_modules/`, `_site/`, and any temporary WordPress export files (e.g., `*.xml`, `migrate.py` / `migrate.js` if kept around locally).

### 3. Base Layout (`src/_includes/layouts/base.njk`)
- Clean, minimal, mobile-friendly styling (lightweight CSS, no heavy frameworks).
- **Staging SEO block:** Include `<meta name="robots" content="noindex, nofollow">` while on `blog2.inexactpuzzles.com`, with a clear comment noting to remove it at production cutover.
- Use **root-relative links** (e.g., `/`, `/crosswords/`, `/blog/`, `/my-puzzle/`) rather than hardcoding `blog2.inexactpuzzles.com`.
- Simple navigation: Home, Crosswords, Blog, and links to the RSS feeds.

### 4. Collections & Separate RSS Feeds
Organize posts using frontmatter `tags` (e.g., `tags: ["crosswords"]` or `tags: ["blog"]`). Generate **three** separate RSS feeds at build time using `@11ty/eleventy-plugin-rss`:
- `/rss.xml` — all posts
- `/crosswords/rss.xml` — only posts tagged `crosswords`
- `/blog/rss.xml` — all posts *not* tagged `crosswords` (or tagged `blog`)

**RSS item requirements:**
- Set the site URL in `_data/metadata.json` (can default to `https://blog.inexactpuzzles.com` so feed `<guid>` and links are production-ready, or toggle via env var).
- Output **title, link, publication date, and a short text description/excerpt** rather than raw HTML `<iframe>` tags (most RSS readers and aggregators like *Daily Crossword Links* strip iframes anyway).

### 5. Section Index Pages
- `/` — recent posts (or all posts, newest first)
- `/crosswords/` — list of posts tagged `crosswords`
- `/blog/` — list of non-crossword blog posts

### 6. GitHub Actions Workflow (`.github/workflows/deploy-gh-pages.yml`)
Deploy `_site/` to GitHub Pages on push to `main`:

```yaml
name: Build and Deploy 11ty to GitHub Pages

on:
  push:
    branches: ["main"]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Install dependencies
        run: npm ci

      - name: Build site
        run: npm run build

      - name: Upload Pages artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./_site

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

---

## WordPress Migration Instructions (when XML export is provided)
1. Parse the WordPress export XML (`Tools → Export → All content`).
2. Convert published posts into Markdown files under `src/posts/` with clean YAML frontmatter:
   ```yaml
   ---
   title: "Post Title"
   date: 2026-01-15
   description: "Short plain-text excerpt for RSS."
   permalink: "/exact-old-wordpress-slug/"
   tags:
     - crosswords # or blog
   ---
   ```
3. **Preserve raw HTML `<iframe>` embeds** exactly as they appear in the WordPress posts so crosswords render cleanly.
4. **Preserve exact WordPress slugs** via `permalink` so existing links and RSS aggregator `<guid>` tracking remain intact.
5. Make sure the `migrate` script and raw `.xml` export are excluded from the final committed site (`.gitignore` or deleted after verifying the output).

---

## Verification Checklist for Agent
Before finishing, verify:
- [ ] `npm run build` succeeds with zero errors and outputs to `_site/`.
- [ ] `_site/rss.xml`, `_site/crosswords/rss.xml`, and `_site/blog/rss.xml` exist and contain valid XML with text excerpts (no raw `<iframe>` inside RSS descriptions).
- [ ] Sample crossword post renders its `<iframe>` cleanly at `localhost:8080`.
- [ ] No `--pathprefix` is present in `package.json` or `.github/workflows/deploy-gh-pages.yml`.
- [ ] `.github/workflows/deploy-gh-pages.yml` has `pages: write` and `id-token: write`.
- [ ] `<meta name="robots" content="noindex, nofollow">` is present in `base.njk` for the `blog2.` staging phase.

---

## Manual Steps (Handled by User Outside IDE)
1. Push repo to GitHub (`main` branch).
2. In GitHub repo **Settings → Pages**:
   - Set **Source** to **GitHub Actions**.
   - Set **Custom domain** to `blog2.inexactpuzzles.com`.
3. In Bluehost DNS for `inexactpuzzles.com`:
   - Add `CNAME` record: Host `blog2` → `YOUR-GITHUB-USERNAME.github.io` (do **not** include the repo name).
4. Once DNS propagates, enable **Enforce HTTPS** in GitHub Pages settings.
5. **At final cutover to `blog.`:**
   - Remove `<meta name="robots" content="noindex, nofollow">` from `base.njk`.
   - Update GitHub Pages **Custom domain** to `blog.inexactpuzzles.com`.
   - Update Bluehost DNS `blog` record to `CNAME` → `YOUR-GITHUB-USERNAME.github.io`.