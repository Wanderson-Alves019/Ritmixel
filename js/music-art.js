const FALLBACK_CATALOG = Object.freeze({
  logo: './assets/ritmixel_logo.png',
  queueArtwork: './assets/cade-a-musica.webp',
  defaultArtwork: './assets/padrao.webp',
  defaultArtworkFallback: './assets/padrao-poster.webp',
  artists: [],
});

function isLocalImagePath(value) {
  return typeof value === 'string'
    && value.startsWith('./assets/')
    && !value.includes('..')
    && /\.(?:gif|png|webp|jpe?g)$/i.test(value);
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function validateMusicArtCatalog(input) {
  const source = input && typeof input === 'object' ? input : {};
  const artists = Array.isArray(source.artists) ? source.artists.map((item) => {
    const name = typeof item?.name === 'string' ? item.name.trim().slice(0, 80) : '';
    const image = isLocalImagePath(item?.image) ? item.image : '';
    const aliases = [name, ...(Array.isArray(item?.aliases) ? item.aliases : [])]
      .filter((alias) => typeof alias === 'string')
      .map((alias) => alias.trim().slice(0, 80))
      .filter((alias) => normalizeText(alias).length >= 3);
    if (!name || !image || !aliases.length) return null;
    return {
      name,
      image,
      aliases,
      alt: typeof item.alt === 'string' ? item.alt.slice(0, 160) : `Visual de ${name}`,
      label: typeof item.label === 'string' ? item.label.slice(0, 80) : `${name.toUpperCase()} · VISUALIZADOR`,
      description: typeof item.description === 'string' ? item.description.slice(0, 200) : `Visual de ${name} para a faixa em reprodução.`,
    };
  }).filter(Boolean) : [];

  return {
    logo: isLocalImagePath(source.logo) ? source.logo : FALLBACK_CATALOG.logo,
    queueArtwork: isLocalImagePath(source.queueArtwork) ? source.queueArtwork : FALLBACK_CATALOG.queueArtwork,
    defaultArtwork: isLocalImagePath(source.defaultArtwork) ? source.defaultArtwork : FALLBACK_CATALOG.defaultArtwork,
    defaultArtworkFallback: isLocalImagePath(source.defaultArtworkFallback) ? source.defaultArtworkFallback : FALLBACK_CATALOG.defaultArtworkFallback,
    artists,
  };
}

export function applyBrandLogo(catalog, root = document) {
  const logo = isLocalImagePath(catalog?.logo) ? catalog.logo : FALLBACK_CATALOG.logo;
  root.querySelectorAll('[data-brand-logo]').forEach((element) => {
    if (element.tagName === 'LINK') element.href = logo;
    else element.src = logo;
  });
}

export async function loadMusicArtCatalog() {
  try {
    const response = await fetch(new URL('../assets/data/music-art.json?v=20270101-8', import.meta.url), { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Catálogo indisponível (${response.status})`);
    return validateMusicArtCatalog(await response.json());
  } catch {
    return FALLBACK_CATALOG;
  }
}

export function findArtistArtwork(catalog, searchableValues) {
  const searchableText = normalizeText(Array.isArray(searchableValues) ? searchableValues.join(' ') : searchableValues);
  if (!searchableText) return null;
  return (catalog?.artists || []).find((artist) => artist.aliases.some((alias) => {
    const normalizedAlias = normalizeText(alias);
    return normalizedAlias && searchableText.includes(normalizedAlias);
  })) || null;
}

export function resolveTrackArtwork(catalog, searchableValues, detectedArtist = '') {
  const match = findArtistArtwork(catalog, searchableValues);
  if (match) {
    return {
      image: match.image,
      fallbackImage: catalog?.defaultArtworkFallback || FALLBACK_CATALOG.defaultArtworkFallback,
      alt: match.alt,
      name: `${match.name} na sessão`,
      description: match.description,
      label: match.label,
    };
  }

  const artist = typeof detectedArtist === 'string' ? detectedArtist.trim() : '';
  return {
    image: catalog?.defaultArtwork || FALLBACK_CATALOG.defaultArtwork,
    fallbackImage: catalog?.defaultArtworkFallback || FALLBACK_CATALOG.defaultArtworkFallback,
    alt: 'Visualizador padrão do Ritmixel',
    name: artist ? `${artist} na sessão` : 'Sua trilha, seu universo',
    description: artist ? `Ainda não há GIF cadastrado para ${artist}; o visual padrão está em exibição.` : 'A arte acompanha a faixa que você escolheu.',
    label: 'VISUALIZADOR RITMIXEL',
  };
}

export const DEFAULT_MUSIC_ARTWORK = FALLBACK_CATALOG;
