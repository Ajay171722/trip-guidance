import React, { useEffect, useRef, useState } from 'react';
import { FaExternalLinkAlt, FaMapMarkerAlt, FaStar } from 'react-icons/fa';
import { googleMapsKeyAvailable, loadGoogleMapsApi } from '../utils/googleMaps';
import './GoogleCityExplorer.css';

const placeCategories = [
  { id: 'tourist_attraction', label: 'Attractions' },
  { id: 'restaurant', label: 'Restaurants' },
  { id: 'lodging', label: 'Hotels' },
  { id: 'park', label: 'Parks' },
  { id: 'shopping_mall', label: 'Shopping' }
];

const googleSearchUrl = (city) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(city)}`;

const GoogleCityExplorer = ({ city }) => {
  const mapElementRef = useRef(null);
  const mapRef = useRef(null);
  const markerRefs = useRef([]);
  const [category, setCategory] = useState(placeCategories[0]);
  const [places, setPlaces] = useState([]);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    markerRefs.current.forEach((marker) => marker.setMap(null));
    markerRefs.current = [];
    mapRef.current = null;
    setPlaces([]);
    setSelectedPlace(null);
    setError('');
    setMapReady(false);

    if (!googleMapsKeyAvailable) {
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    loadGoogleMapsApi()
      .then((maps) => {
        if (cancelled || !mapElementRef.current) return;

        const geocoder = new maps.Geocoder();
        geocoder.geocode({ address: city }, (geocodeResults, geocodeStatus) => {
          if (cancelled) return;
          if (geocodeStatus !== 'OK' || !geocodeResults?.[0]?.geometry?.location) {
            setError(geocodeStatus === 'ZERO_RESULTS'
              ? `We couldn't find “${city}”. Try a nearby city or a different spelling.`
              : 'Google Maps could not locate that city. Check the Maps API key and Geocoding API access.');
            setLoading(false);
            return;
          }

          const center = geocodeResults[0].geometry.location;
          const map = new maps.Map(mapElementRef.current, {
            center,
            zoom: 12,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true
          });
          mapRef.current = map;
          setMapReady(true);

          const placesService = new maps.places.PlacesService(map);
          placesService.nearbySearch({
            location: center,
            radius: 8000,
            type: category.id
          }, (results, placesStatus) => {
            if (cancelled) return;
            if (placesStatus !== maps.places.PlacesServiceStatus.OK || !results) {
              if (placesStatus !== maps.places.PlacesServiceStatus.ZERO_RESULTS) {
                setError('Google Places could not load results. Check that the Places API is enabled for this key.');
              }
              setLoading(false);
              return;
            }

            const formattedPlaces = results
              .filter((place) => place.geometry?.location)
              .map((place) => ({
                id: place.place_id,
                name: place.name,
                address: place.vicinity || place.formatted_address || '',
                rating: place.rating,
                category: category.label,
                types: place.types || [],
                location: place.geometry.location,
                placeId: place.place_id
              }));

            const bounds = new maps.LatLngBounds();
            formattedPlaces.forEach((place) => {
              const marker = new maps.Marker({
                map,
                position: place.location,
                title: place.name
              });
              marker.addListener('click', () => setSelectedPlace(place));
              markerRefs.current.push(marker);
              bounds.extend(place.location);
            });
            if (formattedPlaces.length > 1) map.fitBounds(bounds);
            setPlaces(formattedPlaces);
            setLoading(false);
          });
        });
      })
      .catch((mapsError) => {
        if (!cancelled) {
          setError(mapsError.message || 'Google Maps could not be loaded.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      markerRefs.current.forEach((marker) => marker.setMap(null));
      markerRefs.current = [];
    };
  }, [city, category]);

  const selectPlace = (place) => {
    setSelectedPlace(place);
    mapRef.current?.panTo(place.location);
    mapRef.current?.setZoom(15);
  };

  const directionsUrl = (place) => {
    const destination = `${place.name}${place.address ? `, ${place.address}` : ''}`;
    const params = new URLSearchParams({ api: '1', destination });
    if (place.placeId) params.set('destination_place_id', place.placeId);
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  };

  return (
    <section className="google-city-explorer" aria-label={`Live map and places for ${city}`}>
      <div className="google-city-heading">
        <div>
          <span className="live-data-label"><FaMapMarkerAlt aria-hidden="true" /> LIVE GOOGLE MAPS DATA</span>
          <h2>Explore {city}</h2>
          <p>Places nearby, provided by Google Maps.</p>
        </div>
        <a href={googleSearchUrl(city)} target="_blank" rel="noreferrer">
          Open in Google Maps <FaExternalLinkAlt aria-hidden="true" />
        </a>
      </div>

      {!googleMapsKeyAvailable ? (
        <div className="google-map-fallback" role="status">
          <div className="google-map-fallback-mark"><FaMapMarkerAlt aria-hidden="true" /></div>
          <div>
            <h3>Live map key not configured</h3>
            <p>Add <code>REACT_APP_GOOGLE_MAPS_API_KEY</code> to the project-root <code>.env</code>, enable Maps JavaScript, Places, and Geocoding APIs, then restart React. You can still search this city on Google Maps.</p>
            <a href={googleSearchUrl(city)} target="_blank" rel="noreferrer">
              Search {city} on Google Maps <FaExternalLinkAlt aria-hidden="true" />
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="google-place-filters" aria-label="Place categories">
            {placeCategories.map((placeCategory) => (
              <button
                className={category.id === placeCategory.id ? 'active' : ''}
                key={placeCategory.id}
                type="button"
                aria-pressed={category.id === placeCategory.id}
                onClick={() => setCategory(placeCategory)}
              >
                {placeCategory.label}
              </button>
            ))}
          </div>
          {error && <p className="google-map-error" role="alert">{error}</p>}
          <div className="google-map-layout">
            <div className="google-map-frame" ref={mapElementRef} aria-label={`Map of ${city}`}>
              {loading && <div className="google-map-loading" role="status">Finding places in {city}…</div>}
              {!loading && !error && !mapReady && <div className="google-map-loading" role="status">Preparing map…</div>}
            </div>
            <div className="google-place-list" aria-live="polite">
              {loading ? <p className="google-place-empty">Searching nearby places…</p> : null}
              {!loading && !error && places.length === 0 ? <p className="google-place-empty">No {category.label.toLowerCase()} found nearby.</p> : null}
              {places.map((place) => (
                <article className={`google-place-card${selectedPlace?.id === place.id ? ' selected' : ''}`} key={place.id}>
                  <button className="google-place-select" type="button" onClick={() => selectPlace(place)}>
                    <span className="google-place-name">{place.name}</span>
                    <span className="google-place-category">{place.category}</span>
                    <span className="google-place-address">{place.address || 'Address unavailable'}</span>
                    {place.rating !== undefined && (
                      <span className="google-place-rating"><FaStar aria-hidden="true" /> {place.rating}</span>
                    )}
                  </button>
                  <a href={directionsUrl(place)} target="_blank" rel="noreferrer" aria-label={`Directions to ${place.name}`}>
                    Directions <FaExternalLinkAlt aria-hidden="true" />
                  </a>
                </article>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
};

export default GoogleCityExplorer;
