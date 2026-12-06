/**
 * CineVerse UI Components & Modal Renderers
 */
window.CineVerse = window.CineVerse || {};

(function (CV) {
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRuntime(minutes) {
    if (!minutes) return '';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  function formatCurrency(num) {
    if (!num || num <= 0) return '—';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(num);
  }

  function getGenreLabel(item) {
    if (item.genre_names?.length) return item.genre_names.slice(0, 2).join(' · ');
    if (item.genres?.length) return item.genres.slice(0, 2).map((g) => g.name).join(' · ');
    if (item.genre_ids?.length) {
      return item.genre_ids
        .map((id) => CV.GENRE_MAP.get(id))
        .filter(Boolean)
        .slice(0, 2)
        .join(' · ');
    }
    return item.media_type === 'tv' ? 'Series' : 'Feature Film';
  }

  function showToast(message) {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span class="toast__dot"></span><span>${escapeHtml(message)}</span>`;
    stack.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'opacity 200ms, transform 200ms';
      setTimeout(() => toast.remove(), 220);
    }, 2600);
  }

  function attachImageFallbacks(root = document) {
    root.querySelectorAll('img[data-fallback-type]').forEach((img) => {
      if (img.dataset.boundFallback) return;
      img.dataset.boundFallback = '1';
      img.addEventListener('error', () => {
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = '1';
        const type = img.dataset.fallbackType;
        const meta = {
          id: img.dataset.fallbackId || '0',
          title: img.dataset.fallbackTitle || 'CineVerse',
          name: img.dataset.fallbackTitle || 'CineVerse',
          release_date: img.dataset.fallbackYear || '',
        };
        if (type === 'backdrop') {
          img.src = CV.Artwork.buildBackdropSvg(meta);
        } else if (type === 'profile') {
          img.src = CV.Artwork.buildProfileSvg({ name: meta.title });
        } else {
          img.src = CV.Artwork.buildPosterSvg(meta);
        }
      });
    });
  }

  const ICONS = {
    star: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.9 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l7.1-1.01L12 2z"/></svg>`,
    bookmark: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
    bookmarkFilled: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`,
    heart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    heartFilled: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`,
    play: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 4l15 8-15 8V4z"/></svg>`,
    info: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>`,
    chevLeft: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="m15 18-6-6 6-6"/></svg>`,
    chevRight: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="m9 18 6-6-6-6"/></svg>`,
  };

  const mediaRegistry = new Map();

  function registerMediaItems(items = []) {
    for (const item of items) {
      const type = item.media_type || (item.first_air_date ? 'tv' : 'movie');
      mediaRegistry.set(`${type}:${item.id}`, { ...item, media_type: type });
    }
  }

  function getRegisteredMedia(mediaType, id) {
    return mediaRegistry.get(`${mediaType}:${id}`);
  }

  function buildMediaCard(item, { rank = null } = {}) {
    const mediaType = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    registerMediaItems([{ ...item, media_type: mediaType }]);

    const title = item.title || item.name || 'Untitled';
    const year = (item.release_date || item.first_air_date || '').slice(0, 4) || 'TBA';
    const rating = item.vote_average ? Number(item.vote_average).toFixed(1) : 'NR';
    const inWatchlist = CV.Storage.hasInWatchlist(item.id, mediaType);
    const inFavorites = CV.Storage.hasInFavorites(item.id, mediaType);
    const posterSrc = CV.Artwork.getPosterUrl(item, CV.IMAGE_SIZES.poster);

    return `
      <article
        class="media-card"
        tabindex="0"
        data-open-detail="1"
        data-id="${item.id}"
        data-type="${escapeHtml(mediaType)}"
        aria-label="${escapeHtml(title)} (${escapeHtml(year)})"
      >
        <div class="media-card__poster-wrap">
          <img
            class="media-card__poster"
            src="${escapeHtml(posterSrc)}"
            alt="${escapeHtml(title)} poster"
            loading="lazy"
            data-fallback-type="poster"
            data-fallback-id="${item.id}"
            data-fallback-title="${escapeHtml(title)}"
            data-fallback-year="${escapeHtml(year)}"
          />
          <span class="media-card__rating">${ICONS.star} ${escapeHtml(rating)}</span>
          <div class="media-card__quick-actions">
            <button
              type="button"
              class="card-action-btn ${inWatchlist ? 'active' : ''}"
              data-action="watchlist"
              data-id="${item.id}"
              data-type="${escapeHtml(mediaType)}"
              title="${inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}"
              aria-label="${inWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}"
            >
              ${inWatchlist ? ICONS.bookmarkFilled : ICONS.bookmark}
            </button>
            <button
              type="button"
              class="card-action-btn ${inFavorites ? 'active' : ''}"
              data-action="favorite"
              data-id="${item.id}"
              data-type="${escapeHtml(mediaType)}"
              title="${inFavorites ? 'Remove from Favorites' : 'Add to Favorites'}"
              aria-label="${inFavorites ? 'Remove from Favorites' : 'Add to Favorites'}"
            >
              ${inFavorites ? ICONS.heartFilled : ICONS.heart}
            </button>
          </div>
          ${rank ? `<span class="media-card__rank">${String(rank).padStart(2, '0')}</span>` : ''}
          <div class="media-card__hover-bar">
            <span class="media-card__type-tag">${mediaType === 'tv' ? 'TV Series' : 'Movie'}</span>
            <span style="font-size:0.78rem;font-weight:600;color:#e2e8f0;">View Details &rarr;</span>
          </div>
        </div>
        <div class="media-card__body">
          <h3 class="media-card__title" title="${escapeHtml(title)}">${escapeHtml(title)}</h3>
          <div class="media-card__sub">
            <span class="media-card__genre">${escapeHtml(getGenreLabel(item))}</span>
            <span>${escapeHtml(year)}</span>
          </div>
        </div>
      </article>
    `;
  }

  function buildSkeletonCards(count = 8) {
    return Array.from({ length: count })
      .map(
        () => `
        <div class="skeleton-card" aria-hidden="true">
          <div class="skeleton-poster"></div>
          <div class="skeleton-line"></div>
          <div class="skeleton-line skeleton-line--short"></div>
        </div>
      `
      )
      .join('');
  }

  function buildCarouselSection({ id, title, items = [], toggleHtml = '', showRank = false, loading = false }) {
    return `
      <section class="section" id="${escapeHtml(id)}">
        <div class="container">
          <div class="section__head">
            <div class="section__title-wrap">
              <span class="section__accent-bar" aria-hidden="true"></span>
              <h2 class="section__title">${escapeHtml(title)}</h2>
            </div>
            ${toggleHtml ? `<div class="section__controls">${toggleHtml}</div>` : ''}
          </div>
          <div class="carousel-shell">
            <button type="button" class="carousel-nav carousel-nav--prev" data-carousel-prev="${escapeHtml(id)}" aria-label="Scroll left">
              ${ICONS.chevLeft}
            </button>
            <div class="carousel-track" data-carousel-track="${escapeHtml(id)}">
              ${
                loading
                  ? buildSkeletonCards(8)
                  : items.map((item, i) => buildMediaCard(item, { rank: showRank ? i + 1 : null })).join('')
              }
            </div>
            <button type="button" class="carousel-nav carousel-nav--next" data-carousel-next="${escapeHtml(id)}" aria-label="Scroll right">
              ${ICONS.chevRight}
            </button>
          </div>
        </div>
      </section>
    `;
  }

  function buildHeroSection(items = [], activeIndex = 0) {
    if (!items.length) return '';
    registerMediaItems(items);

    const spotlight = items.slice(0, 5);
    const current = spotlight[activeIndex % spotlight.length];
    const mediaType = current.media_type || (current.first_air_date ? 'tv' : 'movie');
    const title = current.title || current.name || 'Untitled';
    const year = (current.release_date || current.first_air_date || '').slice(0, 4) || '2025';
    const rating = current.vote_average ? Number(current.vote_average).toFixed(1) : '8.0';
    const genres = getGenreLabel(current).split(' · ').filter(Boolean);
    const backdropUrl = CV.Artwork.getBackdropUrl(current, CV.IMAGE_SIZES.backdropOriginal);
    const inWatchlist = CV.Storage.hasInWatchlist(current.id, mediaType);
    const inFavorites = CV.Storage.hasInFavorites(current.id, mediaType);

    const metaExtras = [];
    if (current.runtime) metaExtras.push(formatRuntime(current.runtime));
    if (current.number_of_seasons) {
      metaExtras.push(`${current.number_of_seasons} Season${current.number_of_seasons > 1 ? 's' : ''}`);
    }

    return `
      <section class="hero" aria-label="Featured spotlight">
        <div class="hero__backdrop">
          <img
            class="hero__backdrop-img"
            src="${escapeHtml(backdropUrl)}"
            alt="${escapeHtml(title)} backdrop"
            data-fallback-type="backdrop"
            data-fallback-id="${current.id}"
            data-fallback-title="${escapeHtml(title)}"
          />
        </div>
        <div class="hero__overlay-bottom"></div>
        <div class="hero__overlay-left"></div>
        <div class="hero__ambient"></div>

        <div class="container hero__container">
          <div class="hero__content">
            <div class="hero__badges">
              <span class="pill-badge pill-badge--spotlight">Trending Spotlight #${(activeIndex % spotlight.length) + 1}</span>
              <span class="pill-badge pill-badge--type">${mediaType === 'tv' ? 'TV Series' : 'Feature Film'}</span>
            </div>

            <h1 class="hero__title">${escapeHtml(title)}</h1>
            ${current.tagline ? `<p class="hero__tagline">${escapeHtml(current.tagline)}</p>` : ''}

            <div class="hero__meta">
              <span class="hero__rating">${ICONS.star} ${escapeHtml(rating)}</span>
              <span class="hero__dot"></span>
              <span>${escapeHtml(year)}</span>
              ${
                metaExtras.length
                  ? `<span class="hero__dot"></span><span>${escapeHtml(metaExtras.join(' · '))}</span>`
                  : ''
              }
            </div>

            <div class="hero__genres">
              ${genres.map((g) => `<span class="genre-chip">${escapeHtml(g)}</span>`).join('')}
            </div>

            <p class="hero__overview">${escapeHtml(current.overview || 'Explore full cast, reviews, and trailer on CineVerse.')}</p>

            <div class="hero__actions">
              <button
                type="button"
                class="btn btn-primary"
                data-hero-trailer="1"
                data-id="${current.id}"
                data-type="${escapeHtml(mediaType)}"
              >
                ${ICONS.play}
                <span>Watch Trailer</span>
              </button>
              <button
                type="button"
                class="btn btn-glass"
                data-open-detail="1"
                data-id="${current.id}"
                data-type="${escapeHtml(mediaType)}"
              >
                ${ICONS.info}
                <span>More Details</span>
              </button>
              <button
                type="button"
                class="btn btn-glass ${inWatchlist ? 'is-active' : ''}"
                data-action="watchlist"
                data-id="${current.id}"
                data-type="${escapeHtml(mediaType)}"
              >
                ${inWatchlist ? ICONS.bookmarkFilled : ICONS.bookmark}
                <span>${inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}</span>
              </button>
              <button
                type="button"
                class="btn btn-glass btn-icon ${inFavorites ? 'is-active' : ''}"
                data-action="favorite"
                data-id="${current.id}"
                data-type="${escapeHtml(mediaType)}"
                aria-label="${inFavorites ? 'Remove from Favorites' : 'Add to Favorites'}"
                title="${inFavorites ? 'Remove from Favorites' : 'Add to Favorites'}"
              >
                ${inFavorites ? ICONS.heartFilled : ICONS.heart}
              </button>
            </div>
          </div>

          <div class="hero__switcher">
            <span class="hero__switcher-label">Featured Tonight</span>
            <div class="hero__thumbs">
              ${spotlight
                .map(
                  (item, idx) => `
                <button
                  type="button"
                  class="hero-thumb ${idx === activeIndex % spotlight.length ? 'active' : ''}"
                  data-hero-select="${idx}"
                  aria-label="Spotlight ${escapeHtml(item.title || item.name)}"
                >
                  <img
                    src="${escapeHtml(CV.Artwork.getPosterUrl(item, CV.IMAGE_SIZES.posterSmall))}"
                    alt="${escapeHtml(item.title || item.name)}"
                    data-fallback-type="poster"
                    data-fallback-id="${item.id}"
                    data-fallback-title="${escapeHtml(item.title || item.name)}"
                  />
                  <span class="hero-thumb__bar"></span>
                </button>
              `
                )
                .join('')}
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.add('open');
    document.body.classList.add('modal-open');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('open');

    if (modalId === 'trailer-modal') {
      const content = document.getElementById('trailer-modal-content');
      if (content) content.innerHTML = '';
    }

    const anyOpen = document.querySelector('.modal-backdrop.open');
    if (!anyOpen) {
      document.body.classList.remove('modal-open');
    }
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop.open').forEach((m) => closeModal(m.id));
  }

  async function openTrailerModal(mediaType, id) {
    const content = document.getElementById('trailer-modal-content');
    if (!content) return;

    content.innerHTML = `
      <div class="trailer-fallback">
        <div style="color:var(--accent-gold);font-weight:700;">Loading Trailer...</div>
      </div>
    `;
    openModal('trailer-modal');

    try {
      const details = await CV.API.getMediaDetails(mediaType, id);
      const videos = details.videos?.results || [];
      const trailer =
        videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
        videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
        videos.find((v) => v.site === 'YouTube');

      if (trailer?.key) {
        content.innerHTML = `
          <iframe
            src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(trailer.key)}?autoplay=1&rel=0"
            title="${escapeHtml(details.title || details.name)} Trailer"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          ></iframe>
        `;
      } else {
        const title = details.title || details.name || 'Movie';
        const ytSearchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} official trailer`)}`;
        content.innerHTML = `
          <div class="trailer-fallback">
            <div class="pill-badge pill-badge--spotlight">Trailer Preview</div>
            <h3 style="font-family:var(--font-display);font-size:1.65rem;">${escapeHtml(title)}</h3>
            <p style="color:var(--text-secondary);max-width:48ch;">
              ${
                CV.API.isLiveMode()
                  ? 'No embedded YouTube trailer was returned by TMDB for this title.'
                  : 'Connect a TMDB API key to stream embedded trailers directly inside CineVerse, or watch the official trailer on YouTube.'
              }
            </p>
            <a href="${ytSearchUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
              ${ICONS.play}
              <span>Search Trailer on YouTube</span>
            </a>
          </div>
        `;
      }
    } catch (err) {
      content.innerHTML = `
        <div class="trailer-fallback">
          <p style="color:var(--text-secondary);">Could not load trailer (${escapeHtml(err.message)}).</p>
        </div>
      `;
    }
  }

  async function openDetailModal(mediaType, id) {
    const container = document.getElementById('detail-modal-content');
    if (!container) return;

    container.innerHTML = `
      <div style="padding: 4.5rem 2rem; text-align: center; color: var(--text-muted);">
        Loading cinematic details...
      </div>
    `;
    openModal('detail-modal');

    try {
      const details = await CV.API.getMediaDetails(mediaType, id);
      registerMediaItems([details]);

      const title = details.title || details.name || 'Untitled';
      const year = (details.release_date || details.first_air_date || '').slice(0, 4) || 'TBA';
      const rating = details.vote_average ? Number(details.vote_average).toFixed(1) : 'NR';
      const inWatchlist = CV.Storage.hasInWatchlist(details.id, mediaType);
      const inFavorites = CV.Storage.hasInFavorites(details.id, mediaType);
      const cast = (details.credits?.cast || []).slice(0, 12);
      const similar = (details.similar?.results || []).slice(0, 8);
      const providers = details.watchProviders || [];

      const runtimeStr = details.runtime
        ? formatRuntime(details.runtime)
        : details.number_of_seasons
          ? `${details.number_of_seasons} Season${details.number_of_seasons > 1 ? 's' : ''} · ${details.number_of_episodes || '—'} Eps`
          : '—';

      container.innerHTML = `
        <div class="detail-hero">
          <img
            class="detail-hero__bg"
            src="${escapeHtml(CV.Artwork.getBackdropUrl(details, CV.IMAGE_SIZES.backdrop))}"
            alt="${escapeHtml(title)}"
            data-fallback-type="backdrop"
            data-fallback-id="${details.id}"
            data-fallback-title="${escapeHtml(title)}"
          />
          <div class="detail-hero__gradient"></div>
        </div>

        <div class="detail-body">
          <div class="detail-top">
            <img
              class="detail-poster"
              src="${escapeHtml(CV.Artwork.getPosterUrl(details, CV.IMAGE_SIZES.poster))}"
              alt="${escapeHtml(title)} poster"
              data-fallback-type="poster"
              data-fallback-id="${details.id}"
              data-fallback-title="${escapeHtml(title)}"
              data-fallback-year="${escapeHtml(year)}"
            />

            <div>
              <div class="hero__badges" style="margin-bottom:0.6rem;">
                <span class="pill-badge pill-badge--type">${mediaType === 'tv' ? 'TV Series' : 'Movie'}</span>
                <span class="pill-badge pill-badge--spotlight">${ICONS.star} ${escapeHtml(rating)} / 10</span>
              </div>

              <h2 class="detail-title" id="detail-modal-title">${escapeHtml(title)}</h2>
              ${details.tagline ? `<p class="detail-tagline">${escapeHtml(details.tagline)}</p>` : ''}

              <div class="detail-stats">
                <span>${escapeHtml(year)}</span>
                <span class="hero__dot"></span>
                <span>${escapeHtml(runtimeStr)}</span>
                ${details.status ? `<span class="hero__dot"></span><span>${escapeHtml(details.status)}</span>` : ''}
              </div>

              <div class="hero__genres" style="margin-bottom:1.15rem;">
                ${(details.genres || []).map((g) => `<span class="genre-chip">${escapeHtml(g.name)}</span>`).join('')}
              </div>

              <div class="hero__actions">
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  data-hero-trailer="1"
                  data-id="${details.id}"
                  data-type="${escapeHtml(mediaType)}"
                >
                  ${ICONS.play}
                  <span>Watch Trailer</span>
                </button>
                <button
                  type="button"
                  class="btn btn-glass btn-sm ${inWatchlist ? 'is-active' : ''}"
                  data-action="watchlist"
                  data-id="${details.id}"
                  data-type="${escapeHtml(mediaType)}"
                >
                  ${inWatchlist ? ICONS.bookmarkFilled : ICONS.bookmark}
                  <span>${inWatchlist ? 'In Watchlist' : 'Watchlist'}</span>
                </button>
                <button
                  type="button"
                  class="btn btn-glass btn-sm ${inFavorites ? 'is-active' : ''}"
                  data-action="favorite"
                  data-id="${details.id}"
                  data-type="${escapeHtml(mediaType)}"
                >
                  ${inFavorites ? ICONS.heartFilled : ICONS.heart}
                  <span>${inFavorites ? 'Favorited' : 'Favorite'}</span>
                </button>
              </div>
            </div>
          </div>

          <div class="detail-section" style="margin-top:0;">
            <h3 class="detail-section__title">Synopsis</h3>
            <p style="color:var(--text-secondary);line-height:1.7;">
              ${escapeHtml(details.overview || 'No synopsis available.')}
            </p>
          </div>

          <div class="detail-facts">
            <div>
              <div class="detail-fact__label">Release Date</div>
              <div class="detail-fact__value">${escapeHtml(details.release_date || details.first_air_date || 'TBA')}</div>
            </div>
            <div>
              <div class="detail-fact__label">User Score</div>
              <div class="detail-fact__value">${escapeHtml(rating)} (${Number(details.vote_count || 0).toLocaleString()} votes)</div>
            </div>
            ${
              mediaType === 'movie'
                ? `
              <div>
                <div class="detail-fact__label">Budget</div>
                <div class="detail-fact__value">${escapeHtml(formatCurrency(details.budget))}</div>
              </div>
              <div>
                <div class="detail-fact__label">Box Office</div>
                <div class="detail-fact__value">${escapeHtml(formatCurrency(details.revenue))}</div>
              </div>
            `
                : `
              <div>
                <div class="detail-fact__label">Seasons</div>
                <div class="detail-fact__value">${escapeHtml(details.number_of_seasons || '—')}</div>
              </div>
              <div>
                <div class="detail-fact__label">Episodes</div>
                <div class="detail-fact__value">${escapeHtml(details.number_of_episodes || '—')}</div>
              </div>
            `
            }
          </div>

          ${
            providers.length
              ? `
            <div class="detail-section">
              <h3 class="detail-section__title">Where to Stream (US)</h3>
              <div class="providers-row">
                ${providers
                  .map(
                    (p) => `
                  <div class="provider-badge">
                    ${p.logo_path ? `<img src="${CV.CONFIG.TMDB_IMAGE_BASE}/${CV.IMAGE_SIZES.logo}${escapeHtml(p.logo_path)}" alt="${escapeHtml(p.provider_name)}" />` : ''}
                    <span>${escapeHtml(p.provider_name)}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
              : ''
          }

          ${
            cast.length
              ? `
            <div class="detail-section">
              <h3 class="detail-section__title">Top Cast</h3>
              <div class="cast-row">
                ${cast
                  .map(
                    (person) => `
                  <button type="button" class="cast-card" data-open-person="${person.id}">
                    <img
                      class="cast-card__avatar"
                      src="${escapeHtml(CV.Artwork.getProfileUrl(person, CV.IMAGE_SIZES.profile))}"
                      alt="${escapeHtml(person.name)}"
                      loading="lazy"
                      data-fallback-type="profile"
                      data-fallback-id="${person.id}"
                      data-fallback-title="${escapeHtml(person.name)}"
                    />
                    <div class="cast-card__name">${escapeHtml(person.name)}</div>
                    <div class="cast-card__role">${escapeHtml(person.character || '')}</div>
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          `
              : ''
          }

          ${
            similar.length
              ? `
            <div class="detail-section">
              <h3 class="detail-section__title">More Like This</h3>
              <div class="carousel-track" style="padding-bottom:0.5rem;">
                ${similar.map((s) => buildMediaCard(s)).join('')}
              </div>
            </div>
          `
              : ''
          }
        </div>
      `;

      attachImageFallbacks(container);
      const dialog = document.getElementById('detail-modal-dialog');
      if (dialog) dialog.scrollTop = 0;
    } catch (err) {
      container.innerHTML = `
        <div style="padding:3rem 2rem;text-align:center;">
          <p style="color:var(--text-secondary);">Unable to load details: ${escapeHtml(err.message)}</p>
        </div>
      `;
    }
  }

  async function openPersonModal(personId) {
    const container = document.getElementById('person-modal-content');
    if (!container) return;

    container.innerHTML = `<div style="padding:3rem;text-align:center;color:var(--text-muted);">Loading biography...</div>`;
    openModal('person-modal');

    try {
      const person = await CV.API.getPersonDetails(personId);
      const credits = person.credits || [];

      container.innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:1.5rem;align-items:center;margin-bottom:1.75rem;">
          <img
            src="${escapeHtml(CV.Artwork.getProfileUrl(person, CV.IMAGE_SIZES.profile))}"
            alt="${escapeHtml(person.name)}"
            style="width:112px;height:112px;border-radius:50%;object-fit:cover;border:2px solid var(--border-medium);"
            data-fallback-type="profile"
            data-fallback-id="${person.id}"
            data-fallback-title="${escapeHtml(person.name)}"
          />
          <div style="flex:1;min-width:220px;">
            <span class="pill-badge pill-badge--spotlight" style="margin-bottom:0.5rem;">
              ${escapeHtml(person.known_for_department || 'Talent')}
            </span>
            <h2 style="font-family:var(--font-display);font-size:1.85rem;font-weight:800;">${escapeHtml(person.name)}</h2>
            <div style="color:var(--text-muted);font-size:0.88rem;margin-top:0.35rem;">
              ${[person.birthday ? `Born ${person.birthday}` : null, person.place_of_birth].filter(Boolean).map(escapeHtml).join(' · ')}
            </div>
          </div>
        </div>

        <div style="margin-bottom:1.75rem;">
          <h3 class="detail-section__title">Biography</h3>
          <p style="color:var(--text-secondary);font-size:0.94rem;line-height:1.7;max-height:200px;overflow-y:auto;">
            ${escapeHtml(person.biography || 'No biography available for this person.')}
          </p>
        </div>

        ${
          credits.length
            ? `
          <div>
            <h3 class="detail-section__title">Known For</h3>
            <div class="media-grid" style="grid-template-columns:repeat(auto-fill, minmax(150px, 1fr));">
              ${credits.slice(0, 8).map((c) => buildMediaCard(c)).join('')}
            </div>
          </div>
        `
            : ''
        }
      `;

      attachImageFallbacks(container);
    } catch (err) {
      container.innerHTML = `<div style="padding:2rem;text-align:center;">Unable to load profile: ${escapeHtml(err.message)}</div>`;
    }
  }

  CV.Components = {
    escapeHtml,
    showToast,
    attachImageFallbacks,
    registerMediaItems,
    getRegisteredMedia,
    buildMediaCard,
    buildSkeletonCards,
    buildCarouselSection,
    buildHeroSection,
    openModal,
    closeModal,
    closeAllModals,
    openTrailerModal,
    openDetailModal,
    openPersonModal,
  };
})(window.CineVerse);
