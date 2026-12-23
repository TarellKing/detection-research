const BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

export function withBase(path = '/'): string {
  if (!path || path === '/') return BASE;
  const trimmed = path.replace(/^\//, '');
  const [pathname, hash = ''] = trimmed.split('#');
  const needsSlash = pathname.length > 0 && !pathname.endsWith('/') && !pathname.includes('.');
  return `${BASE}${pathname}${needsSlash ? '/' : ''}${hash ? `#${hash}` : ''}`;
}

export function writeupPath(slug: string): string {
  return withBase(`writeups/${slug}/`);
}

export function absoluteUrl(path = '/'): string {
  const site = import.meta.env.SITE?.replace(/\/$/, '') ?? 'https://tarellking.github.io';
  return `${site}${withBase(path)}`;
}

export const GITHUB_REPO = 'https://github.com/TarellKing/detection-research';
export const DETECTIONS_REPO = 'https://github.com/TarellKing/detections';
export const LINKEDIN_URL = 'https://www.linkedin.com/in/tarelloking';
export const GITHUB_RAW_BASE =
  'https://raw.githubusercontent.com/TarellKing/detection-research/main';
export const GITHUB_BLOB_BASE =
  'https://github.com/TarellKing/detection-research/blob/main';

export function detectionsGroupUrl(group: string): string {
  return `${DETECTIONS_REPO}/tree/main/${group}`;
}

export function detectionsReportUrl(group: string): string {
  return `${DETECTIONS_REPO}/blob/main/${group}/README.md`;
}
