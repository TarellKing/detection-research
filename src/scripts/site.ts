import MiniSearch from 'minisearch';

type SearchDocument = {
  id: string;
  type: 'writeup' | 'rule';
  title: string;
  summary: string;
  url: string;
  tags: string[];
  threatActor: string;
  logSources: string[];
  body: string;
  status: string;
  severity: string;
};

const THEME_KEY = 'detection-research-theme';

function ready(fn: () => void) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', fn);
  } else {
    fn();
  }
}

function currentTheme(): 'dark' | 'light' {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

function applyTheme(theme: 'dark' | 'light') {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  localStorage.setItem(THEME_KEY, theme);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function highlight(text: string, query: string): string {
  const escaped = escapeHtml(text);
  const tokens = query
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 1)
    .map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!tokens.length) return escaped;
  const pattern = new RegExp(`(${tokens.join('|')})`, 'ig');
  return escaped.replace(pattern, '<mark>$1</mark>');
}

function snippet(doc: SearchDocument, query: string): string {
  const token = query.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  if (doc.summary && (!token || doc.summary.toLowerCase().includes(token) || doc.title.toLowerCase().includes(token))) {
    return doc.summary;
  }
  const haystack = `${doc.summary} ${doc.tags.join(' ')} ${doc.body}`.replace(/\s+/g, ' ').trim();
  const lower = haystack.toLowerCase();
  const index = token ? lower.indexOf(token) : 0;
  const start = Math.max(0, index - 70);
  const slice = haystack.slice(start, start + 180);
  return `${start > 0 ? '…' : ''}${slice}${start + 180 < haystack.length ? '…' : ''}`;
}

function setupTheme() {
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    });
  });
}

function setupCopyButtons() {
  const blocks = document.querySelectorAll<HTMLElement>('pre');
  blocks.forEach((pre) => {
    if (pre.parentElement?.classList.contains('copy-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'copy-wrap';
    pre.parentNode?.insertBefore(wrap, pre);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn copy-btn';
    button.textContent = 'Copy';
    wrap.appendChild(button);
    wrap.appendChild(pre);
    button.addEventListener('click', async () => {
      const text = pre.innerText;
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied';
        window.setTimeout(() => {
          button.textContent = 'Copy';
        }, 1400);
      } catch {
        button.textContent = 'Failed';
      }
    });
  });
}

function setupSearch() {
  const modalEl = document.getElementById('search-modal');
  const inputEl = document.getElementById('search-input');
  const resultsNode = document.getElementById('search-results');
  const emptyNode = document.getElementById('search-empty');
  if (!modalEl || !(inputEl instanceof HTMLInputElement) || !resultsNode || !emptyNode) return;

  const modal = modalEl;
  const input = inputEl;
  const resultsEl = resultsNode;
  const emptyEl = emptyNode;
  const indexUrl = modal.dataset.searchIndex ?? '';
  let mini: MiniSearch<SearchDocument> | null = null;
  let docs: SearchDocument[] = [];
  let activeIndex = 0;
  let flatResults: SearchDocument[] = [];

  async function ensureIndex() {
    if (mini) return;
    const response = await fetch(indexUrl);
    docs = (await response.json()) as SearchDocument[];
    mini = new MiniSearch<SearchDocument>({
      fields: ['title', 'summary', 'tags', 'threatActor', 'logSources', 'body', 'status', 'severity'],
      storeFields: ['id', 'type', 'title', 'summary', 'url', 'tags', 'threatActor', 'logSources', 'body', 'status', 'severity'],
      searchOptions: {
        boost: { title: 4, tags: 2, summary: 1.5 },
        prefix: true,
        fuzzy: 0.15,
      },
    });
    mini.addAll(docs);
  }

  function openModal(prefill = '') {
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    input.value = prefill;
    input.focus();
    void runSearch(prefill);
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  function renderResults(query: string) {
    if (!query.trim()) {
      resultsEl.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = 'Type to search articles and Sigma rules.';
      flatResults = [];
      return;
    }

    const writeups = flatResults.filter((doc) => doc.type === 'writeup');
    const rules = flatResults.filter((doc) => doc.type === 'rule');

    if (!flatResults.length) {
      resultsEl.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = `No matches for “${query}”.`;
      return;
    }

    emptyEl.hidden = true;
    resultsEl.hidden = false;

    const section = (label: string, items: SearchDocument[], offset: number) => {
      if (!items.length) return '';
      return `
        <div class="px-2 pb-1 pt-3 text-xs faint">${label}</div>
        ${items
          .map((doc, idx) => {
            const index = offset + idx;
            return `
              <a href="${doc.url}" class="search-hit block px-3 py-3 ${index === activeIndex ? 'bg-[var(--bg-elev)]' : ''}" data-result-index="${index}">
                <div class="text-sm font-medium">${highlight(doc.title, query)}</div>
                <p class="mt-1 text-sm muted">${highlight(snippet(doc, query), query)}</p>
              </a>
            `;
          })
          .join('')}
      `;
    };

    resultsEl.innerHTML = `${section('Articles', writeups, 0)}${section('Detections', rules, writeups.length)}`;
  }

  async function runSearch(query: string) {
    await ensureIndex();
    if (!mini) return;
    const hits = query.trim()
      ? mini.search(query).map((hit) => docs.find((doc) => doc.id === hit.id)).filter((doc): doc is SearchDocument => Boolean(doc))
      : [];
    const writeups = hits.filter((doc) => doc.type === 'writeup');
    const rules = hits.filter((doc) => doc.type === 'rule');
    flatResults = [...writeups, ...rules];
    activeIndex = 0;
    renderResults(query);
  }

  document.querySelectorAll('[data-search-open]').forEach((el) => {
    el.addEventListener('click', () => openModal());
  });
  document.querySelectorAll('[data-search-close]').forEach((el) => {
    el.addEventListener('click', () => closeModal());
  });
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });

  input.addEventListener('input', () => {
    void runSearch(input.value);
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openModal();
      return;
    }
    if (event.key === '/' && !typing) {
      event.preventDefault();
      openModal();
      return;
    }
    if (modal.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeModal();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = Math.min(activeIndex + 1, Math.max(flatResults.length - 1, 0));
      renderResults(input.value);
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = Math.max(activeIndex - 1, 0);
      renderResults(input.value);
    }
    if (event.key === 'Enter' && flatResults[activeIndex]) {
      event.preventDefault();
      window.location.href = flatResults[activeIndex].url;
    }
  });
}

function setupSpotlight() {
  const spotlight = document.querySelector<HTMLElement>('.spotlight');
  if (!spotlight) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (window.matchMedia('(pointer: coarse)').matches) return;

  window.addEventListener('pointermove', (event) => {
    spotlight.style.setProperty('--spot-x', `${event.clientX}px`);
    spotlight.style.setProperty('--spot-y', `${event.clientY}px`);
  });
}

function setupSectionNav() {
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-section-link]')];
  const sections = [...document.querySelectorAll<HTMLElement>('[data-section]')];
  if (!links.length || !sections.length) return;

  const setActive = (id: string) => {
    links.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.sectionLink === id);
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      const id = visible?.target instanceof HTMLElement ? visible.target.dataset.section : '';
      if (id) setActive(id);
    },
    { rootMargin: '-20% 0px -55% 0px', threshold: [0.2, 0.5, 0.8] },
  );

  sections.forEach((section) => observer.observe(section));

  const syncFromScroll = () => {
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
    if (atBottom) {
      setActive(sections[sections.length - 1]?.dataset.section ?? '');
    }
  };
  window.addEventListener('scroll', syncFromScroll, { passive: true });
}

function setupSectionShortcuts() {
  const map: Record<string, string> = {
    '1': 'research',
    '2': 'detections',
    '3': 'ai',
    '4': 'about',
  };

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
    const section = map[event.key];
    if (!section) return;
    const node = document.getElementById(section);
    if (node) {
      event.preventDefault();
      node.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    const home = document.querySelector<HTMLAnchorElement>(`[data-section-link="${section}"]`);
    if (home) window.location.href = home.href;
  });
}

function setupDetectionFilters() {
  const root = document.getElementById('detections-catalog');
  if (!root) return;
  const search = document.getElementById('detection-filter-search') as HTMLInputElement | null;
  const cards = [...root.querySelectorAll<HTMLElement>('[data-rule-card]')];
  const empty = document.getElementById('detections-empty');

  function apply() {
    const query = search?.value.trim().toLowerCase() ?? '';
    let visible = 0;
    cards.forEach((card) => {
      const haystack = (card.dataset.search ?? '').toLowerCase();
      const show = !query || haystack.includes(query);
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (empty) empty.hidden = visible !== 0;
  }

  search?.addEventListener('input', apply);
}

ready(() => {
  setupTheme();
  setupCopyButtons();
  setupSearch();
  setupSpotlight();
  setupSectionNav();
  setupSectionShortcuts();
  setupDetectionFilters();
});
