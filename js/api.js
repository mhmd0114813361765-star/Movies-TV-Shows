/**
 * CineVerse Data Service (TMDB Live API + Curated Demo Fallback)
 */
window.CineVerse = window.CineVerse || {};

(function (CV) {
  const cache = new Map();

  function getCache(key) {
    const entry = cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > CV.CONFIG.CACHE_TTL_MS) {
      cache.delete(key);
      return null;
    }
    return entry.data;
  }

  function setCache(key, data) {
    cache.set(key, { timestamp: Date.now(), data });
    return data;
  }

  function isBearerToken(credential) {
    return credential.startsWith('eyJ') || credential.length > 48;
  }

  async function tmdbFetch(path, params = {}, credentialOverride = null) {
    const credential = credentialOverride ?? CV.Storage.getTmdbCredential();
    if (!credential) {
      throw new Error('NO_CREDENTIAL');
    }

    const url = new URL(`${CV.CONFIG.TMDB_API_BASE}${path}`);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        url.searchParams.set(k, String(v));
      }
    });

    const headers = { Accept: 'application/json' };
    if (isBearerToken(credential)) {
      headers.Authorization = `Bearer ${credential}`;
    } else {
      url.searchParams.set('api_key', credential);
    }

    const cacheKey = `${url.toString()}|${isBearerToken(credential) ? 'bearer' : 'key'}`;
    if (!credentialOverride) {
      const cached = getCache(cacheKey);
      if (cached) return cached;
    }

    const response = await fetch(url.toString(), { headers });
    if (!response.ok) {
      const err = new Error(`TMDB HTTP ${response.status}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    if (!credentialOverride) {
      setCache(cacheKey, data);
    }
    return data;
  }

  function normalizeMedia(item, forcedType = null) {
    const mediaType = forcedType || item.media_type || (item.first_air_date ? 'tv' : 'movie');
    return {
      ...item,
      media_type: mediaType,
      title: item.title || item.name || 'Untitled',
      release_date: item.release_date || item.first_air_date || '',
      genre_names:
        item.genres?.map((g) => g.name) ||
        (item.genre_ids || []).map((id) => CV.GENRE_MAP.get(id)).filter(Boolean),
    };
  }

  function filterAndSortDemo(items, { genreId, sortBy, year } = {}) {
    let list = [...items];

    if (genreId) {
      const gId = Number(genreId);
      list = list.filter((item) => (item.genre_ids || []).includes(gId));
    }

    if (year) {
      list = list.filter((item) => (item.release_date || item.first_air_date || '').startsWith(String(year)));
    }

    if (sortBy === 'vote_average.desc') {
      list.sort((a, b) => b.vote_average - a.vote_average);
    } else if (sortBy === 'primary_release_date.desc' || sortBy === 'first_air_date.desc') {
      list.sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
    } else {
      list.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
    }

    return list.map((item) => normalizeMedia(item));
  }

  CV.API = {
    isLiveMode() {
      return Boolean(CV.Storage.getTmdbCredential());
    },

    clearCache() {
      cache.clear();
    },

    async testConnection(credential) {
      const trimmed = (credential || '').trim();
      if (!trimmed) throw new Error('Please enter an API key or Bearer token.');
      return tmdbFetch('/configuration', {}, trimmed);
    },

    async getTrending(mediaType = 'all', timeWindow = 'week', page = 1) {
      const { DEMO_MOVIES, DEMO_TV, ALL_DEMO_MEDIA } = CV.FallbackData;
      if (!this.isLiveMode()) {
        let pool = ALL_DEMO_MEDIA;
        if (mediaType === 'movie') pool = DEMO_MOVIES;
        if (mediaType === 'tv') pool = DEMO_TV;
        const sorted = [...pool].sort((a, b) =>
          timeWindow === 'day' ? b.vote_average - a.vote_average : b.popularity - a.popularity
        );
        return {
          results: sorted.map((x) => normalizeMedia(x)),
          page: 1,
          total_pages: 1,
          isDemo: true,
        };
      }

      const data = await tmdbFetch(`/trending/${mediaType}/${timeWindow}`, { page });
      return {
        ...data,
        results: (data.results || [])
          .filter((r) => r.media_type !== 'person')
          .map((x) => normalizeMedia(x, mediaType === 'all' ? null : mediaType)),
      };
    },

    async getMovies(category = 'popular', { page = 1, genreId = '', sortBy = 'popularity.desc', year = '' } = {}) {
      const { DEMO_MOVIES } = CV.FallbackData;
      if (!this.isLiveMode()) {
        let list = filterAndSortDemo(DEMO_MOVIES, { genreId, sortBy, year });
        if (category === 'top_rated') {
          list = [...list].sort((a, b) => b.vote_average - a.vote_average);
        } else if (category === 'now_playing' || category === 'upcoming') {
          list = [...list].sort((a, b) => (b.release_date || '').localeCompare(a.release_date || ''));
        }
        return { results: list, page: 1, total_pages: 1, isDemo: true };
      }

      const useDiscover = Boolean(genreId || year || sortBy !== 'popularity.desc');
      const endpoint = useDiscover ? '/discover/movie' : `/movie/${category}`;
      const params = { page };

      if (useDiscover) {
        params.sort_by = sortBy;
        if (genreId) params.with_genres = genreId;
        if (year) params.primary_release_year = year;
        if (sortBy === 'vote_average.desc') params['vote_count.gte'] = 200;
      }

      const data = await tmdbFetch(endpoint, params);
      return {
        ...data,
        results: (data.results || []).map((x) => normalizeMedia(x, 'movie')),
      };
    },

    async getTVShows(category = 'popular', { page = 1, genreId = '', sortBy = 'popularity.desc', year = '' } = {}) {
      const { DEMO_TV } = CV.FallbackData;
      if (!this.isLiveMode()) {
        let list = filterAndSortDemo(DEMO_TV, { genreId, sortBy, year });
        if (category === 'top_rated') {
          list = [...list].sort((a, b) => b.vote_average - a.vote_average);
        } else if (category === 'on_the_air' || category === 'airing_today') {
          list = [...list].sort((a, b) => (b.first_air_date || '').localeCompare(a.first_air_date || ''));
        }
        return { results: list, page: 1, total_pages: 1, isDemo: true };
      }

      const useDiscover = Boolean(genreId || year || sortBy !== 'popularity.desc');
      const endpoint = useDiscover ? '/discover/tv' : `/tv/${category}`;
      const params = { page };

      if (useDiscover) {
        params.sort_by = sortBy === 'primary_release_date.desc' ? 'first_air_date.desc' : sortBy;
        if (genreId) params.with_genres = genreId;
        if (year) params.first_air_date_year = year;
        if (sortBy === 'vote_average.desc') params['vote_count.gte'] = 120;
      }

      const data = await tmdbFetch(endpoint, params);
      return {
        ...data,
        results: (data.results || []).map((x) => normalizeMedia(x, 'tv')),
      };
    },

    async discoverByGenre(mediaType = 'movie', genreId = '', page = 1) {
      const { DEMO_MOVIES, DEMO_TV } = CV.FallbackData;
      if (!this.isLiveMode()) {
        const pool = mediaType === 'tv' ? DEMO_TV : DEMO_MOVIES;
        const results = filterAndSortDemo(pool, { genreId });
        return { results, page: 1, total_pages: 1, isDemo: true };
      }

      const data = await tmdbFetch(`/discover/${mediaType}`, {
        with_genres: genreId,
        sort_by: 'popularity.desc',
        page,
      });
      return {
        ...data,
        results: (data.results || []).map((x) => normalizeMedia(x, mediaType)),
      };
    },

    async searchMulti(query, page = 1) {
      const q = (query || '').trim();
      if (!q) return { results: [], people: [], page: 1, total_pages: 1 };

      if (!this.isLiveMode()) {
        const { ALL_DEMO_MEDIA } = CV.FallbackData;
        const lower = q.toLowerCase();
        const mediaHits = ALL_DEMO_MEDIA.filter((item) => {
          const titleMatch = (item.title || item.name || '').toLowerCase().includes(lower);
          const overviewMatch = (item.overview || '').toLowerCase().includes(lower);
          const castMatch = (item.cast || []).some((c) => c.name.toLowerCase().includes(lower));
          return titleMatch || overviewMatch || castMatch;
        }).map((x) => normalizeMedia(x));

        const personMap = new Map();
        ALL_DEMO_MEDIA.forEach((item) => {
          (item.cast || []).forEach((c) => {
            if (c.name.toLowerCase().includes(lower) && !personMap.has(c.id)) {
              personMap.set(c.id, {
                id: c.id,
                name: c.name,
                media_type: 'person',
                known_for_department: 'Acting',
                known_for: [normalizeMedia(item)],
              });
            }
          });
        });

        return {
          results: mediaHits,
          people: Array.from(personMap.values()),
          page: 1,
          total_pages: 1,
          isDemo: true,
        };
      }

      const data = await tmdbFetch('/search/multi', { query: q, page, include_adult: false });
      const raw = data.results || [];
      return {
        ...data,
        results: raw.filter((r) => r.media_type === 'movie' || r.media_type === 'tv').map((x) => normalizeMedia(x)),
        people: raw.filter((r) => r.media_type === 'person'),
      };
    },

    async getMediaDetails(mediaType, id) {
      const numId = Number(id);
      if (!this.isLiveMode()) {
        const { DEMO_MOVIES, DEMO_TV, ALL_DEMO_MEDIA } = CV.FallbackData;
        const pool = mediaType === 'tv' ? DEMO_TV : DEMO_MOVIES;
        const found = pool.find((x) => x.id === numId) || ALL_DEMO_MEDIA.find((x) => x.id === numId);
        if (!found) throw new Error('Title not found in demo catalog.');

        const samePool = found.media_type === 'tv' ? DEMO_TV : DEMO_MOVIES;
        const similar = samePool
          .filter((x) => x.id !== found.id)
          .sort((a, b) => {
            const overlapA = (a.genre_ids || []).filter((g) => (found.genre_ids || []).includes(g)).length;
            const overlapB = (b.genre_ids || []).filter((g) => (found.genre_ids || []).includes(g)).length;
            return overlapB - overlapA;
          })
          .slice(0, 6)
          .map((x) => normalizeMedia(x));

        return {
          ...normalizeMedia(found),
          genres: (found.genre_ids || []).map((gid) => ({ id: gid, name: CV.GENRE_MAP.get(gid) || 'Drama' })),
          credits: { cast: found.cast || [] },
          videos: { results: [] },
          similar: { results: similar },
          watchProviders: [],
          isDemo: true,
        };
      }

      const data = await tmdbFetch(`/${mediaType}/${numId}`, {
        append_to_response: 'videos,credits,similar,recommendations,watch/providers',
      });

      const usProviders = data['watch/providers']?.results?.US;
      const flatrate = usProviders?.flatrate || usProviders?.rent || [];

      const combinedSimilar = [
        ...(data.recommendations?.results || []),
        ...(data.similar?.results || []),
      ];
      const uniqueSimilar = [];
      const seen = new Set();
      for (const item of combinedSimilar) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          uniqueSimilar.push(normalizeMedia(item, mediaType));
        }
        if (uniqueSimilar.length >= 10) break;
      }

      return {
        ...normalizeMedia(data, mediaType),
        watchProviders: flatrate.slice(0, 6),
        similar: { results: uniqueSimilar },
      };
    },

    async getPersonDetails(personId) {
      const numId = Number(personId);
      if (!this.isLiveMode()) {
        const demoPerson = CV.FallbackData.findDemoPerson(numId);
        if (!demoPerson) throw new Error('Person not found.');
        return {
          ...demoPerson,
          credits: demoPerson.credits.map((x) => normalizeMedia(x)),
          isDemo: true,
        };
      }

      const data = await tmdbFetch(`/person/${numId}`, {
        append_to_response: 'combined_credits',
      });
      const castCredits = (data.combined_credits?.cast || [])
        .filter((c) => c.media_type === 'movie' || c.media_type === 'tv')
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

      const unique = [];
      const seen = new Set();
      for (const c of castCredits) {
        const key = `${c.media_type}-${c.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(normalizeMedia(c));
        }
        if (unique.length >= 12) break;
      }

      return { ...data, credits: unique };
    },
  };
})(window.CineVerse);
