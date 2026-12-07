import { defineConfig } from 'vite';

const base = process.env.VITE_BASE || '/';
const vercelAnalytics = Boolean(process.env.VERCEL);

export default defineConfig({
  base,
  root: '.',
  publicDir: 'public',
  plugins: [
    {
      name: 'strip-vercel-analytics-off-platform',
      transformIndexHtml(html) {
        if (vercelAnalytics) return html;
        return html.replace(
          /\n?\s*<script defer src="\/_vercel\/insights\/script\.js"><\/script>/,
          ''
        );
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
