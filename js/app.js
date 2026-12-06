/**
 * CineVerse SPA Controller & Router
 */
window.CineVerse = window.CineVerse || {};

(function (CV) {
  const { IMAGE_SIZES, MOVIE_GENRES, TV_GENRES } = CV;
  const API = CV.API;
  const Storage = CV.Storage;
  const { getPosterUrl, getProfileUrl } = CV.Artwork;
  const {
    attachImageFallbacks,
    buildCarouselSection,
    buildHeroSection,
    buildMediaCard,
    buildSkeletonCards,
    closeAllModals,
    closeModal,
    escapeHtml,
    getRegisteredMedia,
    openDetailModal,
    openModal,
    openPersonModal,
    openTrailerModal,
    registerMediaItems,
    showToast,
  } = CV.Components;

  const appRoot = document.getElementById('app-root');

  const state = {
    route: 'home',
    heroItems: [],
    heroIndex: 0,
    heroTimer: null,
    homeTrendingWindow: 'week',
    homeGenreType: 'movie',
    homeGenreId: 878,
    movies: { category: 'popular', genreId: '', sortBy: 'popularity.desc', year: '', page: 1, totalPages: 1, items: [] },
    tv: { category: 'popular', genreId: '', sortBy: 'popularity.desc', year: '', page: 1, totalPages: 1, items: [] },
    trending: { timeWindow: 'week', mediaType: 'all', items: [] },
    watchlist: { tab: 'watchlist', filter: 'all' },
    search: { query: '', tab: 'all', results: [], people: [] },
  };

  function updateNavBadgesAndStatus() {
    const count = Storage.getWatchlist().length;
    document.querySelectorAll('#nav-watchlist-badge, #mobile-watchlist-badge').forEach((badge) => {
      badge.textContent = String(count);
      badge.dataset.count = String(count);
    });

    const pill = document.getElementById('open-settings-btn');
    const label = document.getElementById('api-status-label');
    const isLive = API.isLiveMode();
    if (pill && label) {
      pill.classList.toggle('live', isLive);
      label.textContent = isLive ? 'TMDB Live' : 'Demo Mode';
    }
  }

  function setActiveNavRoute(route) {
    document.querySelectorAll('.nav-link, .mobile-drawer__link').forEach((link) => {
      link.classList.toggle('active', link.dataset.route === route);
    });
  }

  function openMobileDrawer() {
    const drawer = document.getElementById('mobile-drawer');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    const btn = document.getElementById('mobile-menu-btn');
    drawer?.classList.add('open');
    backdrop?.classList.add('open');
    drawer?.setAttribute('aria-hidden', 'false');
    btn?.setAttribute('aria-expanded', 'true');
    document.body.classList.add('drawer-open');
  }

  function closeMobileDrawer() {
    const drawer = document.getElementById('mobile-drawer');
    const backdrop = document.getElementById('mobile-drawer-backdrop');
    const btn = document.getElementById('mobile-menu-btn');
    drawer?.classList.remove('open');
    backdrop?.classList.remove('open');
    drawer?.setAttribute('aria-hidden', 'true');
    btn?.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('drawer-open');
  }

  function clearHeroTimer() {
    if (state.heroTimer) {
      clearInterval(state.heroTimer);
      state.heroTimer = null;
    }
  }

  function startHeroTimer() {
    clearHeroTimer();
    if (state.route !== 'home' || state.heroItems.length < 2) return;

    state.heroTimer = setInterval(() => {
      const heroHost = document.getElementById('hero-host');
      if (!heroHost || state.route !== 'home') {
        clearHeroTimer();
        return;
      }
      state.heroIndex = (state.heroIndex + 1) % Math.min(5, state.heroItems.length);
      heroHost.innerHTML = buildHeroSection(state.heroItems, state.heroIndex);
      attachImageFallbacks(heroHost);
    }, 7000);
  }

  async function renderHomeView() {
    clearHeroTimer();

    appRoot.innerHTML = `
      <div id="hero-host">
        <section class="hero" style="min-height: 620px; align-items: flex-end;">
          <div class="container">
            <div style="max-width: 560px; padding-bottom: 3rem;">
              <div class="skeleton-line" style="width: 180px; height: 22px; margin: 0 0 1rem;"></div>
              <div class="skeleton-line" style="width: 85%; height: 48px; margin: 0 0 1rem;"></div>
              <div class="skeleton-line" style="width: 100%; height: 16px; margin: 0 0 0.6rem;"></div>
              <div class="skeleton-line" style="width: 70%; height: 16px; margin: 0;"></div>
            </div>
          </div>
        </section>
      </div>
      <div id="home-trending-host">${buildCarouselSection({ id: 'home-trending', title: 'Trending Now', loading: true })}</div>
      <div id="home-movies-host">${buildCarouselSection({ id: 'home-movies', title: 'Popular Movies', loading: true })}</div>
      <div id="home-tv-host">${buildCarouselSection({ id: 'home-tv', title: 'Top Rated TV Series', loading: true })}</div>
      <section class="section" id="genre-hub-section">
        <div class="container">
          <div class="section__head">
            <div class="section__title-wrap">
              <span class="section__accent-bar" aria-hidden="true"></span>
              <h2 class="section__title">Explore by Genre</h2>
            </div>
            <div class="segmented-control" id="genre-hub-type-toggle">
              <button type="button" class="segmented-btn ${state.homeGenreType === 'movie' ? 'active' : ''}" data-genre-type="movie">Movies</button>
              <button type="button" class="segmented-btn ${state.homeGenreType === 'tv' ? 'active' : ''}" data-genre-type="tv">TV Shows</button>
            </div>
          </div>
          <div class="genre-pills" id="home-genre-pills" style="margin-bottom: 1.5rem;"></div>
          <div class="media-grid" id="home-genre-grid">${buildSkeletonCards(6)}</div>
        </div>
      </section>
    `;

    try {
      const [trendingRes, moviesRes, tvRes] = await Promise.all([
        API.getTrending('all', state.homeTrendingWindow),
        API.getMovies('popular'),
        API.getTVShows('top_rated'),
      ]);

      if (state.route !== 'home') return;

      state.heroItems = trendingRes.results.slice(0, 5);
      state.heroIndex = 0;

      const heroHost = document.getElementById('hero-host');
      if (heroHost) {
        heroHost.innerHTML = buildHeroSection(state.heroItems, state.heroIndex);
        attachImageFallbacks(heroHost);
        startHeroTimer();
      }

      renderHomeTrendingCarousel(trendingRes.results);

      const moviesHost = document.getElementById('home-movies-host');
      if (moviesHost) {
        moviesHost.innerHTML = buildCarouselSection({
          id: 'home-movies',
          title: 'Popular Movies',
          items: moviesRes.results.slice(0, 14),
          toggleHtml: `<a href="#movies" class="btn btn-glass btn-sm">View All</a>`,
        });
        attachImageFallbacks(moviesHost);
      }

      const tvHost = document.getElementById('home-tv-host');
      if (tvHost) {
        tvHost.innerHTML = buildCarouselSection({
          id: 'home-tv',
          title: 'Top Rated TV Series',
          items: tvRes.results.slice(0, 14),
          toggleHtml: `<a href="#tv" class="btn btn-glass btn-sm">View All</a>`,
        });
        attachImageFallbacks(tvHost);
      }

      renderHomeGenreHub();
    } catch (err) {
      showToast(`Failed to load home feed: ${err.message}`);
    }
  }

  function renderHomeTrendingCarousel(items) {
    const host = document.getElementById('home-trending-host');
    if (!host) return;

    const toggleHtml = `
      <div class="segmented-control">
        <button type="button" class="segmented-btn ${state.homeTrendingWindow === 'day' ? 'active' : ''}" data-home-trend-win="day">Today</button>
        <button type="button" class="segmented-btn ${state.homeTrendingWindow === 'week' ? 'active' : ''}" data-home-trend-win="week">This Week</button>
      </div>
    `;

    host.innerHTML = buildCarouselSection({
      id: 'home-trending',
      title: 'Trending Now',
      items: items.slice(0, 12),
      toggleHtml,
      showRank: true,
    });
    attachImageFallbacks(host);
  }

  async function renderHomeGenreHub() {
    const pillsEl = document.getElementById('home-genre-pills');
    const gridEl = document.getElementById('home-genre-grid');
    if (!pillsEl || !gridEl) return;

    const genres = state.homeGenreType === 'tv' ? TV_GENRES : MOVIE_GENRES;
    if (!genres.some((g) => g.id === state.homeGenreId)) {
      state.homeGenreId = genres[0].id;
    }

    pillsEl.innerHTML = genres
      .map(
        (g) => `
        <button
          type="button"
          class="genre-pill ${g.id === state.homeGenreId ? 'active' : ''}"
          data-home-genre="${g.id}"
        >
          ${escapeHtml(g.name)}
        </button>
      `
      )
      .join('');

    gridEl.innerHTML = buildSkeletonCards(6);

    try {
      const res = await API.discoverByGenre(state.homeGenreType, state.homeGenreId);
      if (state.route !== 'home') return;
      if (!res.results.length) {
        gridEl.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;">No titles found for this genre.</p>`;
        return;
      }
      gridEl.innerHTML = res.results.slice(0, 12).map((item) => buildMediaCard(item)).join('');
      attachImageFallbacks(gridEl);
    } catch (err) {
      gridEl.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;">Error loading genre: ${escapeHtml(err.message)}</p>`;
    }
  }

  async function renderCatalogView(type) {
    clearHeroTimer();
    const isTV = type === 'tv';
    const stateKey = isTV ? 'tv' : 'movies';
    const cfg = state[stateKey];
    const genres = isTV ? TV_GENRES : MOVIE_GENRES;
    const categories = isTV
      ? [
          { id: 'popular', label: 'Popular' },
          { id: 'top_rated', label: 'Top Rated' },
          { id: 'airing_today', label: 'Airing Today' },
          { id: 'on_the_air', label: 'On The Air' },
        ]
      : [
          { id: 'popular', label: 'Popular' },
          { id: 'top_rated', label: 'Top Rated' },
          { id: 'now_playing', label: 'Now Playing' },
          { id: 'upcoming', label: 'Upcoming' },
        ];

    const currentYear = new Date().getFullYear();
    const years = Array.from({ length: 18 }, (_, idx) => currentYear - idx);

    appRoot.innerHTML = `
      <div class="page-header">
        <div class="container">
          <h1 class="page-header__title">${isTV ? 'TV Shows' : 'Movies'}</h1>
          <p class="page-header__subtitle">
            ${
              isTV
                ? 'Discover critically acclaimed series, binge-worthy dramas, and sci-fi epics.'
                : 'Browse theatrical releases, timeless classics, and top-rated cinema.'
            }
          </p>
        </div>
      </div>

      <section class="section" style="padding-top: 0;">
        <div class="container">
          <div class="filter-toolbar">
            <div class="segmented-control">
              ${categories
                .map(
                  (c) => `
                <button
                  type="button"
                  class="segmented-btn ${cfg.category === c.id ? 'active' : ''}"
                  data-catalog-cat="${c.id}"
                  data-catalog-type="${type}"
                >
                  ${escapeHtml(c.label)}
                </button>
              `
                )
                .join('')}
            </div>

            <div class="filter-selects">
              <select class="select-control" id="catalog-sort" aria-label="Sort by">
                <option value="popularity.desc" ${cfg.sortBy === 'popularity.desc' ? 'selected' : ''}>Most Popular</option>
                <option value="vote_average.desc" ${cfg.sortBy === 'vote_average.desc' ? 'selected' : ''}>Highest Rated</option>
                <option value="${isTV ? 'first_air_date.desc' : 'primary_release_date.desc'}" ${
                  cfg.sortBy.includes('date') ? 'selected' : ''
                }>Newest Releases</option>
              </select>

              <select class="select-control" id="catalog-year" aria-label="Filter by year">
                <option value="">All Years</option>
                ${years.map((y) => `<option value="${y}" ${String(cfg.year) === String(y) ? 'selected' : ''}>${y}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="genre-pills" style="margin-bottom: 1.75rem;">
            <button type="button" class="genre-pill ${!cfg.genreId ? 'active' : ''}" data-catalog-genre="" data-catalog-type="${type}">
              All Genres
            </button>
            ${genres
              .map(
                (g) => `
              <button
                type="button"
                class="genre-pill ${String(cfg.genreId) === String(g.id) ? 'active' : ''}"
                data-catalog-genre="${g.id}"
                data-catalog-type="${type}"
              >
                ${escapeHtml(g.name)}
              </button>
            `
              )
              .join('')}
          </div>

          <div class="media-grid" id="catalog-grid">${buildSkeletonCards(12)}</div>
          <div id="catalog-load-more-wrap" style="text-align: center; margin-top: 2.25rem;"></div>
        </div>
      </section>
    `;

    document.getElementById('catalog-sort')?.addEventListener('change', (e) => {
      cfg.sortBy = e.target.value;
      cfg.page = 1;
      cfg.items = [];
      loadCatalogPage(type, false);
    });

    document.getElementById('catalog-year')?.addEventListener('change', (e) => {
      cfg.year = e.target.value;
      cfg.page = 1;
      cfg.items = [];
      loadCatalogPage(type, false);
    });

    cfg.page = 1;
    cfg.items = [];
    await loadCatalogPage(type, false);
  }

  async function loadCatalogPage(type, append = false) {
    const isTV = type === 'tv';
    const cfg = state[isTV ? 'tv' : 'movies'];
    const expectedRoute = isTV ? 'tv' : 'movies';
    const grid = document.getElementById('catalog-grid');
    const moreWrap = document.getElementById('catalog-load-more-wrap');
    if (!grid) return;

    if (!append) grid.innerHTML = buildSkeletonCards(12);

    try {
      const res = isTV
        ? await API.getTVShows(cfg.category, {
            page: cfg.page,
            genreId: cfg.genreId,
            sortBy: cfg.sortBy,
            year: cfg.year,
          })
        : await API.getMovies(cfg.category, {
            page: cfg.page,
            genreId: cfg.genreId,
            sortBy: cfg.sortBy,
            year: cfg.year,
          });

      if (state.route !== expectedRoute) return;

      cfg.totalPages = res.total_pages || 1;
      cfg.items = append ? [...cfg.items, ...res.results] : res.results;

      if (!cfg.items.length) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <h3 class="empty-state__title">No matching titles found</h3>
            <p class="empty-state__text">Try clearing your year or genre filters to explore more titles.</p>
            <button type="button" class="btn btn-primary btn-sm" id="reset-catalog-filters">Reset Filters</button>
          </div>
        `;
        document.getElementById('reset-catalog-filters')?.addEventListener('click', () => {
          cfg.genreId = '';
          cfg.year = '';
          cfg.sortBy = 'popularity.desc';
          renderCatalogView(type);
        });
        if (moreWrap) moreWrap.innerHTML = '';
        return;
      }

      grid.innerHTML = cfg.items.map((item) => buildMediaCard(item)).join('');
      attachImageFallbacks(grid);

      if (moreWrap) {
        if (cfg.page < Math.min(cfg.totalPages, 20)) {
          moreWrap.innerHTML = `<button type="button" class="btn btn-glass" id="catalog-load-more-btn">Load More Titles</button>`;
          document.getElementById('catalog-load-more-btn')?.addEventListener('click', () => {
            cfg.page += 1;
            loadCatalogPage(type, true);
          });
        } else {
          moreWrap.innerHTML = '';
        }
      }
    } catch (err) {
      grid.innerHTML = `<p style="color:var(--text-muted);grid-column:1/-1;">Error loading catalog: ${escapeHtml(err.message)}</p>`;
    }
  }

  async function renderTrendingView() {
    clearHeroTimer();
    const cfg = state.trending;

    appRoot.innerHTML = `
      <div class="page-header">
        <div class="container">
          <h1 class="page-header__title">Trending Worldwide</h1>
          <p class="page-header__subtitle">
            The most talked-about movies and television series climbing the global charts right now.
          </p>
        </div>
      </div>

      <section class="section" style="padding-top: 0;">
        <div class="container">
          <div class="filter-toolbar">
            <div class="segmented-control">
              <button type="button" class="segmented-btn ${cfg.mediaType === 'all' ? 'active' : ''}" data-trend-type="all">All</button>
              <button type="button" class="segmented-btn ${cfg.mediaType === 'movie' ? 'active' : ''}" data-trend-type="movie">Movies</button>
              <button type="button" class="segmented-btn ${cfg.mediaType === 'tv' ? 'active' : ''}" data-trend-type="tv">TV Shows</button>
            </div>

            <div class="segmented-control">
              <button type="button" class="segmented-btn ${cfg.timeWindow === 'day' ? 'active' : ''}" data-trend-win="day">Today</button>
              <button type="button" class="segmented-btn ${cfg.timeWindow === 'week' ? 'active' : ''}" data-trend-win="week">This Week</button>
            </div>
          </div>

          <div class="media-grid" id="trending-grid">${buildSkeletonCards(12)}</div>
        </div>
      </section>
    `;

    try {
      const res = await API.getTrending(cfg.mediaType, cfg.timeWindow);
      if (state.route !== 'trending') return;
      cfg.items = res.results;
      const grid = document.getElementById('trending-grid');
      if (grid) {
        grid.innerHTML = cfg.items.map((item, idx) => buildMediaCard(item, { rank: idx + 1 })).join('');
        attachImageFallbacks(grid);
      }
    } catch (err) {
      showToast(`Failed to load trending: ${err.message}`);
    }
  }

  function renderWatchlistView() {
    clearHeroTimer();
    const watchlist = Storage.getWatchlist();
    const favorites = Storage.getFavorites();
    const activeList = state.watchlist.tab === 'favorites' ? favorites : watchlist;

    const filtered = activeList.filter((item) => {
      if (state.watchlist.filter === 'all') return true;
      return item.media_type === state.watchlist.filter;
    });

    const moviesCount = activeList.filter((x) => x.media_type === 'movie').length;
    const tvCount = activeList.filter((x) => x.media_type === 'tv').length;
    const avgScore = activeList.length
      ? (activeList.reduce((acc, x) => acc + Number(x.vote_average || 0), 0) / activeList.length).toFixed(1)
      : '—';

    appRoot.innerHTML = `
      <div class="page-header">
        <div class="container">
          <h1 class="page-header__title">My Watchlist &amp; Favorites</h1>
          <p class="page-header__subtitle">
            Your personal cinema queue saved locally in your browser. Pick up any title right where you left off.
          </p>
        </div>
      </div>

      <section class="section" style="padding-top: 0;">
        <div class="container">
          <div class="stats-row">
            <div class="stat-card">
              <div class="stat-card__label">${state.watchlist.tab === 'favorites' ? 'Favorited Titles' : 'Watchlist Total'}</div>
              <div class="stat-card__value">${activeList.length}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__label">Movies</div>
              <div class="stat-card__value">${moviesCount}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__label">TV Series</div>
              <div class="stat-card__value">${tvCount}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__label">Average Rating</div>
              <div class="stat-card__value">${avgScore}</div>
            </div>
          </div>

          <div class="filter-toolbar">
            <div class="segmented-control">
              <button type="button" class="segmented-btn ${state.watchlist.tab === 'watchlist' ? 'active' : ''}" data-wl-tab="watchlist">
                Watchlist (${watchlist.length})
              </button>
              <button type="button" class="segmented-btn ${state.watchlist.tab === 'favorites' ? 'active' : ''}" data-wl-tab="favorites">
                Favorites (${favorites.length})
              </button>
            </div>

            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.75rem;">
              <div class="segmented-control">
                <button type="button" class="segmented-btn ${state.watchlist.filter === 'all' ? 'active' : ''}" data-wl-filter="all">All</button>
                <button type="button" class="segmented-btn ${state.watchlist.filter === 'movie' ? 'active' : ''}" data-wl-filter="movie">Movies</button>
                <button type="button" class="segmented-btn ${state.watchlist.filter === 'tv' ? 'active' : ''}" data-wl-filter="tv">TV Shows</button>
              </div>
              ${
                activeList.length
                  ? `<button type="button" class="btn btn-glass btn-sm" id="clear-saved-btn">Clear ${
                      state.watchlist.tab === 'favorites' ? 'Favorites' : 'Watchlist'
                    }</button>`
                  : ''
              }
            </div>
          </div>

          ${
            filtered.length
              ? `<div class="media-grid">${filtered.map((item) => buildMediaCard(item)).join('')}</div>`
              : `
            <div class="empty-state">
              <div class="empty-state__icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>
                </svg>
              </div>
              <h3 class="empty-state__title">
                ${
                  activeList.length
                    ? 'No items match this filter'
                    : state.watchlist.tab === 'favorites'
                      ? 'Your Favorites list is empty'
                      : 'Your Watchlist is empty'
                }
              </h3>
              <p class="empty-state__text">
                Tap the bookmark or heart icon on any movie or TV series to save it here for later.
              </p>
              <a href="#trending" class="btn btn-primary">Explore Trending Titles</a>
            </div>
          `
          }
        </div>
      </section>
    `;

    attachImageFallbacks(appRoot);

    document.getElementById('clear-saved-btn')?.addEventListener('click', () => {
      if (state.watchlist.tab === 'favorites') {
        Storage.clearFavorites();
        showToast('Cleared all Favorites');
      } else {
        Storage.clearWatchlist();
        showToast('Cleared Watchlist');
      }
      renderWatchlistView();
    });
  }

  async function renderSearchView(query) {
    clearHeroTimer();
    state.search.query = query || '';

    appRoot.innerHTML = `
      <div class="page-header">
        <div class="container">
          <h1 class="page-header__title">
            ${query ? `Results for “${escapeHtml(query)}”` : 'Search CineVerse'}
          </h1>
          <p class="page-header__subtitle">
            Search across movies, television series, and cast members.
          </p>
        </div>
      </div>

      <section class="section" style="padding-top: 0;">
        <div class="container">
          <div id="search-results-body">${query ? `<div class="media-grid">${buildSkeletonCards(8)}</div>` : ''}</div>
        </div>
      </section>
    `;

    if (!query.trim()) {
      const body = document.getElementById('search-results-body');
      if (body) {
        body.innerHTML = `
          <div class="empty-state">
            <h3 class="empty-state__title">Start typing in the search bar above</h3>
            <p class="empty-state__text">Tip: Press <kbd style="padding:2px 6px;border:1px solid var(--border-medium);border-radius:4px;">/</kbd> anytime to jump straight to search.</p>
          </div>
        `;
      }
      return;
    }

    try {
      const res = await API.searchMulti(query);
      state.search.results = res.results;
      state.search.people = res.people;
      renderSearchResultsBody();
    } catch (err) {
      showToast(`Search failed: ${err.message}`);
    }
  }

  function renderSearchResultsBody() {
    const body = document.getElementById('search-results-body');
    if (!body) return;

    const { results, people, tab } = state.search;
    const movies = results.filter((r) => r.media_type === 'movie');
    const tv = results.filter((r) => r.media_type === 'tv');

    let displayMedia = results;
    if (tab === 'movie') displayMedia = movies;
    if (tab === 'tv') displayMedia = tv;

    const showPeople = tab === 'all' || tab === 'people';

    if (!results.length && !people.length) {
      body.innerHTML = `
        <div class="empty-state">
          <h3 class="empty-state__title">No matches found</h3>
          <p class="empty-state__text">Try another title, keyword, or actor name.</p>
        </div>
      `;
      return;
    }

    body.innerHTML = `
      <div class="filter-toolbar">
        <div class="segmented-control">
          <button type="button" class="segmented-btn ${tab === 'all' ? 'active' : ''}" data-search-tab="all">
            All (${results.length + people.length})
          </button>
          <button type="button" class="segmented-btn ${tab === 'movie' ? 'active' : ''}" data-search-tab="movie">
            Movies (${movies.length})
          </button>
          <button type="button" class="segmented-btn ${tab === 'tv' ? 'active' : ''}" data-search-tab="tv">
            TV Shows (${tv.length})
          </button>
          <button type="button" class="segmented-btn ${tab === 'people' ? 'active' : ''}" data-search-tab="people">
            People (${people.length})
          </button>
        </div>
      </div>

      ${
        tab !== 'people' && displayMedia.length
          ? `<div class="media-grid">${displayMedia.map((item) => buildMediaCard(item)).join('')}</div>`
          : ''
      }

      ${
        showPeople && people.length
          ? `
        <div class="detail-section">
          <h2 class="section__title" style="margin-bottom: 1rem;">Cast &amp; Talent</h2>
          <div class="cast-row">
            ${people
              .map(
                (p) => `
              <button type="button" class="cast-card" data-open-person="${p.id}">
                <img
                  class="cast-card__avatar"
                  src="${escapeHtml(getProfileUrl(p, IMAGE_SIZES.profile))}"
                  alt="${escapeHtml(p.name)}"
                  data-fallback-type="profile"
                  data-fallback-id="${p.id}"
                  data-fallback-title="${escapeHtml(p.name)}"
                />
                <div class="cast-card__name">${escapeHtml(p.name)}</div>
                <div class="cast-card__role">${escapeHtml(p.known_for_department || 'Talent')}</div>
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      `
          : ''
      }
    `;

    attachImageFallbacks(body);
  }

  function parseHash() {
    const raw = window.location.hash.replace(/^#/, '') || 'home';
    const [pathPart, queryPart] = raw.split('?');
    const route = ['home', 'movies', 'tv', 'trending', 'watchlist', 'search'].includes(pathPart)
      ? pathPart
      : 'home';
    const params = new URLSearchParams(queryPart || '');
    return { route, params };
  }

  async function handleRouteChange() {
    const { route, params } = parseHash();
    state.route = route;
    setActiveNavRoute(route);
    closeMobileDrawer();
    window.scrollTo({ top: 0, behavior: 'instant' });

    if (route === 'home') await renderHomeView();
    else if (route === 'movies') await renderCatalogView('movie');
    else if (route === 'tv') await renderCatalogView('tv');
    else if (route === 'trending') await renderTrendingView();
    else if (route === 'watchlist') renderWatchlistView();
    else if (route === 'search') await renderSearchView(params.get('q') || '');
  }

  function setupSearchBar() {
    const input = document.getElementById('nav-search-input');
    const clearBtn = document.getElementById('search-clear-btn');
    const dropdown = document.getElementById('search-dropdown');
    const listEl = document.getElementById('search-dropdown-list');
    const statusEl = document.getElementById('search-dropdown-status');
    const form = document.getElementById('nav-search-form');
    const viewAllBtn = document.getElementById('search-view-all-btn');
    const wrapper = document.getElementById('search-wrapper');

    let debounceTimer = null;
    const closeDropdown = () => dropdown?.classList.remove('open');

    input?.addEventListener('input', () => {
      const val = input.value;
      clearBtn?.classList.toggle('visible', Boolean(val.length));

      clearTimeout(debounceTimer);
      if (val.trim().length < 2) {
        closeDropdown();
        return;
      }

      debounceTimer = setTimeout(async () => {
        try {
          const res = await API.searchMulti(val.trim());
          const combined = [...res.results.slice(0, 5), ...res.people.slice(0, 2)];
          registerMediaItems(res.results);

          if (statusEl) {
            statusEl.textContent = combined.length
              ? `${res.results.length + res.people.length} match${res.results.length + res.people.length === 1 ? '' : 'es'}`
              : 'No quick matches';
          }

          if (listEl) {
            listEl.innerHTML = combined.length
              ? combined
                  .map((hit) => {
                    const isPerson = hit.media_type === 'person';
                    const title = hit.title || hit.name;
                    const year = (hit.release_date || hit.first_air_date || '').slice(0, 4);
                    const img = isPerson
                      ? getProfileUrl(hit, IMAGE_SIZES.profile)
                      : getPosterUrl(hit, IMAGE_SIZES.posterSmall);

                    return `
                      <button
                        type="button"
                        class="search-hit"
                        ${isPerson ? `data-open-person="${hit.id}"` : `data-open-detail="1" data-id="${hit.id}" data-type="${escapeHtml(hit.media_type)}"`}
                      >
                        <img
                          class="search-hit__thumb"
                          src="${escapeHtml(img)}"
                          alt="${escapeHtml(title)}"
                          data-fallback-type="${isPerson ? 'profile' : 'poster'}"
                          data-fallback-id="${hit.id}"
                          data-fallback-title="${escapeHtml(title)}"
                        />
                        <div class="search-hit__info">
                          <div class="search-hit__title">${escapeHtml(title)}</div>
                          <div class="search-hit__meta">
                            <span>${isPerson ? hit.known_for_department || 'Person' : hit.media_type === 'tv' ? 'TV Series' : 'Movie'}</span>
                            ${year ? `<span>· ${escapeHtml(year)}</span>` : ''}
                            ${hit.vote_average ? `<span>· ★ ${Number(hit.vote_average).toFixed(1)}</span>` : ''}
                          </div>
                        </div>
                      </button>
                    `;
                  })
                  .join('')
              : `<div style="padding:1rem;text-align:center;color:var(--text-muted);font-size:0.86rem;">No matches for “${escapeHtml(val.trim())}”</div>`;
            attachImageFallbacks(listEl);
          }

          dropdown?.classList.add('open');
        } catch {
          closeDropdown();
        }
      }, 260);
    });

    clearBtn?.addEventListener('click', () => {
      if (!input) return;
      input.value = '';
      clearBtn.classList.remove('visible');
      closeDropdown();
      input.focus();
    });

    const navigateToFullSearch = () => {
      const q = input?.value.trim() || '';
      closeDropdown();
      window.location.hash = q ? `#search?q=${encodeURIComponent(q)}` : '#search';
    };

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      navigateToFullSearch();
    });

    viewAllBtn?.addEventListener('click', navigateToFullSearch);

    document.addEventListener('click', (e) => {
      if (wrapper && !wrapper.contains(e.target)) {
        closeDropdown();
      }
    });
  }

  function setupSettingsModal() {
    const openBtns = [
      document.getElementById('open-settings-btn'),
      document.getElementById('mobile-settings-btn'),
      document.getElementById('footer-tmdb-btn'),
    ];
    const form = document.getElementById('tmdb-settings-form');
    const input = document.getElementById('tmdb-key-input');
    const feedback = document.getElementById('tmdb-settings-feedback');
    const clearBtn = document.getElementById('tmdb-clear-btn');
    const saveBtn = document.getElementById('tmdb-save-btn');

    openBtns.forEach((btn) =>
      btn?.addEventListener('click', () => {
        closeMobileDrawer();
        if (input) input.value = Storage.getTmdbCredential();
        if (feedback) feedback.textContent = '';
        openModal('settings-modal');
      })
    );

    clearBtn?.addEventListener('click', () => {
      Storage.setTmdbCredential('');
      API.clearCache();
      if (input) input.value = '';
      closeModal('settings-modal');
      showToast('Switched to curated Demo Catalog');
      handleRouteChange();
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const credential = input?.value.trim() || '';
      if (!credential) {
        if (feedback) {
          feedback.style.color = '#fbbf24';
          feedback.textContent = 'Please enter a TMDB API Key (v3) or Read Access Token (v4).';
        }
        return;
      }

      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = 'Testing...';
      }

      try {
        await API.testConnection(credential);
        Storage.setTmdbCredential(credential);
        API.clearCache();
        closeModal('settings-modal');
        showToast('Connected to TMDB Live API!');
        handleRouteChange();
      } catch (err) {
        if (feedback) {
          feedback.style.color = '#fb7185';
          feedback.textContent = `Connection failed (${err.message}). Verify your key and try again.`;
        }
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Test & Connect';
        }
      }
    });
  }

  function syncActionButtonsAcrossDom() {
    document.querySelectorAll('[data-action="watchlist"]').forEach((btn) => {
      const active = Storage.hasInWatchlist(btn.dataset.id, btn.dataset.type);
      btn.classList.toggle('active', active);
      btn.classList.toggle('is-active', active);
      const label = btn.querySelector('span');
      if (label) {
        label.textContent = btn.closest('.hero__actions')
          ? active
            ? 'In Watchlist'
            : 'Add to Watchlist'
          : active
            ? 'In Watchlist'
            : 'Watchlist';
      }
    });

    document.querySelectorAll('[data-action="favorite"]').forEach((btn) => {
      const active = Storage.hasInFavorites(btn.dataset.id, btn.dataset.type);
      btn.classList.toggle('active', active);
      btn.classList.toggle('is-active', active);
      const label = btn.querySelector('span');
      if (label) {
        label.textContent = active ? 'Favorited' : 'Favorite';
      }
    });
  }

  function setupGlobalEvents() {
    const navbar = document.getElementById('navbar');
    const onScroll = () => navbar?.classList.toggle('scrolled', window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileDrawer);
    document.getElementById('mobile-drawer-close')?.addEventListener('click', closeMobileDrawer);
    document.getElementById('mobile-drawer-backdrop')?.addEventListener('click', closeMobileDrawer);

    document.addEventListener('click', (e) => {
      const closeTarget = e.target.closest('[data-close-modal]');
      if (closeTarget) {
        closeModal(closeTarget.dataset.closeModal);
        return;
      }

      if (e.target.classList.contains('modal-backdrop') && e.target.classList.contains('open')) {
        closeModal(e.target.id);
        return;
      }

      const actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        e.stopPropagation();
        const { action, id, type } = actionBtn.dataset;
        const item = getRegisteredMedia(type, id) || { id: Number(id), media_type: type };
        if (action === 'watchlist') {
          const added = Storage.toggleWatchlist(item);
          showToast(added ? `Added “${item.title || item.name || 'Title'}” to Watchlist` : 'Removed from Watchlist');
        } else if (action === 'favorite') {
          const added = Storage.toggleFavorite(item);
          showToast(added ? `Added “${item.title || item.name || 'Title'}” to Favorites` : 'Removed from Favorites');
        }
        if (state.route === 'watchlist') {
          renderWatchlistView();
        }
        return;
      }

      const trailerBtn = e.target.closest('[data-hero-trailer]');
      if (trailerBtn) {
        e.stopPropagation();
        openTrailerModal(trailerBtn.dataset.type, trailerBtn.dataset.id);
        return;
      }

      const personBtn = e.target.closest('[data-open-person]');
      if (personBtn) {
        e.stopPropagation();
        document.getElementById('search-dropdown')?.classList.remove('open');
        openPersonModal(personBtn.dataset.openPerson);
        return;
      }

      const detailTrigger = e.target.closest('[data-open-detail]');
      if (detailTrigger) {
        document.getElementById('search-dropdown')?.classList.remove('open');
        openDetailModal(detailTrigger.dataset.type, detailTrigger.dataset.id);
        return;
      }

      const heroSelect = e.target.closest('[data-hero-select]');
      if (heroSelect) {
        state.heroIndex = Number(heroSelect.dataset.heroSelect);
        const heroHost = document.getElementById('hero-host');
        if (heroHost) {
          heroHost.innerHTML = buildHeroSection(state.heroItems, state.heroIndex);
          attachImageFallbacks(heroHost);
          startHeroTimer();
        }
        return;
      }

      const prevBtn = e.target.closest('[data-carousel-prev]');
      const nextBtn = e.target.closest('[data-carousel-next]');
      if (prevBtn || nextBtn) {
        const id = prevBtn ? prevBtn.dataset.carouselPrev : nextBtn.dataset.carouselNext;
        const track = document.querySelector(`[data-carousel-track="${id}"]`);
        if (track) {
          const delta = Math.max(track.clientWidth * 0.78, 320);
          track.scrollBy({ left: prevBtn ? -delta : delta, behavior: 'smooth' });
        }
        return;
      }

      const homeTrendWin = e.target.closest('[data-home-trend-win]');
      if (homeTrendWin) {
        state.homeTrendingWindow = homeTrendWin.dataset.homeTrendWin;
        API.getTrending('all', state.homeTrendingWindow)
          .then((res) => renderHomeTrendingCarousel(res.results))
          .catch(() => {});
        return;
      }

      const genreTypeBtn = e.target.closest('[data-genre-type]');
      if (genreTypeBtn) {
        state.homeGenreType = genreTypeBtn.dataset.genreType;
        document.querySelectorAll('[data-genre-type]').forEach((b) =>
          b.classList.toggle('active', b.dataset.genreType === state.homeGenreType)
        );
        renderHomeGenreHub();
        return;
      }

      const homeGenreBtn = e.target.closest('[data-home-genre]');
      if (homeGenreBtn) {
        state.homeGenreId = Number(homeGenreBtn.dataset.homeGenre);
        renderHomeGenreHub();
        return;
      }

      const catBtn = e.target.closest('[data-catalog-cat]');
      if (catBtn) {
        const t = catBtn.dataset.catalogType;
        const stateKey = t === 'tv' ? 'tv' : 'movies';
        state[stateKey].category = catBtn.dataset.catalogCat;
        renderCatalogView(t);
        return;
      }

      const catalogGenreBtn = e.target.closest('[data-catalog-genre]');
      if (catalogGenreBtn) {
        const t = catalogGenreBtn.dataset.catalogType;
        const stateKey = t === 'tv' ? 'tv' : 'movies';
        state[stateKey].genreId = catalogGenreBtn.dataset.catalogGenre;
        renderCatalogView(t);
        return;
      }

      const trendTypeBtn = e.target.closest('[data-trend-type]');
      if (trendTypeBtn) {
        state.trending.mediaType = trendTypeBtn.dataset.trendType;
        renderTrendingView();
        return;
      }

      const trendWinBtn = e.target.closest('[data-trend-win]');
      if (trendWinBtn) {
        state.trending.timeWindow = trendWinBtn.dataset.trendWin;
        renderTrendingView();
        return;
      }

      const wlTabBtn = e.target.closest('[data-wl-tab]');
      if (wlTabBtn) {
        state.watchlist.tab = wlTabBtn.dataset.wlTab;
        renderWatchlistView();
        return;
      }

      const wlFilterBtn = e.target.closest('[data-wl-filter]');
      if (wlFilterBtn) {
        state.watchlist.filter = wlFilterBtn.dataset.wlFilter;
        renderWatchlistView();
        return;
      }

      const searchTabBtn = e.target.closest('[data-search-tab]');
      if (searchTabBtn) {
        state.search.tab = searchTabBtn.dataset.searchTab;
        renderSearchResultsBody();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllModals();
        closeMobileDrawer();
        document.getElementById('search-dropdown')?.classList.remove('open');
        return;
      }

      if (
        (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        document.getElementById('nav-search-input')?.focus();
        return;
      }

      if (e.key === 'Enter' && document.activeElement?.matches('.media-card[data-open-detail]')) {
        const card = document.activeElement;
        openDetailModal(card.dataset.type, card.dataset.id);
      }
    });

    window.addEventListener('cineverse:storage-updated', () => {
      updateNavBadgesAndStatus();
      syncActionButtonsAcrossDom();
    });

    window.addEventListener('hashchange', handleRouteChange);
  }

  function init() {
    updateNavBadgesAndStatus();
    setupSearchBar();
    setupSettingsModal();
    setupGlobalEvents();
    handleRouteChange();
  }

  init();
})(window.CineVerse);
