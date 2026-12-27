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

## Publish setup (one time)

1. Create a public GitHub repo named `blog` and push this repo to it.
2. Repo Settings -> Pages -> Source: **GitHub Actions**.
3. Site appears at https://bashrc-real2.github.io/blog/
4. Optional comments: enable Discussions, configure https://giscus.app,
   fill the `giscus_*` fields in `config.toml`.
5. Optional custom domain later: add it in Pages settings + update `base_url`.
