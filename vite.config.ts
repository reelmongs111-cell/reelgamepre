import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {
  generateRobotsTxt,
  generateRssXml,
  generateSitemapXml,
} from './src/utils/feedGenerator.ts';

function resolveBuildCanonicalOrigin(): string {
  const candidate =
    process.env.SITE_URL ||
    process.env.PUBLIC_SITE_URL ||
    process.env.CANONICAL_URL ||
    'https://reelmongs.top';
  return candidate.replace(/\/+$/, '');
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ and generates synchronized sitemap.xml,
      // robots.txt, and rss.xml into dist/ and public/ for static & CDN deployments.
      {
        name: 'copy-unbundled-src-assets-and-seo-feeds',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const publicDir = path.resolve(__dirname, 'public');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }

          const origin = resolveBuildCanonicalOrigin();
          const sitemapXml = generateSitemapXml(origin);
          const robotsTxt = generateRobotsTxt(origin);
          const rssXml = generateRssXml(origin);

          if (fs.existsSync(distDir)) {
            fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), sitemapXml, 'utf-8');
            fs.writeFileSync(path.resolve(distDir, 'robots.txt'), robotsTxt, 'utf-8');
            fs.writeFileSync(path.resolve(distDir, 'rss.xml'), rssXml, 'utf-8');
          }
          if (fs.existsSync(publicDir)) {
            fs.writeFileSync(path.resolve(publicDir, 'sitemap.xml'), sitemapXml, 'utf-8');
            fs.writeFileSync(path.resolve(publicDir, 'robots.txt'), robotsTxt, 'utf-8');
            fs.writeFileSync(path.resolve(publicDir, 'rss.xml'), rssXml, 'utf-8');
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
