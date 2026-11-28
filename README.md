# pTn1ne Blog

An English-language security blog and CTF writeup archive.

## Preview locally

Use Node.js 24 or later.

```sh
npm ci
npm run build
python -m http.server 8000 --directory dist
```

Open http://localhost:8000. Re-run the build after editing a post.

## Write a post

Create a file such as `posts/my-ctf-notes.md`. Use lowercase letters, digits, and hyphens in the filename. The filename becomes the post URL.

```markdown
---
title: "My CTF notes"
date: "2026-11-28"
type: Writeup
tags: [Forensics, CTF]
description: "A brief description shown on the home page."
---

## Overview

Write the post here in Markdown.
```

Use `Blog` or `Writeup` for the type. Put screenshots in `assets/` and use `../../assets/filename.png` in the post. Edit `site.json` to change the site name, author, profile URL, or description. Replace `favicon.jpg` to change the browser tab icon.

## Publish

Push this directory as the root of a repository named `<username>.github.io` on a branch named `main`. In the repository, go to **Settings → Pages → Source** and select **GitHub Actions**. Run **Deploy Hex Notes to GitHub Pages** from the Actions tab for the initial deployment if needed. Later pushes to `main` publish automatically.

Use a separate repository for this blog. From the blog directory, add the URL of your empty GitHub repository as the Git remote and push:

```sh
git init -b main
git add .
git commit -m "Create security blog"
git remote add origin https://github.com/USERNAME/USERNAME.github.io.git
git push -u origin main
```
