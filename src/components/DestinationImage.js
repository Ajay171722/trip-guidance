import React, { useEffect, useMemo, useRef, useState } from 'react';
import { searchDestinationImage } from '../api';

const CACHE_PREFIX = 'trip-guidance-image:';
const pendingLookups = new Map();
const EMPTY_GALLERY = [];
const TRUSTED_IMAGE_HOSTS = new Set([
  'thumb.wikimedia.org',
  'upload.wikimedia.org',
  'images.unsplash.com',
  'images.pexels.com'
]);
const PLACEHOLDER_PALETTES = {
  beach: ['#d7f0f3', '#f4d8a4', '#248da2', '#f9ba62'],
  mountain: ['#dcebf3', '#b6d2c5', '#527b72', '#f0b765'],
  monument: ['#eee9df', '#cfc6b5', '#796f5e', '#d2a66b'],
  hotel: ['#eee7dc', '#c4aa8d', '#79644f', '#d2a65f'],
  restaurant: ['#f5e4d7', '#ead0b5', '#a6533d', '#d7a348'],
  activity: ['#e7edf5', '#c4d2e0', '#56768f', '#edb75f'],
  temple: ['#f5ead7', '#d8b887', '#94724b', '#c98656'],
  park: ['#e1f0df', '#c2d8af', '#668a64', '#edbd65'],
  museum: ['#e6e9f2', '#c3c9d8', '#66708b', '#d0a76c'],
  city: ['#e3edf2', '#c6d6dd', '#647f8d', '#e3b86e'],
  destination: ['#e7eee8', '#cbd9ce', '#648270', '#e6b96f']
};

const classifyImage = (value, requestedCategory) => {
  if (PLACEHOLDER_PALETTES[requestedCategory]) return requestedCategory;
  const text = String(value || '').toLocaleLowerCase();
  if (/\b(hotel|resort|hostel|guesthouse|stay|palace hotel)\b/.test(text)) return 'hotel';
  if (/\b(restaurant|cafe|café|dhabha|diner|eatery|bistro)\b/.test(text)) return 'restaurant';
  if (/\b(beach|island|coast|shore|lagoon|reef)\b/.test(text)) return 'beach';
  if (/\b(mountain|peak|valley|hill|alps|fuji|pass)\b/.test(text)) return 'mountain';
  if (/\b(temple|shrine|mosque|church|cathedral|basilica|monastery|gurudwara)\b/.test(text)) return 'temple';
  if (/\b(museum|gallery|exhibition)\b/.test(text)) return 'museum';
  if (/\b(park|garden|forest|wildlife|sanctuary|national park)\b/.test(text)) return 'park';
  if (/\b(city|street|market|square|crossing|skyline)\b/.test(text)) return 'city';
  return 'destination';
};

const placeholderFor = (category, query) => {
  const kind = classifyImage(query, category);
  const [sky, ground, foreground, accent] = PLACEHOLDER_PALETTES[kind];
  const scene = {
    beach: `<circle cx="595" cy="150" r="54" fill="${accent}"/><path d="M0 300 Q160 255 320 300 T640 300 T960 300 V500 H0Z" fill="${foreground}"/><path d="M0 365 Q160 320 320 365 T640 365 T960 365" fill="none" stroke="#fff" stroke-width="14" opacity=".8"/><path d="M0 410 Q160 375 320 410 T640 410 T960 410 V500 H0Z" fill="${ground}"/>`,
    mountain: `<circle cx="620" cy="135" r="48" fill="${accent}"/><path d="M0 420 250 155 425 340 605 120 960 465 V500 H0Z" fill="${foreground}"/><path d="m250 155 75 110-77-35-76 85zM605 120l100 135-100-38-85 57z" fill="#fff" opacity=".9"/><path d="M0 430 405 300 650 430 810 285 960 400 V500 H0Z" fill="${ground}"/>`,
    hotel: `<path d="M250 430V205L480 95l230 110v225z" fill="${foreground}"/><path d="M210 210 480 70l270 140z" fill="${accent}"/><path d="M330 260h55v65h-55zm145 0h55v65h-55zm145 0h55v65h-55z" fill="${sky}"/><path d="M440 350h80v80h-80z" fill="${ground}"/>`,
    restaurant: `<circle cx="480" cy="280" r="165" fill="${foreground}"/><circle cx="480" cy="280" r="118" fill="${sky}" stroke="#fff" stroke-width="18"/><circle cx="480" cy="280" r="66" fill="${accent}"/><path d="M245 110v130m-28-130v70m56-70v70m-28 60v170M715 110v160m-35-160q70 40 0 100v100" fill="none" stroke="${foreground}" stroke-width="16" stroke-linecap="round"/>`,
    activity: `<path d="M95 430Q250 350 370 400t260-12 235 15v97H95z" fill="${ground}"/><path d="m140 420 150-180 120 135 175-235 255 280" fill="none" stroke="${foreground}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/><circle cx="475" cy="180" r="25" fill="${accent}"/><path d="m475 210-40 68 45 42 48-47m-51-62 60 25 43-34m-102 75-48 83m55-40 64 74" fill="none" stroke="${foreground}" stroke-width="18" stroke-linecap="round"/>`,
    temple: `<path d="M245 210 480 80l235 130z" fill="${accent}"/><path d="M275 220h410v35H275zm35 45h42v150h-42zm100 0h42v150h-42zm100 0h42v150h-42zm100 0h42v150h-42zM245 420h470v38H245z" fill="${foreground}"/><path d="M410 160q70-100 140 0v42H410z" fill="${ground}"/>`,
    park: `<circle cx="650" cy="145" r="45" fill="${accent}"/><path d="M0 375Q220 270 445 370t515-10v140H0z" fill="${ground}"/><path d="M190 370V220m-75 40 75-120 75 120zm265 105V245m-85 45 85-135 85 135zm280 0V205m-80 45 80-125 80 125z" fill="${foreground}"/>`,
    museum: `<path d="m235 205 245-125 245 125z" fill="${accent}"/><path d="M265 215h430v40H265zm35 45h50v145h-50zm95 0h50v145h-50zm95 0h50v145h-50zm95 0h50v145h-50zm95 0h50v145h-50zM230 415h500v42H230z" fill="${foreground}"/>`,
    city: `<path d="M0 400h110V245h115v155h80V165h125v235h70V220h120v180h95V125h125v275h120v100H0z" fill="${foreground}"/><path d="M145 275h28v28h-28zm0 57h28v28h-28zm190-115h35v35h-35zm0 65h35v35h-35zm255-30h35v35h-35zm190-90h35v35h-35zm0 65h35v35h-35z" fill="${sky}"/>`,
    destination: `<circle cx="650" cy="145" r="48" fill="${accent}"/><path d="M0 385Q210 260 400 365t560-10v145H0z" fill="${ground}"/><path d="m210 375 145-175 140 175zm265 0 145-145 145 145z" fill="${foreground}"/><path d="M0 420h960v80H0z" fill="${sky}" opacity=".55"/>`
  }[kind];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 500"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="${ground}"/></linearGradient></defs><rect width="960" height="500" fill="url(#sky)"/>${scene}<rect y="465" width="960" height="35" fill="${sky}" opacity=".55"/><text x="480" y="485" text-anchor="middle" fill="${foreground}" font-family="sans-serif" font-size="16" letter-spacing="3">${kind.toUpperCase()} IMAGE</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
};

const storageKey = (query) => `${CACHE_PREFIX}${query.trim().toLocaleLowerCase()}`;
const searchQueryFor = (query, category) => {
  const searchTerm = { hotel: 'hotel', restaurant: 'restaurant', activity: 'experience' }[category];
  if (!searchTerm || !query) return query;
  const parts = query.split(',');
  parts[0] = `${parts[0].trim()} ${searchTerm}`;
  return parts.join(', ');
};

const isAllowedImageUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && TRUSTED_IMAGE_HOSTS.has(url.hostname);
  } catch (error) {
    return false;
  }
};

const readCachedImage = (key) => {
  try {
    const value = window.localStorage.getItem(key);
    return value && isAllowedImageUrl(value) ? value : '';
  } catch (error) {
    return '';
  }
};

const saveCachedImage = (key, value) => {
  try {
    window.localStorage.setItem(key, value);
  } catch (error) {
    return;
  }
};

const lookupImage = (query) => {
  const key = query.trim().toLocaleLowerCase();
  if (!pendingLookups.has(key)) {
    const lookup = searchDestinationImage(query)
      .finally(() => pendingLookups.delete(key));
    pendingLookups.set(key, lookup);
  }
  return pendingLookups.get(key);
};

const DestinationImage = ({
  src,
  alt,
  query,
  category,
  imageMetadata,
  imageGallery = EMPTY_GALLERY,
  demoMode = false,
  ...imageProps
}) => {
  const imageRef = useRef(null);
  const [isVisible, setIsVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const [fallbackCandidates, setFallbackCandidates] = useState([]);
  const placeholder = placeholderFor(category, `${query || ''} ${alt || ''}`);
  const searchQuery = searchQueryFor(query, category);
  const databaseImage = query && isAllowedImageUrl(src) ? src : '';
  const isDatabaseImageVerified = imageMetadata?.verificationStatus === 'verified' && Boolean(databaseImage);
  const galleryItems = Array.isArray(imageGallery) ? imageGallery : EMPTY_GALLERY;
  const verifiedGallery = useMemo(() => galleryItems.filter((image) => (
    image?.verificationStatus === 'verified'
      && image.url !== databaseImage
      && isAllowedImageUrl(image.url)
  )), [databaseImage, galleryItems]);
  const fallbackSrc = demoMode
    ? (src || placeholder)
    : isDatabaseImageVerified ? databaseImage : placeholder;
  const [displayedSrc, setDisplayedSrc] = useState(query ? fallbackSrc : (src || placeholder));

  useEffect(() => {
    if (!query || isVisible || !imageRef.current) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setIsVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '160px' });
    observer.observe(imageRef.current);
    return () => observer.disconnect();
  }, [isVisible, query]);

  useEffect(() => {
    if (!query) {
      setDisplayedSrc(src || placeholder);
      setFallbackCandidates(verifiedGallery.map((image) => image.url));
      return undefined;
    }

    let active = true;
    const key = storageKey(searchQuery);
    const cached = demoMode ? '' : readCachedImage(key);
    setFallbackCandidates(verifiedGallery.map((image) => image.url));
    setDisplayedSrc(demoMode ? (src || placeholder) : (isDatabaseImageVerified ? databaseImage : (cached || fallbackSrc)));
    if (demoMode || isDatabaseImageVerified) {
      return () => { active = false; };
    }
    if (!isVisible || cached) return () => { active = false; };

    lookupImage(searchQuery)
      .then(({ imageUrl, imageGallery: gallery = [] }) => {
        if (!active) return;
        const candidates = [imageUrl, ...gallery.map((image) => image.url)]
          .filter((url, index, values) => isAllowedImageUrl(url) && values.indexOf(url) === index);
        setFallbackCandidates(candidates.slice(1));
        if (candidates[0]) saveCachedImage(key, candidates[0]);
        setDisplayedSrc(candidates[0] || fallbackSrc);
      })
      .catch(() => {
        if (active) setDisplayedSrc(fallbackSrc);
      });

    return () => { active = false; };
  }, [databaseImage, demoMode, fallbackSrc, imageGallery, imageMetadata?.verificationStatus, isDatabaseImageVerified, isVisible, placeholder, query, searchQuery, src, verifiedGallery]);

  const handleImageError = () => {
    if (fallbackCandidates.length) {
      setDisplayedSrc(fallbackCandidates[0]);
      setFallbackCandidates(fallbackCandidates.slice(1));
    } else {
      setDisplayedSrc(placeholder);
    }
    if (searchQuery) {
      try {
        window.localStorage.removeItem(storageKey(searchQuery));
      } catch (error) {
        return;
      }
    }
  };

  return (
    <img
      {...imageProps}
      ref={imageRef}
      src={displayedSrc}
      alt={alt}
      loading={imageProps.loading || 'lazy'}
      decoding={imageProps.decoding || 'async'}
      onError={handleImageError}
    />
  );
};

export default DestinationImage;
