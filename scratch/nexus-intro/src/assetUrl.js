/** Resolve a public/ path for the current Vite base (`/` dev, `/play/` VitePress bundle). */
export function assetUrl(relativePath) {
  const base = import.meta.env.BASE_URL || '/';
  const path = relativePath.replace(/^\//, '');
  return `${base}${path}`;
}