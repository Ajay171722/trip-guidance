let googleMapsPromise;

export const googleMapsKeyAvailable = Boolean(process.env.REACT_APP_GOOGLE_MAPS_API_KEY);

export const loadGoogleMapsApi = () => {
  if (window.google?.maps?.places) return Promise.resolve(window.google.maps);
  if (!googleMapsKeyAvailable) {
    return Promise.reject(new Error('Google Maps is not configured.'));
  }
  if (googleMapsPromise) return googleMapsPromise;

  googleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const params = new URLSearchParams({
      key: process.env.REACT_APP_GOOGLE_MAPS_API_KEY,
      libraries: 'places',
      v: 'weekly'
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.defer = true;
    script.dataset.tripGoogleMaps = 'true';
    script.onload = () => {
      if (window.google?.maps?.places) resolve(window.google.maps);
      else reject(new Error('Google Maps loaded without the Places library.'));
    };
    script.onerror = () => reject(new Error('Google Maps could not be loaded. Check the API key and enabled APIs.'));
    document.head.appendChild(script);
  }).catch((error) => {
    googleMapsPromise = null;
    throw error;
  });

  return googleMapsPromise;
};
