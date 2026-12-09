import { defineConfig } from 'vite';

const base = process.env.VITE_BASE || '/';
const vercelAnalytics = Boolean(process.env.VERCEL);

const vercelInsightsScript =
  /\n?\s*<script defer src="\/_vercel\/insights\/script\.js"><\/script>/;
const privacyDisclosure =
  /\n?\s*<details class="privacy-disclosure">[\s\S]*?<\/details>/;

function stripVercelAnalyticsMarkup(html) {
  return html.replace(vercelInsightsScript, '').replace(privacyDisclosure, '');
}

export default defineConfig({
  base,
  root: '.',
  publicDir: 'public',
  plugins: [
    {
      name: 'strip-vercel-analytics-off-platform',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (vercelAnalytics) return html;
          return stripVercelAnalyticsMarkup(html);
        },
      },
    },
  ],
  server: {
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
});