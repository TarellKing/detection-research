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
        const hashIndex = node.url.indexOf('#');
        const pathAndQuery = hashIndex === -1 ? node.url : node.url.slice(0, hashIndex);
        const hash = hashIndex === -1 ? '' : node.url.slice(hashIndex);
        const needsSlash = !pathAndQuery.endsWith('/') && !pathAndQuery.includes('.');
        node.url = `${BASE}${pathAndQuery}${needsSlash ? '/' : ''}${hash}`;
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
