const CACHE_TTL = 24 * 60 * 60 * 1000;
const MAX_CACHE_SIZE = 2000;
const MAX_GALLERY_IMAGES = 4;
const MAX_PROVIDER_ATTEMPTS = 3;
const imageCache = new Map();
const pendingSearches = new Map();
const imageOwners = new Map();
const GENERIC_TOKENS = new Set([
  'a', 'at', 'and', 'city', 'in', 'of', 'the', 'to', 'view', 'views'
]);

const normalize = (value) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const normalizeImageQuery = (value) => normalize(value).slice(0, 200);

const remember = (key, result) => {
  if (imageCache.size >= MAX_CACHE_SIZE) {
    imageCache.delete(imageCache.keys().next().value);
  }
  imageCache.set(key, { result, expiresAt: Date.now() + CACHE_TTL });
};

const scoreImage = (page, query) => {
  const title = normalize(String(page.title || '').replace(/^file:/i, ''));
  const queryParts = query.split(',').map((part) => normalize(part)).filter(Boolean);
  const entityTokens = (queryParts[0] || '').split(' ').filter((token) => (
    token.length > 1 && !GENERIC_TOKENS.has(token)
  ));
  const titleTokens = new Set(title.split(' '));
  const entityMatches = entityTokens.filter((token) => titleTokens.has(token)).length;
  if (entityMatches < Math.max(1, Math.ceil(entityTokens.length * 0.6))) return -1;

  const contextTokens = queryParts.slice(1).flatMap((part) => part.split(' '))
    .filter((token) => token.length > 2 && !GENERIC_TOKENS.has(token));
  const contextMatches = contextTokens.filter((token) => titleTokens.has(token)).length;
  const entityPhrase = normalize(queryParts[0]);
  return entityMatches * 10
    + contextMatches
    + (entityPhrase && title.includes(entityPhrase) ? 15 : 0);
};

const cleanMetadata = (value) => String(value || '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&#160;/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 500);

const getImageAsset = (page) => {
  const image = page.imageinfo?.[0];
  if (!/^image\/(?:jpeg|png|webp)$/i.test(image?.mime || '')) return '';
  const url = image.thumburl || image.url || '';
  if (!/^https:\/\/(?:thumb|upload)\.wikimedia\.org\//i.test(url)) return '';

  const metadata = image.extmetadata || {};
  return {
    url,
    source: 'Wikimedia Commons',
    sourceUrl: image.descriptionurl || '',
    attribution: cleanMetadata(metadata.Artist?.value),
    license: cleanMetadata(metadata.LicenseShortName?.value),
    verificationStatus: 'provider-confirmed',
    verifiedAt: null
  };
};

const requestCommonsPayload = async (url, fetcher) => {
  let lastError;
  for (let attempt = 0; attempt < MAX_PROVIDER_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetcher(url, {
        headers: { 'User-Agent': 'TRIP-Guidance/1.0 (destination image lookup)' },
        signal: AbortSignal.timeout(10000)
      });
      if (response.ok) return await response.json();

      const error = new Error('Wikimedia Commons image search failed.');
      error.status = response.status === 429 || response.status >= 500 ? 503 : 502;
      error.providerStatus = response.status;
      lastError = error;
      if (response.status !== 429 && response.status < 500) throw error;

      const retryAfter = Number(response.headers?.get?.('retry-after'));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 5000)
        : 500 * (attempt + 1);
      if (attempt + 1 < MAX_PROVIDER_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    } catch (error) {
      if (error.status) throw error;
      lastError = error;
      if (attempt + 1 < MAX_PROVIDER_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
    }
  }
  throw lastError || new Error('Wikimedia Commons image search failed.');
};

const searchCommonsImage = async (rawQuery, fetcher = fetch) => {
  const query = String(rawQuery || '').trim().slice(0, 200);
  if (!query) return null;

  const cacheKey = normalizeImageQuery(query);
  const cached = imageCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.result;
  if (pendingSearches.has(cacheKey)) return pendingSearches.get(cacheKey);

  const search = (async () => {
    const parameters = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: query,
      gsrnamespace: '6',
      gsrlimit: '20',
      prop: 'imageinfo',
      iiprop: 'url|mime|extmetadata',
      iiurlwidth: '1200',
      format: 'json'
    });
    const payload = await requestCommonsPayload(
      `https://commons.wikimedia.org/w/api.php?${parameters}`,
      fetcher
    );
    const candidates = Object.values(payload.query?.pages || [])
      .map((page) => ({ asset: getImageAsset(page), score: scoreImage(page, query) }))
      .filter((candidate) => candidate.asset && candidate.score >= 0)
      .sort((left, right) => right.score - left.score);
    const owner = cacheKey;
    const gallery = [];
    const bestScore = candidates[0]?.score ?? -1;
    candidates.filter((candidate) => candidate.score >= bestScore - 8).forEach(({ asset }) => {
      if (gallery.length >= MAX_GALLERY_IMAGES) return;
      const ownerForImage = imageOwners.get(asset.url);
      if (ownerForImage && ownerForImage !== owner) return;
      imageOwners.set(asset.url, owner);
      gallery.push(asset);
    });
    const result = gallery.length
      ? {
        imageUrl: gallery[0].url,
        imageMetadata: Object.fromEntries(
          Object.entries(gallery[0]).filter(([key]) => key !== 'url')
        ),
        imageGallery: gallery.slice(1)
      }
      : null;
    remember(cacheKey, result);
    return result;
  })();

  pendingSearches.set(cacheKey, search);
  try {
    return await search;
  } finally {
    pendingSearches.delete(cacheKey);
  }
};

module.exports = { normalizeImageQuery, searchCommonsImage };
