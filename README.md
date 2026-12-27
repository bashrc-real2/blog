# Full Sentences

A git-backed personal blog. Markdown in, static site out.

**Stack:** [Zola](https://www.getzola.org/) (single Rust binary, no node_modules)
deployed to GitHub Pages by GitHub Actions on every push to `main`.
RSS/Atom, tags, search index, syntax highlighting, dark mode. No database,
no CMS lock-in: the repo *is* the blog.

## Write

```sh
cp drafts/TEMPLATE.md content/posts/my-post.md   # draft = true while writing
zola serve --drafts                               # local preview
# flip draft = false, commit, push -> GitHub Actions deploys
```

## Deploy

Live at https://bashrc-real2.github.io/blog/ — every push to `main` builds
with Zola and deploys via GitHub Actions (`.github/workflows/pages.yml`),
with Pages source set to **GitHub Actions**.

Optional later: comments via Discussions + https://giscus.app (fill the
`giscus_*` fields in `config.toml`), or a custom domain (Pages settings +
update `base_url`).
