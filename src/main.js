/* Data injected at build time by generate.js */
const games = /*__GAMES__*/[];

/* ---------------- helpers ---------------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const normalize = (str) =>
  (str || '')
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const getYear = (dateStr) => {
  const m = (dateStr || '').match(/(\d{4})\s*$/);
  return m ? parseInt(m[1], 10) : null;
};

const scoreLabel = (score) => {
  if (score >= 9) return 'Outstanding';
  if (score >= 8) return 'Great';
  if (score >= 7) return 'Good';
  if (score >= 6) return 'Okay';
  return 'Meh';
};

/* ---------------- state ---------------- */

const state = {
  q: '',
  genre: '',
  min: 0,
  max: 10,
  sort: 'date',
  year: '',
};

const elements = {
  grid: null,
  empty: null,
  count: null,
  chips: null,
  search: null,
  searchClear: null,
  min: null,
  max: null,
  minOut: null,
  maxOut: null,
  sort: null,
  year: null,
  genreButtons: null,
  reset: null,
  panel: null,
  backdrop: null,
  toggle: null,
  badge: null,
};

/* ---------------- rendering ---------------- */

function coverMarkup(game) {
  const initials = game.name
    .replace(/[^A-Za-zÀ-ÿ0-9 ]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  if (game.logo) {
    const backdrop = game.cover
      ? `<img class="card-cover__bg" src="${game.cover}" alt="" width="640" height="800" loading="lazy" decoding="async">`
      : '';
    return `<div class="card-cover card-cover--logo" aria-hidden="true">
        ${backdrop}
        <img class="card-cover__logo" src="${game.logo}" alt="" loading="lazy" decoding="async">
      </div>`;
  }

  if (game.cover) {
    return `<div class="card-cover">
        <img src="${game.cover}" alt="" width="640" height="800" loading="lazy" decoding="async">
      </div>`;
  }

  return `<div class="card-cover card-cover--fallback" aria-hidden="true"><span>${initials}</span></div>`;
}

function renderCards(list) {
  elements.grid.innerHTML = list
    .map(
      (g) => `<article class="game-card">
      ${coverMarkup(g)}
      <div class="card-body">
        <span class="score-badge" style="--badge-color:${g.color}">${g.score.toFixed(1)}</span>
        <h2><a class="card-link" href="games/${g.slug}.html">${g.name}</a></h2>
        <a class="genre-tag" href="?genre=${encodeURIComponent(g.genre)}">${g.genre}</a>
        <div class="meta">
          <span>\u23F1 ${g.playtime}</span>
          <span>\u{1F4C5} ${g.date}</span>
        </div>
      </div>
    </article>`
    )
    .join('');
}

function renderCount(list) {
  const total = games.length;
  const found = list.length;
  if (found === total) {
    elements.count.innerHTML = `<strong>${total}</strong> games`;
  } else {
    elements.count.innerHTML = `<strong>${found}</strong> of ${total} games`;
  }
  elements.empty.hidden = found > 0;
}

function chip(label, onRemove) {
  const el = document.createElement('span');
  el.className = 'chip';
  el.textContent = label;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', `Remove filter ${label}`);
  btn.textContent = '\u00d7';
  btn.addEventListener('click', onRemove);
  el.appendChild(btn);
  return el;
}

function renderChips() {
  elements.chips.innerHTML = '';
  if (state.q) {
    elements.chips.appendChild(
      chip(`"${state.q}"`, () => {
        state.q = '';
        elements.search.value = '';
        apply();
      })
    );
  }
  if (state.genre) {
    elements.chips.appendChild(
      chip(state.genre, () => {
        state.genre = '';
        syncGenreButtons();
        apply();
      })
    );
  }
  if (state.year) {
    elements.chips.appendChild(
      chip(state.year, () => {
        state.year = '';
        elements.year.value = '';
        apply();
      })
    );
  }
  if (state.min > 0) {
    elements.chips.appendChild(
      chip(`Score \u2265 ${state.min.toFixed(1)}`, () => {
        state.min = 0;
        elements.min.value = '0';
        elements.minOut.textContent = '0';
        apply();
      })
    );
  }
  if (state.max < 10) {
    elements.chips.appendChild(
      chip(`Score \u2264 ${state.max.toFixed(1)}`, () => {
        state.max = 10;
        elements.max.value = '10';
        elements.maxOut.textContent = '10';
        apply();
      })
    );
  }
}

/* ---------------- filtering ---------------- */

function filteredGames() {
  const q = normalize(state.q);

  const list = games.filter((g) => {
    if (q) {
      const haystack = normalize(`${g.name} ${g.genre} ${(g.tags || []).join(' ')}`);
      if (!haystack.includes(q)) return false;
    }
    if (g.score < state.min || g.score > state.max) return false;
    if (state.genre && g.genre !== state.genre) return false;
    if (state.year && String(getYear(g.date)) !== state.year) return false;
    return true;
  });

  const byDate = (a, b) => new Date(b.date) - new Date(a.date);

  if (state.sort === 'score-desc') list.sort((a, b) => b.score - a.score || byDate(a, b));
  else if (state.sort === 'score-asc') list.sort((a, b) => a.score - b.score || byDate(a, b));
  else if (state.sort === 'date-asc') list.sort((a, b) => new Date(a.date) - new Date(b.date));
  else if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  else if (state.sort === 'name-desc') list.sort((a, b) => b.name.localeCompare(a.name));
  else list.sort(byDate);

  return list;
}

function syncURL() {
  const params = new URLSearchParams();
  if (state.q) params.set('q', state.q);
  if (state.genre) params.set('genre', state.genre);
  if (state.year) params.set('year', state.year);
  if (state.min > 0) params.set('min', state.min);
  if (state.max < 10) params.set('max', state.max);
  if (state.sort !== 'date') params.set('sort', state.sort);

  const qs = params.toString();
  const url = window.location.pathname + (qs ? `?${qs}` : '');
  window.history.replaceState(null, '', url);
}

function readURL() {
  const params = new URLSearchParams(window.location.search);
  state.q = params.get('q') || '';
  state.genre = params.get('genre') || '';
  state.year = params.get('year') || '';
  state.sort = params.get('sort') || 'date';

  const min = parseFloat(params.get('min'));
  const max = parseFloat(params.get('max'));
  state.min = Number.isFinite(min) ? Math.min(Math.max(min, 0), 10) : 0;
  state.max = Number.isFinite(max) ? Math.min(Math.max(max, 0), 10) : 10;
  if (state.min > state.max) [state.min, state.max] = [state.max, state.min];
}

function hasActiveFilters() {
  return Boolean(
    state.q || state.genre || state.year || state.min > 0 || state.max < 10
  );
}

function apply() {
  const list = filteredGames();
  renderCards(list);
  renderCount(list);
  renderChips();
  updateFilterBadge();
  syncURL();
}

function updateFilterBadge() {
  if (!elements.badge) return;
  let count = 0;
  if (state.q) count++;
  if (state.genre) count++;
  if (state.year) count++;
  if (state.min > 0) count++;
  if (state.max < 10) count++;
  elements.badge.textContent = String(count);
  elements.badge.classList.toggle('visible', count > 0);
}

/* ---------------- genre buttons ---------------- */

function syncGenreButtons() {
  $$('.filter-btn', elements.genreButtons).forEach((btn) => {
    const active = (btn.dataset.genre || '') === state.genre;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function initGenreButtons() {
  const genres = Array.from(new Set(games.map((g) => g.genre))).sort();
  const frag = document.createDocumentFragment();

  const makeButton = (label, value) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-btn';
    btn.dataset.genre = value;
    btn.textContent = label;
    btn.setAttribute('aria-pressed', 'false');
    btn.addEventListener('click', () => {
      state.genre = state.genre === value ? '' : value;
      syncGenreButtons();
      apply();
    });
    return btn;
  };

  frag.appendChild(makeButton('All', ''));
  genres.forEach((genre) => frag.appendChild(makeButton(genre, genre)));
  elements.genreButtons.appendChild(frag);
  syncGenreButtons();
}

/* ---------------- mobile drawer ---------------- */

const FOCUSABLE =
  'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

function setDrawer(open) {
  elements.panel.classList.toggle('open', open);
  elements.backdrop.classList.toggle('open', open);
  elements.toggle.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';

  if (open) {
    const first = $('input, select, button', elements.panel);
    if (first) first.focus();
    document.addEventListener('keydown', trapFocus);
  } else {
    document.removeEventListener('keydown', trapFocus);
    elements.toggle.focus();
  }
}

function trapFocus(event) {
  if (event.key === 'Escape') {
    setDrawer(false);
    return;
  }
  if (event.key !== 'Tab') return;

  const nodes = $$(FOCUSABLE, elements.panel).filter((el) => el.offsetParent !== null);
  if (!nodes.length) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/* ---------------- init ---------------- */

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

document.addEventListener('DOMContentLoaded', () => {
  elements.grid = $('#gamesGrid');
  elements.empty = $('#emptyState');
  elements.count = $('#resultCount');
  elements.chips = $('#activeChips');
  elements.search = $('#search');
  elements.searchClear = $('#searchClear');
  elements.min = $('#minScore');
  elements.max = $('#maxScore');
  elements.minOut = $('#scoreValue');
  elements.maxOut = $('#maxScoreValue');
  elements.sort = $('#sortFilter');
  elements.year = $('#yearFilter');
  elements.genreButtons = $('#genreButtons');
  elements.reset = $('#resetFilters');
  elements.panel = $('#filterPanel');
  elements.backdrop = $('#filterBackdrop');
  elements.toggle = $('#filterToggle');
  elements.badge = $('#filterCount');

  grantYears();
  readURL();

  elements.search.value = state.q;
  elements.min.value = String(state.min);
  elements.max.value = String(state.max);
  elements.minOut.textContent = String(state.min);
  elements.maxOut.textContent = String(state.max);
  elements.sort.value = state.sort;
  elements.year.value = state.year;

  initGenreButtons();
  apply();

  const onSearch = debounce(() => {
    state.q = elements.search.value;
    apply();
  }, 130);

  elements.search.addEventListener('input', () => {
    elements.searchClear.hidden = !elements.search.value;
    onSearch();
  });

  elements.searchClear.addEventListener('click', () => {
    elements.search.value = '';
    elements.searchClear.hidden = true;
    state.q = '';
    elements.search.focus();
    apply();
  });

  elements.search.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      elements.search.value = '';
      state.q = '';
      apply();
    }
  });

  elements.min.addEventListener('input', () => {
    let value = parseFloat(elements.min.value);
    if (value > state.max) {
      state.max = value;
      elements.max.value = String(value);
      elements.maxOut.textContent = String(value);
    }
    state.min = value;
    elements.minOut.textContent = String(value);
    apply();
  });

  elements.max.addEventListener('input', () => {
    let value = parseFloat(elements.max.value);
    if (value < state.min) {
      state.min = value;
      elements.min.value = String(value);
      elements.minOut.textContent = String(value);
    }
    state.max = value;
    elements.maxOut.textContent = String(value);
    apply();
  });

  elements.sort.addEventListener('change', () => {
    state.sort = elements.sort.value;
    apply();
  });

  elements.year.addEventListener('change', () => {
    state.year = elements.year.value;
    apply();
  });

  elements.reset.addEventListener('click', () => {
    state.q = '';
    state.genre = '';
    state.year = '';
    state.min = 0;
    state.max = 10;
    state.sort = 'date';
    elements.search.value = '';
    elements.searchClear.hidden = true;
    elements.min.value = '0';
    elements.max.value = '10';
    elements.minOut.textContent = '0';
    elements.maxOut.textContent = '10';
    elements.sort.value = 'date';
    elements.year.value = '';
    syncGenreButtons();
    apply();
  });

  elements.toggle.addEventListener('click', () => {
    setDrawer(!elements.panel.classList.contains('open'));
  });
  $('#filterClose').addEventListener('click', () => setDrawer(false));
  elements.backdrop.addEventListener('click', () => setDrawer(false));

  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement !== elements.search) {
      event.preventDefault();
      elements.search.focus();
    }
  });

  elements.empty.querySelector('button').addEventListener('click', () => elements.reset.click());

  window.addEventListener('popstate', () => {
    readURL();
    elements.search.value = state.q;
    elements.min.value = String(state.min);
    elements.max.value = String(state.max);
    elements.minOut.textContent = String(state.min);
    elements.maxOut.textContent = String(state.max);
    elements.sort.value = state.sort;
    elements.year.value = state.year;
    syncGenreButtons();
    apply();
  });
});

function grantYears() {
  const select = $('#yearFilter');
  if (!select) return;
  const current = select.value;
  while (select.options.length > 1) select.remove(1);
  const years = Array.from(new Set(games.map((g) => getYear(g.date)).filter(Boolean))).sort(
    (a, b) => b - a
  );
  years.forEach((year) => {
    const option = document.createElement('option');
    option.value = String(year);
    option.textContent = String(year);
    select.appendChild(option);
  });
  select.value = current;
}
