import MiniSearch from 'minisearch';

type SearchDocument = {
  id: string;
  type: 'writeup' | 'rule';
  title: string;
  summary: string;
  url: string;
  tags: string[];
  threatActor: string;
  mitre: string[];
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
  const haystack = `${doc.summary} ${doc.mitre.join(' ')} ${doc.tags.join(' ')} ${doc.body}`.replace(/\s+/g, ' ').trim();
  const lower = haystack.toLowerCase();
  const token = query.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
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
      fields: ['title', 'summary', 'tags', 'threatActor', 'mitre', 'logSources', 'body', 'status', 'severity'],
      storeFields: ['id', 'type', 'title', 'summary', 'url', 'tags', 'threatActor', 'mitre', 'logSources', 'body', 'status', 'severity'],
      searchOptions: {
        boost: { title: 4, tags: 2, mitre: 2, summary: 1.5 },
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
      emptyEl.textContent = 'Type to search writeups, tags, MITRE IDs, and Sigma rules.';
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
        <div class="px-2 pb-2 pt-3 font-mono text-[11px] uppercase tracking-[0.14em] faint">${label}</div>
        ${items
          .map((doc, idx) => {
            const index = offset + idx;
            return `
              <a href="${doc.url}" class="search-hit block rounded-xl px-3 py-3 ${index === activeIndex ? 'bg-[var(--bg-soft)]' : ''}" data-result-index="${index}">
                <div class="flex items-center justify-between gap-3">
                  <div class="text-sm font-medium">${highlight(doc.title, query)}</div>
                  <span class="badge">${doc.type === 'writeup' ? doc.status : doc.severity || doc.status}</span>
                </div>
                <p class="mt-1 text-sm muted">${highlight(snippet(doc, query), query)}</p>
              </a>
            `;
          })
          .join('')}
      `;
    };

    resultsEl.innerHTML = `${section('Writeups', writeups, 0)}${section('Sigma Detections', rules, writeups.length)}`;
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
    syncHomepageResults(query);
  }

  function syncHomepageResults(query: string) {
    const home = document.getElementById('home-search-results');
    if (!home) return;
    if (!query.trim()) {
      home.hidden = true;
      home.innerHTML = '';
      return;
    }
    home.hidden = false;
    home.innerHTML = resultsEl.hidden
      ? `<p class="px-1 py-3 text-sm muted">No matches for “${escapeHtml(query)}”.</p>`
      : resultsEl.innerHTML;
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

  const homeInput = document.getElementById('home-search') as HTMLInputElement | null;
  homeInput?.addEventListener('input', () => {
    void runSearch(homeInput.value);
  });
  homeInput?.addEventListener('focus', () => {
    void ensureIndex();
  });
  homeInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      openModal(homeInput.value);
    }
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      openModal(homeInput?.value ?? '');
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

function setupDetectionFilters() {
  const root = document.getElementById('detections-catalog');
  if (!root) return;
  const search = document.getElementById('detection-filter-search') as HTMLInputElement | null;
  const cards = [...root.querySelectorAll<HTMLElement>('[data-rule-card]')];
  const empty = document.getElementById('detections-empty');
  const selected: Record<string, Set<string>> = {
    source: new Set(),
    severity: new Set(),
    status: new Set(),
    mitre: new Set(),
  };

  function matches(card: HTMLElement): boolean {
    const query = search?.value.trim().toLowerCase() ?? '';
    const haystack = (card.dataset.search ?? '').toLowerCase();
    if (query && !haystack.includes(query)) return false;

    const source = card.dataset.source ?? '';
    const severity = card.dataset.severity ?? '';
    const status = card.dataset.status ?? '';
    const mitre = (card.dataset.mitre ?? '').split(',').filter(Boolean);

    if (selected.source.size && !selected.source.has(source)) return false;
    if (selected.severity.size && !selected.severity.has(severity)) return false;
    if (selected.status.size && !selected.status.has(status)) return false;
    if (selected.mitre.size && ![...selected.mitre].some((value) => mitre.includes(value))) return false;
    return true;
  }

  function apply() {
    let visible = 0;
    cards.forEach((card) => {
      const show = matches(card);
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (empty) empty.hidden = visible !== 0;
  }

  root.querySelectorAll<HTMLButtonElement>('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      const group = pill.dataset.group;
      const value = pill.dataset.value;
      if (!group || !value || !(group in selected)) return;
      if (selected[group].has(value)) selected[group].delete(value);
      else selected[group].add(value);
      pill.setAttribute('aria-pressed', selected[group].has(value) ? 'true' : 'false');
      apply();
    });
  });

  search?.addEventListener('input', apply);
}

ready(() => {
  setupTheme();
  setupCopyButtons();
  setupSearch();
  setupDetectionFilters();
});
