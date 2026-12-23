import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import tailwindcss from '@tailwindcss/vite';

const BASE = '/detection-research';

function remarkBaseLinks() {
  return (tree) => {
    const walk = (node) => {
      if (
        (node.type === 'link' || node.type === 'image' || node.type === 'definition') &&
        typeof node.url === 'string' &&
        node.url.startsWith('/') &&
        !node.url.startsWith(BASE)
      ) {
        const needsSlash = !node.url.endsWith('/') && !node.url.includes('.');
        node.url = `${BASE}${node.url}${needsSlash ? '/' : ''}`;
      }
      node.children?.forEach(walk);
    };
    walk(tree);
  };
}

export default defineConfig({
  site: 'https://tarellking.github.io',
  base: BASE,
  output: 'static',
  trailingSlash: 'always',
  markdown: {
    processor: unified({
      remarkPlugins: [remarkBaseLinks],
    }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
