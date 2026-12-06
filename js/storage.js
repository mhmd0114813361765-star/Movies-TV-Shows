/**
 * CineVerse LocalStorage Manager
 */
window.CineVerse = window.CineVerse || {};

(function (CV) {
  const KEYS = {
    WATCHLIST: 'cineverse_watchlist_v1',
    FAVORITES: 'cineverse_favorites_v1',
    TMDB_CREDENTIAL: 'cineverse_tmdb_credential_v1',
  };

  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  function normalizeSavedItem(item) {
    const mediaType = item.media_type || (item.first_air_date ? 'tv' : 'movie');
    return {
      id: Number(item.id),
      media_type: mediaType,
      title: item.title || item.name || 'Untitled',
      poster_path: item.poster_path || null,
      backdrop_path: item.backdrop_path || null,
      vote_average: Number(item.vote_average || 0),
      release_date: item.release_date || item.first_air_date || '',
      genre_ids: item.genre_ids || (item.genres ? item.genres.map((g) => g.id) : []),
      overview: item.overview || '',
      savedAt: item.savedAt || Date.now(),
    };
  }

  function emitUpdate() {
    window.dispatchEvent(new CustomEvent('cineverse:storage-updated'));
  }

  CV.Storage = {
    getWatchlist() {
      return safeReadJSON(KEYS.WATCHLIST, []);
    },

    getFavorites() {
      return safeReadJSON(KEYS.FAVORITES, []);
    },

    hasInWatchlist(id, mediaType) {
      return this.getWatchlist().some((x) => x.id === Number(id) && x.media_type === mediaType);
    },

    hasInFavorites(id, mediaType) {
      return this.getFavorites().some((x) => x.id === Number(id) && x.media_type === mediaType);
    },

    toggleWatchlist(item) {
      const list = this.getWatchlist();
      const mediaType = item.media_type || (item.first_air_date ? 'tv' : 'movie');
      const idx = list.findIndex((x) => x.id === Number(item.id) && x.media_type === mediaType);
      let added = false;

      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.unshift(normalizeSavedItem({ ...item, media_type: mediaType }));
        added = true;
      }

      safeWriteJSON(KEYS.WATCHLIST, list);
      emitUpdate();
      return added;
    },

    toggleFavorite(item) {
      const list = this.getFavorites();
      const mediaType = item.media_type || (item.first_air_date ? 'tv' : 'movie');
      const idx = list.findIndex((x) => x.id === Number(item.id) && x.media_type === mediaType);
      let added = false;

      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.unshift(normalizeSavedItem({ ...item, media_type: mediaType }));
        added = true;
      }

      safeWriteJSON(KEYS.FAVORITES, list);
      emitUpdate();
      return added;
    },

    clearWatchlist() {
      safeWriteJSON(KEYS.WATCHLIST, []);
      emitUpdate();
    },

    clearFavorites() {
      safeWriteJSON(KEYS.FAVORITES, []);
      emitUpdate();
    },

    getTmdbCredential() {
      try {
        const saved = localStorage.getItem(KEYS.TMDB_CREDENTIAL);
        return (saved || CV.CONFIG.DEFAULT_TMDB_CREDENTIAL || '').trim();
      } catch {
        return (CV.CONFIG.DEFAULT_TMDB_CREDENTIAL || '').trim();
      }
    },

    setTmdbCredential(credential) {
      try {
        const trimmed = (credential || '').trim();
        if (trimmed) {
          localStorage.setItem(KEYS.TMDB_CREDENTIAL, trimmed);
        } else {
          localStorage.removeItem(KEYS.TMDB_CREDENTIAL);
        }
        emitUpdate();
      } catch {
        // Ignore storage error
      }
    },
  };
})(window.CineVerse);
