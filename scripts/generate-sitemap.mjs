import { readFileSync, writeFileSync } from 'node:fs';

const SITE_URL = 'https://basketballdynasty.com';

const pages = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/start', changefreq: 'monthly', priority: '0.9' },
  { path: '/guide', changefreq: 'monthly', priority: '0.85' },
  { path: '/compare', changefreq: 'monthly', priority: '0.85' },
  { path: '/mock-draft-simulator', changefreq: 'weekly', priority: '0.9' },
  { path: '/draft-lottery-simulator', changefreq: 'weekly', priority: '0.9' },
  { path: '/82-0-challenge', changefreq: 'daily', priority: '0.9' },
  { path: '/luxury-tax-calculator', changefreq: 'monthly', priority: '0.9' },
  { path: '/max-contract-calculator', changefreq: 'monthly', priority: '0.9' },
];

const lastmod = new Date().toISOString().slice(0, 10);

function loc(path) {
  return path === '/' ? `${SITE_URL}/` : `${SITE_URL}${path}`;
}

// The static guide articles (public/<slug>/index.html), at the URLs that answer 200.
const articles = JSON.parse(readFileSync('public/static-content-manifest.json', 'utf8'));
for (const article of articles) {
  pages.push({
    path: article.url ? article.url.replace(SITE_URL, '') : `${article.slug}/`,
    changefreq: 'monthly',
    priority: '0.7',
    lastmod: article.lastmod,
  });
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(
    (page) => `  <url>
    <loc>${loc(page.path)}</loc>
    <lastmod>${page.lastmod ?? lastmod}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;

writeFileSync('public/sitemap.xml', `${xml}\n`);
console.log(`Generated public/sitemap.xml (${pages.length} URLs)`);
