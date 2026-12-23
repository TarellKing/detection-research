const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export function withBase(path = '/'): string {
  if (!path || path === '/') return BASE;
  const trimmed = path.replace(/^\//, '');
  return `${BASE}${trimmed}`;
}

export function absoluteUrl(path = '/'): string {
  const site = import.meta.env.SITE?.replace(/\/$/, '') ?? 'https://tarellking.github.io';
  return `${site}${withBase(path)}`;
}

export const GITHUB_REPO = 'https://github.com/TarellKing/detection-research';
export const GITHUB_RAW_BASE =
  'https://raw.githubusercontent.com/TarellKing/detection-research/main';
export const GITHUB_BLOB_BASE =
  'https://github.com/TarellKing/detection-research/blob/main';
export const GITHUB_TREE_BASE =
  'https://github.com/TarellKing/detection-research/tree/main';

export function rulesFolderUrl(group: string): string {
  return `${GITHUB_TREE_BASE}/rules/${group}`;
}
