import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import MarkdownIt from 'markdown-it';
import matter from 'gray-matter';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const revision = async (path) => createHash('sha256').update(await read(path)).digest('hex').slice(0, 10);
const [styleRevision, homeRevision] = await Promise.all([revision('assets/style.css'), revision('assets/home.js')]);
const root = new URL('dist/', import.meta.url);
const site = JSON.parse(await read('site.json'));
const markdown = new MarkdownIt({ linkify: true });
const namedEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => namedEntities[char]);
const labels = { Blog: 'Blog', Writeup: 'Writeups' };
const formatDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

const posts = [];
for (const file of await readdir(new URL('posts/', import.meta.url))) {
  if (!file.endsWith('.md')) continue;
  const slug = file.slice(0, -3);
  const { data, content } = matter(await read('posts/' + file));
  const { title, date, type, tags, description } = data;
  const parsedDate = new Date(date);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
      ![title, description].every((value) => typeof value === 'string' && value.trim()) ||
      typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date ||
      !Object.hasOwn(labels, type) || !Array.isArray(tags) ||
      !tags.every((tag) => typeof tag === 'string' && tag.trim())) {
    throw new Error(file + ' has invalid metadata. See the post template in README.md.');
  }
  posts.push({ slug, title, date, type, tags, description, content });
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));

function layout({ title, description, body, base = './' }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0c1014">
  <meta name="description" content="${escape(description)}">
  <title>${escape(title)}</title>
  <script>
    const themeKey = 'ptn1ne-theme';
    const page = document.documentElement;
    const themeColor = document.querySelector('meta[name="theme-color"]');

    function savedTheme() {
      try {
        return localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark';
      } catch {
        return 'dark';
      }
    }

    function applyTheme(theme) {
      page.dataset.theme = theme;
      themeColor.content = theme === 'light' ? '#f7faf9' : '#0c1014';
      const button = document.querySelector('#theme-toggle');
      if (button) {
        button.setAttribute('aria-checked', String(theme === 'dark'));
        button.title = theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
      }
    }

    applyTheme(savedTheme());
    document.addEventListener('DOMContentLoaded', () => {
      const button = document.querySelector('#theme-toggle');
      applyTheme(page.dataset.theme);
      button.hidden = false;
      button.addEventListener('click', () => {
        const theme = page.dataset.theme === 'light' ? 'dark' : 'light';
        applyTheme(theme);
        try {
          localStorage.setItem(themeKey, theme);
        } catch {
          // Switching still works when storage is unavailable.
        }
      });
    });
    addEventListener('pageshow', (event) => {
      if (event.persisted) applyTheme(savedTheme());
    });
    addEventListener('storage', (event) => {
      if (event.key === themeKey || event.key === null) applyTheme(savedTheme());
    });
  </script>
  <link rel="stylesheet" href="${base}assets/style.css?v=${styleRevision}">
  <link rel="icon" type="image/svg+xml" href="${base}favicon.svg">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="top">
    <div class="wrap top-inner">
      <a href="${base}" class="brand">${escape(site.name)}</a>
      <nav aria-label="Main navigation">
        <a href="${base}#posts">Archive</a>
        <a href="${base}#about">About</a>
        <a href="${escape(site.github)}">GitHub</a>
        <button class="theme-toggle" id="theme-toggle" type="button" role="switch" aria-label="Dark mode" aria-checked="true" hidden>
          <svg class="theme-moon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20.9 13.4A9 9 0 1 1 10.6 3.1a7.2 7.2 0 0 0 10.3 10.3Z"></path>
          </svg>
          <svg class="theme-sun" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"></path>
          </svg>
          <span class="theme-thumb" aria-hidden="true"></span>
        </button>
      </nav>
    </div>
  </header>
  ${body}
  <footer class="wrap bottom"><span>Written by <a href="${escape(site.github)}">${escape(site.author)}</a></span></footer>
</body>
</html>
`;
}

function meta(post) {
  return `<div class="meta"><span class="type">${post.type}</span><time datetime="${post.date}">${formatDate.format(new Date(post.date))}</time></div>`;
}

function tags(post) {
  return `<ul class="tags" aria-label="Topics">${post.tags.map((tag) => `<li>${escape(tag)}</li>`).join('')}</ul>`;
}

const archive = posts.map((post) => `
  <article class="post-entry" data-entry="${post.type}">
    ${meta(post)}
    <h3><a href="./posts/${post.slug}/">${escape(post.title)}</a></h3>
    <p>${escape(post.description)}</p>
    ${tags(post)}
  </article>`).join('');

const home = layout({
  title: site.author,
  description: site.description,
  body: `<main id="main" class="wrap">
    <section class="hero" aria-labelledby="hero-title">
      <h1 id="hero-title">${escape(site.name)}</h1>
      <p class="intro">${escape(site.description)}</p>
    </section>
    <section class="archive" id="posts" aria-labelledby="archive-title">
      <div class="section-header">
        <h2 id="archive-title">The archive</h2>
        <div class="filters" role="group" aria-label="Filter posts" hidden>
          <button type="button" data-filter="all" aria-pressed="true">All posts</button>
          <button type="button" data-filter="blog" aria-pressed="false">Blog</button>
          <button type="button" data-filter="writeup" aria-pressed="false">Writeups</button>
        </div>
      </div>
      <p class="sr-only" id="result-count" role="status"></p>
      <div class="post-list">${archive}</div>
      <p class="empty" ${posts.length ? 'hidden' : ''}>No posts in this category yet.</p>
    </section>
    <section class="about" id="about" aria-labelledby="about-title">
      <h2 id="about-title">About</h2>
      <div class="about-profile">
        <img class="avatar" src="./favicon.jpg" width="72" height="72" alt="" decoding="async">
        <p>I’m ${escape(site.author)}. This is where I keep track of what I learn while inspecting binaries, investigating files, and solving CTF challenges.</p>
      </div>
    </section>
  </main>
  <script type="module" src="./assets/home.js?v=${homeRevision}"></script>`
});

await rm(root, { recursive: true, force: true });
await mkdir(root, { recursive: true });
await cp(new URL('assets/', import.meta.url), new URL('assets/', root), { recursive: true });
const portrait = await readFile(new URL('favicon.jpg', import.meta.url));
await writeFile(new URL('favicon.jpg', root), portrait);
await writeFile(new URL('favicon.svg', root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs><clipPath id="circle"><circle cx="32" cy="32" r="32"/></clipPath></defs>
  <image width="64" height="64" preserveAspectRatio="xMidYMid slice" clip-path="url(#circle)" href="data:image/jpeg;base64,${portrait.toString('base64')}"/>
</svg>`);
await writeFile(new URL('index.html', root), home);

for (const post of posts) {
  const folder = new URL('posts/' + post.slug + '/', root);
  await mkdir(folder, { recursive: true });
  await writeFile(new URL('index.html', folder), layout({
    title: post.title + ' | ' + site.author,
    description: post.description,
    base: '../../',
    body: `<main id="main" class="wrap article-shell">
      <a class="back" href="../../#posts">Back to the archive</a>
      <article class="article">
        <header>${meta(post)}<h1>${escape(post.title)}</h1><p class="intro">${escape(post.description)}</p>${tags(post)}</header>
        <div class="prose">${markdown.render(post.content)}</div>
      </article>
    </main>`
  }));
}
console.log(`Built ${posts.length} posts in dist/.`);
