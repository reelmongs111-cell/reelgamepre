import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {
  COMPARISON_ROWS,
  EDITORIAL_META,
  GAMES_DATA,
  GLOBAL_FAQS,
  HERO_MEDIA,
  HISTORY_TIMELINE,
  LEGAL_DOSSIERS,
} from './src/data/reelArchiveData.ts';
import {
  generateRobotsTxt,
  generateRssXml,
  generateSitemapXml,
} from './src/utils/feedGenerator.ts';
import {buildRouteSeo, getInfoPageMeta, isKnownRoute} from './src/utils/seo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_CANONICAL_ORIGIN = 'https://reelmongs.top';
const VALID_HOST_REGEX = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/;

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSafeEnvSiteUrl(): string | null {
  const raw =
    process.env.SITE_URL ||
    process.env.PUBLIC_SITE_URL ||
    process.env.CANONICAL_URL ||
    '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || trimmed === 'MY_APP_URL') return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    return null;
  }
  return null;
}

function getBaseOrigin(req: express.Request): string {
  const envSiteUrl = getSafeEnvSiteUrl();
  if (envSiteUrl) {
    return envSiteUrl;
  }

  const rawForwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  const proto = rawForwardedProto === 'http' || rawForwardedProto === 'https'
    ? rawForwardedProto
    : req.protocol === 'http' || req.protocol === 'https'
      ? req.protocol
      : 'https';

  const rawForwardedHost = (req.headers['x-forwarded-host'] as string | undefined)
    ?.split(',')[0]
    ?.trim();
  const rawHost = rawForwardedHost || req.get('host') || '';

  if (rawHost && VALID_HOST_REGEX.test(rawHost)) {
    const hostnameOnly = rawHost.split(':')[0].toLowerCase();
    if (hostnameOnly === 'localhost' || hostnameOnly === '127.0.0.1') {
      return `${proto}://${rawHost}`;
    }
    if (hostnameOnly.startsWith('ais-dev-')) {
      return `https://${rawHost}`;
    }
    if (hostnameOnly === 'www.reelmongs.top') {
      return 'https://www.reelmongs.top';
    }
    if (hostnameOnly.startsWith('ais-pre-') || hostnameOnly === 'reelmongs.top') {
      return DEFAULT_CANONICAL_ORIGIN;
    }
    return `${proto}://${rawHost}`;
  }

  return DEFAULT_CANONICAL_ORIGIN;
}

function renderSeoHeadTags(pathname: string, origin: string): {
  title: string;
  description: string;
  robots: string;
  isNotFound: boolean;
  tags: string;
} {
  const seo = buildRouteSeo(pathname, origin);
  const canonicalUrl = `${origin}${seo.canonicalPath === '/' ? '/' : seo.canonicalPath}`;
  const ogImageUrl = `${origin}${seo.image}`;
  const jsonLdScripts = seo.jsonLd
    .map(
      (schema) =>
        `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`,
    )
    .join('\n    ');

  const naverToken = (process.env.NAVER_SITE_VERIFICATION || '').trim();
  const naverMeta = naverToken
    ? `<meta name="naver-site-verification" content="${escapeHtml(naverToken)}" />`
    : '';

  const tagsList = [
    naverMeta,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `<meta name="keywords" content="${escapeHtml(seo.keywords.join(', '))}" />`,
    `<meta property="og:type" content="${seo.ogType}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}" />`,
    `<meta property="og:image:alt" content="${escapeHtml(seo.imageAlt)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}" />`,
    jsonLdScripts,
  ].filter(Boolean);

  return {
    title: seo.title,
    description: seo.description,
    robots: seo.robots,
    isNotFound: Boolean(seo.isNotFound),
    tags: tagsList.join('\n    '),
  };
}

function renderCrawlerSummary(pathname: string, origin: string): string {
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  const navBlock = `
    <nav aria-label="아카이브 주요 탐색">
      <a href="${escapeHtml(origin)}/">HOME</a>
      <a href="${escapeHtml(origin)}/#encyclopedia">릴게임 백과</a>
      <a href="${escapeHtml(origin)}/#history">게임의 역사</a>
      <a href="${escapeHtml(origin)}/#archive">게임 종류</a>
      <a href="${escapeHtml(origin)}/#comparison">슬롯머신 비교</a>
      <a href="${escapeHtml(origin)}/#legal">법률 및 규제</a>
      <a href="${escapeHtml(origin)}/#faq">FAQ</a>
      <a href="${escapeHtml(origin)}/about">사이트 소개</a>
      <a href="${escapeHtml(origin)}/privacy">개인정보처리방침</a>
      <a href="${escapeHtml(origin)}/terms">이용약관</a>
    </nav>`;

  if (cleanPath.startsWith('/games/')) {
    const slug = cleanPath.replace('/games/', '');
    const game = GAMES_DATA.find((item) => item.slug === slug);
    if (game) {
      return `
      <div class="sr-only" data-ssr-crawler-summary="true">
        ${navBlock}
        <main>
          <h1>${escapeHtml(game.titleKo)} (${escapeHtml(game.titleEn)}) — REEL ARCHIVE</h1>
          <img src="${escapeHtml(`${origin}${game.heroImage}`)}" alt="${escapeHtml(game.imageAlt)}" />
          <p>${escapeHtml(game.summary)}</p>
          <h2>테마와 배경</h2><p>${escapeHtml(game.themeAndBackground)}</p>
          <h2>역사적 배경</h2><p>${escapeHtml(game.historicalContext)}</p>
          <h2>주요 심볼 구성</h2>
          <ul>${game.symbols.map((s) => `<li>${escapeHtml(s.name)} (${escapeHtml(s.englishName)}): ${escapeHtml(s.meaning)}</li>`).join('')}</ul>
          <h2>일반적인 게임 구조</h2><p>${escapeHtml(game.generalStructure)}</p>
          <h2>사회적 배경</h2><p>${escapeHtml(game.socialContext)}</p>
          <h2>법적 주의사항</h2><p>${escapeHtml(game.legalCaution)}</p>
          <h2>관련 릴게임 아카이브</h2>
          <ul>${GAMES_DATA.filter((g) => game.relatedSlugs.includes(g.slug))
            .map((rel) => `<li><a href="/games/${rel.slug}">${escapeHtml(rel.titleKo)}</a></li>`)
            .join('')}</ul>
        </main>
      </div>`;
    }
  }

  const infoMeta = getInfoPageMeta(cleanPath);
  if (infoMeta) {
    return `
    <div class="sr-only" data-ssr-crawler-summary="true">
      ${navBlock}
      <main>
        <h1>${escapeHtml(infoMeta.name)} — REEL ARCHIVE</h1>
        <p>${escapeHtml(infoMeta.description)}</p>
        <p>${escapeHtml(EDITORIAL_META.policyNote)}</p>
      </main>
    </div>`;
  }

  if (!isKnownRoute(cleanPath)) {
    return `
    <div class="sr-only" data-ssr-crawler-summary="true">
      ${navBlock}
      <main>
        <h1>404 — 요청하신 페이지를 찾을 수 없습니다</h1>
        <p>존재하지 않는 페이지입니다. REEL ARCHIVE 메인으로 이동해 주세요.</p>
      </main>
    </div>`;
  }

  return `
  <div class="sr-only" data-ssr-crawler-summary="true">
    ${navBlock}
    <main>
      <h1>한국 릴게임의 역사와 종류, 그 모든 정보를 한곳에 — REEL ARCHIVE</h1>
      <img src="${escapeHtml(`${origin}${HERO_MEDIA.image}`)}" alt="${escapeHtml(HERO_MEDIA.alt)}" />
      <p>${escapeHtml(EDITORIAL_META.policyNote)}</p>
      <section>
        <h2>대표 릴게임 8종 아카이브</h2>
        <ul>
          ${GAMES_DATA.map((g) => `<li><a href="/games/${g.slug}">${escapeHtml(g.titleKo)} (${escapeHtml(g.titleEn)})</a>: ${escapeHtml(g.summary)}</li>`).join('')}
        </ul>
      </section>
      <section>
        <h2>릴게임 역사 연대기</h2>
        <ul>
          ${HISTORY_TIMELINE.map((h) => `<li><strong>${escapeHtml(h.period)} · ${escapeHtml(h.title)}</strong>: ${escapeHtml(h.summary)}</li>`).join('')}
        </ul>
      </section>
      <section>
        <h2>릴게임과 슬롯머신 비교</h2>
        <ul>
          ${COMPARISON_ROWS.map((c) => `<li>${escapeHtml(c.criterion)}: ${escapeHtml(c.reelGame)} / ${escapeHtml(c.slotMachine)}</li>`).join('')}
        </ul>
      </section>
      <section>
        <h2>법률 및 안전 정보</h2>
        <ul>
          ${LEGAL_DOSSIERS.map((d) => `<li><strong>${escapeHtml(d.title)}</strong>: ${escapeHtml(d.summary)}</li>`).join('')}
        </ul>
      </section>
      <section>
        <h2>자주 묻는 질문 (FAQ)</h2>
        ${GLOBAL_FAQS.map((f) => `<h3>${escapeHtml(f.question)}</h3><p>${escapeHtml(f.answer)}</p>`).join('')}
      </section>
    </main>
  </div>`;
}

function injectHtmlSeo(
  template: string,
  pathname: string,
  origin: string,
): {html: string; status: number} {
  const {title, description, robots, isNotFound, tags} = renderSeoHeadTags(pathname, origin);
  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(description)}" />`,
  );
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
    `<meta name="robots" content="${escapeHtml(robots)}" />`,
  );
  // Remove static og:type in favor of route-specific og:type injected via tags
  html = html.replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>\s*/i, '');
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  );
  html = html.replace('<!--SSR_SEO_HEAD-->', tags);
  html = html.replace('<!--SSR_APP_SHELL-->', renderCrawlerSummary(pathname, origin));

  return {html, status: isNotFound ? 404 : 200};
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.get(['/robots.txt', '/robots.txt/'], (req, res) => {
    const origin = getBaseOrigin(req);
    res
      .status(200)
      .set({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(generateRobotsTxt(origin));
  });

  app.get(['/sitemap.xml', '/sitemap.xml/'], (req, res) => {
    const origin = getBaseOrigin(req);
    res
      .status(200)
      .set({
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(generateSitemapXml(origin));
  });

  app.get(['/rss.xml', '/rss.xml/'], (req, res) => {
    const origin = getBaseOrigin(req);
    res
      .status(200)
      .set({
        'Content-Type': 'application/rss+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'X-Content-Type-Options': 'nosniff',
      })
      .send(generateRssXml(origin));
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });

    app.use(async (req, res, next) => {
      const url = req.originalUrl;
      const pathname = req.path || '/';
      const isAssetOrInternal =
        url.startsWith('/src/') ||
        url.startsWith('/@') ||
        url.startsWith('/node_modules') ||
        path.extname(pathname) !== '';

      if (req.method !== 'GET' || isAssetOrInternal) {
        return next();
      }

      try {
        const rawTemplate = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(url, rawTemplate);
        const origin = getBaseOrigin(req);
        const {html, status} = injectHtmlSeo(transformed, pathname, origin);
        res.status(status).set({'Content-Type': 'text/html; charset=utf-8'}).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, {index: false}));

    app.use('*', (req, res) => {
      const distHtmlPath = path.resolve(distDir, 'index.html');
      const rawTemplate = fs.readFileSync(distHtmlPath, 'utf-8');
      const origin = getBaseOrigin(req);
      const pathname = req.path || '/';
      const {html, status} = injectHtmlSeo(rawTemplate, pathname, origin);
      res.status(status).set({'Content-Type': 'text/html; charset=utf-8'}).send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`REEL ARCHIVE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
