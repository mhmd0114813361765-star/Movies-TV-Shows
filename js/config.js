/**
 * CineVerse Configuration & TMDB Constants
 */
window.CineVerse = window.CineVerse || {};

(function (CV) {
  const CONFIG = {
    APP_NAME: 'CineVerse',
    TMDB_API_BASE: 'https://api.themoviedb.org/3',
    TMDB_IMAGE_BASE: 'https://image.tmdb.org/t/p',
    DEFAULT_TMDB_CREDENTIAL: '',
    CACHE_TTL_MS: 5 * 60 * 1000,
  };

  const IMAGE_SIZES = {
    poster: 'w500',
    posterSmall: 'w342',
    backdrop: 'w1280',
    backdropOriginal: 'original',
    profile: 'w185',
    logo: 'w92',
  };

  const MOVIE_GENRES = [
    { id: 28, name: 'Action' },
    { id: 12, name: 'Adventure' },
    { id: 16, name: 'Animation' },
    { id: 35, name: 'Comedy' },
    { id: 80, name: 'Crime' },
    { id: 18, name: 'Drama' },
    { id: 14, name: 'Fantasy' },
    { id: 36, name: 'History' },
    { id: 27, name: 'Horror' },
    { id: 9648, name: 'Mystery' },
    { id: 878, name: 'Sci-Fi' },
    { id: 53, name: 'Thriller' },
  ];

  const TV_GENRES = [
    { id: 10759, name: 'Action & Adventure' },
    { id: 16, name: 'Animation' },
    { id: 35, name: 'Comedy' },
    { id: 80, name: 'Crime' },
    { id: 18, name: 'Drama' },
    { id: 9648, name: 'Mystery' },
    { id: 10765, name: 'Sci-Fi & Fantasy' },
    { id: 10768, name: 'War & Politics' },
  ];

  const GENRE_MAP = new Map([
    ...MOVIE_GENRES.map((g) => [g.id, g.name]),
    ...TV_GENRES.map((g) => [g.id, g.name]),
    [10749, 'Romance'],
    [10751, 'Family'],
    [10752, 'War'],
    [99, 'Documentary'],
    [37, 'Western'],
  ]);

  CV.CONFIG = CONFIG;
  CV.IMAGE_SIZES = IMAGE_SIZES;
  CV.MOVIE_GENRES = MOVIE_GENRES;
  CV.TV_GENRES = TV_GENRES;
  CV.GENRE_MAP = GENRE_MAP;
})(window.CineVerse);
