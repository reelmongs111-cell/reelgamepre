import {
  EDITORIAL_META,
  GAMES_DATA,
  HERO_MEDIA,
} from '../data/reelArchiveData.ts';

export interface SitemapImageEntry {
  loc: string;
  title: string;
}

export interface SitemapUrlEntry {
  loc: string;
  lastmod: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: string;
  images?: SitemapImageEntry[];
}

export function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeOrigin(origin: string): string {
  return origin.replace(/\/+$/, '');
}

export function collectSitemapEntries(origin: string): SitemapUrlEntry[] {
  const baseUrl = normalizeOrigin(origin);
  const seenUrls = new Set<string>();
  const entries: SitemapUrlEntry[] = [];

  const addEntry = (entry: SitemapUrlEntry) => {
    if (seenUrls.has(entry.loc)) return;
    seenUrls.add(entry.loc);
    entries.push(entry);
  };

  addEntry({
    loc: `${baseUrl}/`,
    lastmod: EDITORIAL_META.updatedDate,
    changefreq: 'weekly',
    priority: '1.0',
    images: [
      {
        loc: `${baseUrl}${HERO_MEDIA.image}`,
        title: 'REEL ARCHIVE — 한국 릴게임 아카이브 대표 전시 이미지',
      },
    ],
  });

  // Track unique image URLs across secondary pages so we don't duplicate image entries needlessly
  const registeredImages = new Set<string>([`${baseUrl}${HERO_MEDIA.image}`]);

  for (const game of GAMES_DATA) {
    const imgLoc = `${baseUrl}${game.heroImage}`;
    const images: SitemapImageEntry[] = [];
    if (!registeredImages.has(imgLoc)) {
      registeredImages.add(imgLoc);
      images.push({
        loc: imgLoc,
        title: `${game.titleKo} (${game.titleEn}) 아카이브 전시 이미지`,
      });
    }

    addEntry({
      loc: `${baseUrl}/games/${game.slug}`,
      lastmod: EDITORIAL_META.updatedDate,
      changefreq: 'monthly',
      priority: '0.9',
      ...(images.length > 0 ? {images} : {}),
    });
  }

  addEntry({
    loc: `${baseUrl}/about`,
    lastmod: EDITORIAL_META.updatedDate,
    changefreq: 'monthly',
    priority: '0.6',
  });

  addEntry({
    loc: `${baseUrl}/privacy`,
    lastmod: EDITORIAL_META.updatedDate,
    changefreq: 'yearly',
    priority: '0.4',
  });

  addEntry({
    loc: `${baseUrl}/terms`,
    lastmod: EDITORIAL_META.updatedDate,
    changefreq: 'yearly',
    priority: '0.4',
  });

  return entries;
}

export function generateSitemapXml(origin: string): string {
  const entries = collectSitemapEntries(origin);
  const urlNodes = entries
    .map((entry) => {
      const imageXml =
        entry.images && entry.images.length > 0
          ? entry.images
              .map(
                (img) =>
                  `\n    <image:image>\n      <image:loc>${escapeXml(img.loc)}</image:loc>\n      <image:title>${escapeXml(img.title)}</image:title>\n    </image:image>`,
              )
              .join('')
          : '';

      return `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${escapeXml(entry.lastmod)}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>${imageXml}
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urlNodes}
</urlset>
`;
}

export function generateRobotsTxt(origin: string): string {
  const baseUrl = normalizeOrigin(origin);
  return `User-agent: *
Allow: /

User-agent: Yeti
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
`;
}

export function generateRssXml(origin: string): string {
  const baseUrl = normalizeOrigin(origin);
  const pubDate = new Date(`${EDITORIAL_META.updatedDate}T00:00:00Z`).toUTCString();

  const items = [
    {
      title: '릴게임 아카이브: 8종·역사·규제',
      link: `${baseUrl}/`,
      description:
        '릴게임의 기계적 기원부터 대표작 8종 심볼 도감, 카지노 슬롯 비교, 게임산업법 규제까지 정밀하게 정리한 한국 릴게임 전문 아카이브입니다.',
      guid: `${baseUrl}/`,
    },
    ...GAMES_DATA.map((game) => ({
      title: `${game.titleKo} (${game.titleEn}) — 아카이브 모노그래프`,
      link: `${baseUrl}/games/${game.slug}`,
      description: game.summary,
      guid: `${baseUrl}/games/${game.slug}`,
    })),
    {
      title: '사이트 소개 및 편집 원칙 — REEL ARCHIVE',
      link: `${baseUrl}/about`,
      description:
        'REEL ARCHIVE의 편찬 목적, E-E-A-T 검증 기준 및 비영리 아카이브 운영 원칙을 안내합니다.',
      guid: `${baseUrl}/about`,
    },
  ];

  const itemsXml = items
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.guid)}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(item.description)}</description>
    </item>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>REEL ARCHIVE — 한국 릴게임 전문 아카이브</title>
    <link>${escapeXml(`${baseUrl}/`)}</link>
    <atom:link href="${escapeXml(`${baseUrl}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <description>한국 릴게임의 변천사, 대표작 8종의 심볼 도감, 슬롯머신 구조 비교 및 게임산업법 규제 정보를 제공하는 전문 아카이브입니다.</description>
    <language>ko</language>
    <lastBuildDate>${pubDate}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;
}
