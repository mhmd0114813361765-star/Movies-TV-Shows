/**
 * CineVerse Image & Fallback Artwork Helpers
 */
window.CineVerse = window.CineVerse || {};

(function (CV) {
  const PALETTES = [
    ['#1e1b4b', '#7c3aed', '#38bdf8'],
    ['#1c1917', '#ea580c', '#fbbf24'],
    ['#090d16', '#2563eb', '#22d3ee'],
    ['#1f102e', '#db2777', '#8b5cf6'],
    ['#071a1c', '#0d9488', '#38bdf8'],
    ['#18181b', '#dc2626', '#f59e0b'],
    ['#0f172a', '#6366f1', '#c084fc'],
  ];

  function hashSeed(input) {
    const str = String(input || 'cineverse');
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function encodeSvgDataUri(svg) {
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
  }

  function buildPosterSvg(item) {
    const title = item.title || item.name || 'CineVerse';
    const year = (item.release_date || item.first_air_date || '').slice(0, 4);
    const seed = hashSeed(`${item.id}-${title}`);
    const palette = item.palette || PALETTES[seed % PALETTES.length];
    const [bg, c1, c2] = palette;

    const words = title.split(/\s+/);
    const line1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
    const line2 = words.slice(Math.ceil(words.length / 2)).join(' ');

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bg}"/>
            <stop offset="60%" stop-color="#080c1c"/>
            <stop offset="100%" stop-color="#04060e"/>
          </linearGradient>
          <radialGradient id="orb" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stop-color="${c2}"/>
            <stop offset="55%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="400" height="600" fill="url(#bg)"/>
        <circle cx="200" cy="230" r="120" fill="url(#orb)" opacity="0.85"/>
        <text x="36" y="476" fill="${c2}" font-family="system-ui, sans-serif" font-size="13" font-weight="700" letter-spacing="3">${escapeXml(year || 'CINEVERSE')}</text>
        <text x="36" y="514" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="24" font-weight="800">${escapeXml(line1.slice(0, 20))}</text>
        ${line2 ? `<text x="36" y="546" fill="#cbd5e1" font-family="system-ui, sans-serif" font-size="20" font-weight="700">${escapeXml(line2.slice(0, 24))}</text>` : ''}
      </svg>
    `.trim();

    return encodeSvgDataUri(svg);
  }

  function buildBackdropSvg(item) {
    const title = item.title || item.name || 'CineVerse';
    const seed = hashSeed(`bg-${item.id}-${title}`);
    const palette = item.palette || PALETTES[seed % PALETTES.length];
    const [bg, c1, c2] = palette;

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#050712"/>
            <stop offset="48%" stop-color="${bg}"/>
            <stop offset="100%" stop-color="#070b18"/>
          </linearGradient>
          <radialGradient id="flare1" cx="72%" cy="32%" r="48%">
            <stop offset="0%" stop-color="${c2}" stop-opacity="0.58"/>
            <stop offset="45%" stop-color="${c1}" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#050712" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#sky)"/>
        <rect width="1280" height="720" fill="url(#flare1)"/>
      </svg>
    `.trim();

    return encodeSvgDataUri(svg);
  }

  function buildProfileSvg(person) {
    const name = person?.name || 'Actor';
    const seed = hashSeed(name);
    const [, c1, c2] = PALETTES[seed % PALETTES.length];
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 185 185" width="185" height="185">
        <defs>
          <linearGradient id="av" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${c1}"/>
            <stop offset="100%" stop-color="${c2}"/>
          </linearGradient>
        </defs>
        <rect width="185" height="185" fill="#0f172a"/>
        <circle cx="92.5" cy="92.5" r="88" fill="url(#av)" opacity="0.28"/>
        <text x="92.5" y="106" text-anchor="middle" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="56" font-weight="800">${escapeXml(initials)}</text>
      </svg>
    `.trim();

    return encodeSvgDataUri(svg);
  }

  function getPosterUrl(item, size = CV.IMAGE_SIZES.poster) {
    if (item?.poster_path && item.poster_path.startsWith('/')) {
      return `${CV.CONFIG.TMDB_IMAGE_BASE}/${size}${item.poster_path}`;
    }
    return buildPosterSvg(item || {});
  }

  function getBackdropUrl(item, size = CV.IMAGE_SIZES.backdrop) {
    if (item?.backdrop_path && item.backdrop_path.startsWith('/')) {
      return `${CV.CONFIG.TMDB_IMAGE_BASE}/${size}${item.backdrop_path}`;
    }
    if (item?.poster_path && item.poster_path.startsWith('/')) {
      return `${CV.CONFIG.TMDB_IMAGE_BASE}/w1280${item.poster_path}`;
    }
    return buildBackdropSvg(item || {});
  }

  function getProfileUrl(person, size = CV.IMAGE_SIZES.profile) {
    if (person?.profile_path && person.profile_path.startsWith('/')) {
      return `${CV.CONFIG.TMDB_IMAGE_BASE}/${size}${person.profile_path}`;
    }
    return buildProfileSvg(person || {});
  }

  CV.Artwork = {
    buildPosterSvg,
    buildBackdropSvg,
    buildProfileSvg,
    getPosterUrl,
    getBackdropUrl,
    getProfileUrl,
  };
})(window.CineVerse);
