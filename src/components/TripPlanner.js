import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FaArrowRight,
  FaBars,
  FaCompass,
  FaMapMarkerAlt,
  FaRegCalendarAlt,
  FaRoute,
  FaSignOutAlt,
  FaTimes,
  FaUserCircle
} from 'react-icons/fa';
import './TripPlanner.css';
import { destinations, localDestinationCatalog } from '../data/destinations';
import CitySlideshow from './CitySlideshow';
import GoogleCityExplorer from './GoogleCityExplorer';
import { createTrip, getDestination, getDestinations, searchDestinations } from '../api';
import { googleMapsKeyAvailable, loadGoogleMapsApi } from '../utils/googleMaps';
import DestinationImage from './DestinationImage';

const normalizeCityName = (name) => String(name || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .trim()
  .replace(/\s+/g, ' ')
  .toLocaleLowerCase();

const buildImageQuery = (...parts) => parts.filter(Boolean).join(', ');

const toPlannerCityData = (city) => ({
  ...city,
  places: city.places || [],
  hotels: city.hotels || [],
  restaurants: city.restaurants || [],
  adventures: city.experiences || city.adventures || [],
  transport: city.transport || []
});

const hasSavedRecommendations = (city) => Boolean(city && (
  city.places?.length || city.hotels?.length || city.restaurants?.length
  || city.experiences?.length || city.adventures?.length
));

const featuredDestinations = [
  { name: 'Goa', region: 'Western coast', description: 'Salt air, later mornings, and a coastline made for wandering.' },
  { name: 'Jaipur', region: 'Rajasthan', description: 'Rose-coloured streets, intricate palaces, and a rich food scene.' },
  { name: 'Udaipur', region: 'Rajasthan', description: 'Lake views, old-city lanes, and evenings that move slowly.' },
  { name: 'Agra', region: 'Uttar Pradesh', description: 'World-famous architecture and a deep sense of history.' }
];

const featuredExperiences = Object.entries(destinations)
  .flatMap(([city, cityData]) => (cityData.adventures || []).slice(0, 1).map((activity) => ({ city, activity })))
  .slice(0, 3);

const TripPlanner = ({ username, onLogout, demoMode = false }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [days, setDays] = useState('');
  const [destination, setDestination] = useState('');
  const [showPlan, setShowPlan] = useState(false);
  const [activeTab, setActiveTab] = useState('places');
  const [formError, setFormError] = useState('');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [savingTrip, setSavingTrip] = useState(false);
  const [searchingCity, setSearchingCity] = useState(false);
  const [currentTrip, setCurrentTrip] = useState(null);
  const [apiDestinations, setApiDestinations] = useState(() => (
    demoMode ? localDestinationCatalog : []
  ));
  const [destinationCatalogError, setDestinationCatalogError] = useState('');
  const [databaseCityData, setDatabaseCityData] = useState(null);
  const [isLiveCity, setIsLiveCity] = useState(false);
  const [tripSaveError, setTripSaveError] = useState('');
  const [databaseLookupNotice, setDatabaseLookupNotice] = useState('');
  const destinationInputRef = useRef(null);

  const staticCityName = Object.keys(destinations)
    .find((name) => normalizeCityName(name) === normalizeCityName(destination));
  const cityData = databaseCityData || (staticCityName ? destinations[staticCityName] : null);
  const destinationOptions = Array.from(new Map([
    ...Object.keys(destinations).map((name) => ({ name })),
    ...apiDestinations
  ].filter((item) => item.name).map((item) => [normalizeCityName(item.name), item])).values());

  useEffect(() => {
    let active = true;
    if (demoMode) {
      setApiDestinations(localDestinationCatalog);
      setDestinationCatalogError('');
      return () => { active = false; };
    }

    getDestinations()
      .then((response) => {
        if (!active) return;
        if (!Array.isArray(response?.destinations)) {
          setApiDestinations(localDestinationCatalog);
          setDestinationCatalogError('The saved destination list is unavailable. Showing the built-in guide.');
          return;
        }
        setApiDestinations(response.destinations.filter((item) => (
          item && typeof item.name === 'string' && item.name.trim()
        )));
      })
      .catch(() => {
        if (!active) return;
        setApiDestinations(localDestinationCatalog);
        setDestinationCatalogError('Saved destinations are unavailable. Showing the built-in guide.');
      });

    return () => { active = false; };
  }, [demoMode]);

  useEffect(() => {
    if (!googleMapsKeyAvailable) return undefined;
    let active = true;
    let autocompleteListener;

    loadGoogleMapsApi()
      .then((maps) => {
        if (!active || !destinationInputRef.current) return;
        const autocomplete = new maps.places.Autocomplete(destinationInputRef.current, {
          types: ['(cities)'],
          fields: ['name', 'formatted_address', 'place_id']
        });
        autocompleteListener = autocomplete.addListener('place_changed', () => {
          const place = autocomplete.getPlace();
          const cityName = place.name || place.formatted_address?.split(',')[0] || '';
          if (!cityName) return;
          setDestination(cityName);
          setDatabaseCityData(null);
          setIsLiveCity(false);
          setFormError('');
        });
      })
      .catch(() => {});

    return () => {
      active = false;
      autocompleteListener?.remove();
    };
  }, []);

  useEffect(() => {
    const savedTrip = location.state?.trip;
    if (!savedTrip) return;

    setCurrentTrip(savedTrip);
    setDestination(savedTrip.destination);
    setDays(String(savedTrip.duration));
    setDatabaseCityData(null);
    setIsLiveCity(!Object.keys(destinations).some((name) => normalizeCityName(name) === normalizeCityName(savedTrip.destination)));
    setShowPlan(true);
    setActiveTab('places');
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numberOfDays = parseInt(days, 10);
    const requestedCity = destination.trim();

    if (!requestedCity || numberOfDays < 1 || numberOfDays > 30) {
      setFormError('Choose a destination and a trip length between 1 and 30 days.');
      return;
    }

    setFormError('');
    setTripSaveError('');
    setDatabaseLookupNotice('');
    setSearchingCity(true);

    const matchingStaticName = Object.keys(destinations)
      .find((name) => normalizeCityName(name) === normalizeCityName(requestedCity));
    if (demoMode && !matchingStaticName) {
      setSearchingCity(false);
      setFormError('Demo Mode includes sample itineraries for destinations in the local guide. Choose one from the list.');
      return;
    }

    let savedCity = demoMode && matchingStaticName ? destinations[matchingStaticName] : null;
    if (!demoMode) {
      try {
        const { destinations: matchingCities } = await searchDestinations(requestedCity);
        const exactMatch = (Array.isArray(matchingCities) ? matchingCities : []).find((city) => (
          city && typeof city.name === 'string'
            && normalizeCityName(city.name) === normalizeCityName(requestedCity)
        ));
        if (exactMatch) {
          const { destination: completeCity } = await getDestination(exactMatch.slug || exactMatch._id);
          if (hasSavedRecommendations(completeCity)) savedCity = toPlannerCityData(completeCity);
        }
      } catch (lookupError) {
        if (lookupError.status !== 404) {
          setDatabaseLookupNotice('Saved city data could not be checked. Showing live Google Maps results when available.');
        }
      }
    }

    if (!savedCity && matchingStaticName) savedCity = destinations[matchingStaticName];
    const resolvedCity = savedCity?.name || matchingStaticName || requestedCity;
    const liveFallback = !savedCity;
    const country = savedCity?.country || (matchingStaticName ? 'India' : '');

    setDestination(resolvedCity);
    setDatabaseCityData(savedCity);
    setIsLiveCity(liveFallback);
    setSearchingCity(false);
    if (demoMode) {
      setCurrentTrip(null);
      setSavingTrip(false);
    } else {
      setSavingTrip(true);
      try {
        const { trip } = await createTrip({
          tripName: `${resolvedCity} trip`,
          destination: resolvedCity,
          country,
          duration: numberOfDays,
          travelers: 1,
          currency: 'INR',
          selectedAttractions: [],
          itinerary: generateItinerary(numberOfDays, savedCity)
        });
        setCurrentTrip(trip);
      } catch (requestError) {
        setCurrentTrip(null);
        setTripSaveError(requestError.message);
      } finally {
        setSavingTrip(false);
      }
    }

    setShowPlan(true);
    setActiveTab('places');
    setIsMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setShowPlan(false);
    setDestination('');
    setDays('');
    setActiveTab('places');
    setCurrentTrip(null);
    setDatabaseCityData(null);
    setIsLiveCity(false);
    setTripSaveError('');
    setDatabaseLookupNotice('');
    setFormError('');
    setIsMenuOpen(false);
  };

  const chooseDestination = (city) => {
    setDestination(city);
    setDatabaseCityData(null);
    setIsLiveCity(false);
    setFormError('');
    document.getElementById('plan')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const exploreExperience = (city) => {
    setCurrentTrip(null);
    setDatabaseCityData(null);
    setIsLiveCity(false);
    setDestination(city);
    setDays('3');
    setShowPlan(true);
    setActiveTab('adventures');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const bookExperience = (adventure) => {
    navigate('/booking', { state: { adventure, destination, tripId: currentTrip?._id } });
  };

  const openDestinationDetails = (place) => {
    const savedDestination = apiDestinations.find((item) => normalizeCityName(item.name) === normalizeCityName(place.name));
    if (savedDestination?.slug) navigate(`/destinations/${encodeURIComponent(savedDestination.slug)}`);
  };

  const handleNext = () => {
    const tabs = ['places', 'hotels', 'restaurants', 'adventures', 'transport', 'itinerary'];
    const currentIndex = tabs.indexOf(activeTab);
    if (currentIndex < tabs.length - 1) {
      setActiveTab(tabs[currentIndex + 1]);
    }
  };

  const handlePrevious = () => {
    const tabs = ['places', 'hotels', 'restaurants', 'adventures', 'transport', 'itinerary'];
    const currentIndex = tabs.indexOf(activeTab);
    if (currentIndex > 0) {
      setActiveTab(tabs[currentIndex - 1]);
    }
  };

  const generateItinerary = (numberOfDays, cityData) => {
    if (!cityData || !cityData.places) return [];

    const itinerary = [];
    const allPlaces = [...cityData.places];
    const placesPerDay = 3; // Assuming 3 places per day is comfortable

    for (let day = 1; day <= numberOfDays; day++) {
      const dayPlaces = allPlaces.splice(0, placesPerDay);
      const dayPlan = {
        day: day,
        morning: dayPlaces[0],
        afternoon: dayPlaces[1],
        evening: dayPlaces[2],
        meals: {
          breakfast: cityData.restaurants ? cityData.restaurants[day % cityData.restaurants.length] : null,
          lunch: cityData.restaurants ? cityData.restaurants[(day + 1) % cityData.restaurants.length] : null,
          dinner: cityData.restaurants ? cityData.restaurants[(day + 2) % cityData.restaurants.length] : null
        },
        hotel: cityData.hotels ? cityData.hotels[day % cityData.hotels.length] : null,
        activity: cityData.adventures ? cityData.adventures[day % cityData.adventures.length] : null
      };
      itinerary.push(dayPlan);
    }

    return itinerary;
  };

  const renderTabs = () => (
    <div className="tabs-container">
      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'places' ? 'active' : ''}`}
          onClick={() => setActiveTab('places')}
        >
          Places to Visit
        </button>
        <button 
          className={`tab ${activeTab === 'hotels' ? 'active' : ''}`}
          onClick={() => setActiveTab('hotels')}
        >
          Hotels
        </button>
        <button 
          className={`tab ${activeTab === 'restaurants' ? 'active' : ''}`}
          onClick={() => setActiveTab('restaurants')}
        >
          Restaurants
        </button>
        <button 
          className={`tab ${activeTab === 'adventures' ? 'active' : ''}`}
          onClick={() => setActiveTab('adventures')}
        >
          Adventures
        </button>
        <button 
          className={`tab ${activeTab === 'transport' ? 'active' : ''}`}
          onClick={() => setActiveTab('transport')}
        >
          Transport
        </button>
        <button 
          className={`tab ${activeTab === 'itinerary' ? 'active' : ''}`}
          onClick={() => setActiveTab('itinerary')}
        >
          Day-wise Itinerary
        </button>
      </div>
      <div className="tab-navigation">
        <button 
          className="nav-button previous"
          onClick={handlePrevious}
          disabled={activeTab === 'places'}
        >
          ← Previous
        </button>
        <button 
          className="nav-button next"
          onClick={handleNext}
          disabled={activeTab === 'itinerary'}
        >
          Next →
        </button>
      </div>
    </div>
  );

  const renderItinerary = () => {
    const itinerary = generateItinerary(parseInt(days), cityData);

    return (
      <div className="itinerary-container">
        <h2>Your {days}-Day Itinerary for {destination}</h2>
        {itinerary.map((dayPlan, index) => (
          <div key={index} className="day-plan">
            <h3>Day {dayPlan.day}</h3>
            
            <div className="timeline">
              <div className="time-slot">
                <h4>Morning</h4>
                {dayPlan.morning && (
                  <div className="place-card">
                    <DestinationImage
                      src={dayPlan.morning.image}
                      alt={dayPlan.morning.name}
                      query={buildImageQuery(dayPlan.morning.name, destination, cityData?.region, cityData?.country || 'India')}
                      imageMetadata={dayPlan.morning.imageMetadata}
                      demoMode={demoMode}
                    />
                    <div className="place-details">
                      <h5>{dayPlan.morning.name}</h5>
                      <p>{dayPlan.morning.description}</p>
                      <div className="place-info">
                        <span>🕒 {dayPlan.morning.timeNeeded}</span>
                        <span>💰 {dayPlan.morning.entryFee}</span>
                      </div>
                    </div>
                  </div>
                )}
                {dayPlan.meals.breakfast && (
                  <div className="meal-suggestion">
                    <h6>Breakfast at: {dayPlan.meals.breakfast.name}</h6>
                    <p>Cuisine: {dayPlan.meals.breakfast.cuisine}</p>
                  </div>
                )}
              </div>

              <div className="time-slot">
                <h4>Afternoon</h4>
                {dayPlan.afternoon && (
                  <div className="place-card">
                    <DestinationImage
                      src={dayPlan.afternoon.image}
                      alt={dayPlan.afternoon.name}
                      query={buildImageQuery(dayPlan.afternoon.name, destination, cityData?.region, cityData?.country || 'India')}
                      imageMetadata={dayPlan.afternoon.imageMetadata}
                      demoMode={demoMode}
                    />
                    <div className="place-details">
                      <h5>{dayPlan.afternoon.name}</h5>
                      <p>{dayPlan.afternoon.description}</p>
                      <div className="place-info">
                        <span>🕒 {dayPlan.afternoon.timeNeeded}</span>
                        <span>💰 {dayPlan.afternoon.entryFee}</span>
                      </div>
                    </div>
                  </div>
                )}
                {dayPlan.meals.lunch && (
                  <div className="meal-suggestion">
                    <h6>Lunch at: {dayPlan.meals.lunch.name}</h6>
                    <p>Cuisine: {dayPlan.meals.lunch.cuisine}</p>
                  </div>
                )}
              </div>

              <div className="time-slot">
                <h4>Evening</h4>
                {dayPlan.evening && (
                  <div className="place-card">
                    <DestinationImage
                      src={dayPlan.evening.image}
                      alt={dayPlan.evening.name}
                      query={buildImageQuery(dayPlan.evening.name, destination, cityData?.region, cityData?.country || 'India')}
                      imageMetadata={dayPlan.evening.imageMetadata}
                      demoMode={demoMode}
                    />
                    <div className="place-details">
                      <h5>{dayPlan.evening.name}</h5>
                      <p>{dayPlan.evening.description}</p>
                      <div className="place-info">
                        <span>🕒 {dayPlan.evening.timeNeeded}</span>
                        <span>💰 {dayPlan.evening.entryFee}</span>
                      </div>
                    </div>
                  </div>
                )}
                {dayPlan.meals.dinner && (
                  <div className="meal-suggestion">
                    <h6>Dinner at: {dayPlan.meals.dinner.name}</h6>
                    <p>Cuisine: {dayPlan.meals.dinner.cuisine}</p>
                  </div>
                )}
              </div>

              {dayPlan.activity && (
                <div className="activity-suggestion">
                  <h4>Suggested Activity</h4>
                  <div className="activity-card">
                    <DestinationImage
                      src={dayPlan.activity.image}
                      alt={dayPlan.activity.name}
                      query={buildImageQuery(dayPlan.activity.name, destination, cityData?.region, cityData?.country || 'India')}
                      category="activity"
                      imageMetadata={dayPlan.activity.imageMetadata}
                      demoMode={demoMode}
                    />
                    <div className="activity-details">
                      <h5>{dayPlan.activity.name}</h5>
                      <p>{dayPlan.activity.description}</p>
                      <p>Price: ₹{dayPlan.activity.price}</p>
                      <p>Timing: {dayPlan.activity.timing}</p>
                    </div>
                  </div>
                </div>
              )}

              {dayPlan.hotel && (
                <div className="hotel-suggestion">
                  <h4>Stay at</h4>
                  <div className="hotel-card">
                    <DestinationImage
                      src={dayPlan.hotel.image}
                      alt={dayPlan.hotel.name}
                      query={buildImageQuery(dayPlan.hotel.name, destination, cityData?.region, cityData?.country || 'India')}
                      category="hotel"
                      imageMetadata={dayPlan.hotel.imageMetadata}
                      demoMode={demoMode}
                    />
                    <div className="hotel-details">
                      <h5>{dayPlan.hotel.name}</h5>
                      <p>{dayPlan.hotel.description}</p>
                      <p>Price: ₹{dayPlan.hotel.priceRange}/night</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'places':
        return (
          <div className="places-grid">
            {cityData?.places?.map((place, index) => (
              <div key={index} className="place-card">
                <DestinationImage
                  src={place.image}
                  alt={place.name}
                  query={buildImageQuery(place.name, destination, cityData?.region, cityData?.country || 'India')}
                  imageMetadata={place.imageMetadata}
                  demoMode={demoMode}
                />
                <div className="card-content">
                  <h4>{place.name}</h4>
                  <p>{place.description}</p>
                  {place.timeNeeded && place.entryFee && (
                    <div className="place-details">
                      <span>🕒 {place.timeNeeded}</span>
                      <span>💰 {place.entryFee}</span>
                    </div>
                  )}
                </div>
              </div>
            )) || <div>No places data available</div>}
          </div>
        );

      case 'hotels':
        return (
          <div className="hotels-grid">
            {cityData?.hotels?.map((hotel, index) => (
              <div key={index} className="hotel-card">
                <DestinationImage
                  src={hotel.image}
                  alt={hotel.name}
                  query={buildImageQuery(hotel.name, destination, cityData?.region, cityData?.country || 'India')}
                  category="hotel"
                  imageMetadata={hotel.imageMetadata}
                  demoMode={demoMode}
                />
                <div className="hotel-details">
                  <h3>{hotel.name}</h3>
                  <div className="hotel-info">
                    <span className="price">Price: {hotel.priceRange}</span>
                    <span className="rating">Rating: {hotel.rating}⭐</span>
                  </div>
                  <div className="amenities">
                    <h4>Amenities:</h4>
                    <ul>
                      {hotel.amenities?.map((amenity, i) => (
                        <li key={i}>{amenity}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )) || <div>No hotel data available for this destination</div>}
          </div>
        );

      case 'restaurants':
        return (
          <div className="restaurants-grid">
            {cityData?.restaurants?.map((restaurant, index) => (
              <div key={index} className="restaurant-card">
                <div className="budget-category">
                  {restaurant.price === '₹' ? '💰 Budget' : 
                   restaurant.price === '₹₹' ? '💰💰 Mid-Range' : 
                   '💰💰💰 Fine Dining'}
                </div>
                <DestinationImage
                  src={restaurant.image}
                  alt={restaurant.name}
                  query={buildImageQuery(restaurant.name, destination, cityData?.region, cityData?.country || 'India')}
                  category="restaurant"
                  imageMetadata={restaurant.imageMetadata}
                  demoMode={demoMode}
                />
                <div className="card-content">
                  <h4>{restaurant.name}</h4>
                  <p>{restaurant.cuisine}</p>
                  <div className="restaurant-details">
                    <span>{restaurant.price}</span>
                    <span>⭐ {restaurant.rating}</span>
                  </div>
                  <div className="price-range">
                    Average cost: {restaurant.averageCost}
                  </div>
                  <div className="must-try">
                    <h5>Must Try:</h5>
                    <ul>
                      {restaurant.mustTry?.map((dish, i) => (
                        <li key={i}>{dish}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )) || <div>No restaurants data available</div>}
          </div>
        );

      case 'adventures':
        return (
          <div className="adventures-section">
            <h3>Things to Do & Experiences</h3>
            <div className="adventures-grid">
              {cityData?.adventures?.map((activity, index) => (
                <div key={index} className="activity-card">
                  <DestinationImage
                    src={activity.image}
                    alt={activity.name}
                    query={buildImageQuery(activity.name, destination, cityData?.region, cityData?.country || 'India')}
                    category="activity"
                    imageMetadata={activity.imageMetadata}
                    demoMode={demoMode}
                  />
                  <div className="card-content">
                    <h4>{activity.name}</h4>
                    <p className="activity-description">{activity.description}</p>
                    
                    <div className="activity-highlights">
                      <h5>Highlights:</h5>
                      <ul>
                        {activity.highlights?.map((highlight, i) => (
                          <li key={i}>• {highlight}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="activity-details">
                      <div className="timing">
                        <span className="label">⏰ Duration:</span>
                        <span>{activity.timing}</span>
                      </div>
                      <div className="price">
                        <span className="label">💰 Price:</span>
                        <span>₹{activity.price}/person</span>
                      </div>
                    </div>

                    <div className="includes">
                      <h5>Package Includes:</h5>
                      <ul>
                        {activity.includes?.map((item, i) => (
                          <li key={i}>✓ {item}</li>
                        ))}
                      </ul>
                    </div>

                    <button
                      className="book-button"
                      onClick={() => bookExperience(activity)}
                      disabled={demoMode}
                      title={demoMode ? 'Bookings are unavailable in Demo Mode.' : undefined}
                    >
                      {demoMode ? 'Booking unavailable in Demo Mode' : 'Book Experience'} {!demoMode && <FaArrowRight aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              )) || <div>No activities data available</div>}
            </div>
          </div>
        );

      case 'transport':
        return (
          <div className="transport-grid">
            {cityData?.transport?.map((option, index) => (
              <div key={index} className="transport-card">
                <div className="card-content">
                  <h4>{option.type}</h4>
                  <div className="transport-details">
                    <span>💰 {option.price}</span>
                    <span className={option.availability ? 'available' : 'unavailable'}>
                      {option.availability ? '✅ Available' : '❌ Not Available'}
                    </span>
                  </div>
                </div>
              </div>
            )) || <div>No transport data available</div>}
          </div>
        );

      case 'itinerary':
        return renderItinerary();

      default:
        return <div>Please select a tab to view details</div>;
    }
  };

  return (
    <div className={`trip-planner trip-shell${showPlan ? ' trip-shell--results' : ''}`} id="top">
      <header className="trip-nav">
        <a className="trip-brand" href="#top" aria-label="TRIP home" onClick={showPlan ? handleBack : undefined}>
          <span className="trip-brand-mark"><FaCompass aria-hidden="true" /></span>
          <span>TRIP<span className="trip-brand-period">.</span></span>
        </a>

        <button
          className="trip-menu-toggle"
          type="button"
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMenuOpen}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          {isMenuOpen ? <FaTimes aria-hidden="true" /> : <FaBars aria-hidden="true" />}
        </button>

        <nav className={`trip-nav-links${isMenuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
          <a href={showPlan ? '#trip-results' : '#explore'} onClick={() => setIsMenuOpen(false)}>Explore</a>
          <a href={showPlan ? '#trip-results' : '#destinations'} onClick={() => setIsMenuOpen(false)}>Destinations</a>
          <a href={showPlan ? '#trip-results' : '#plan'} onClick={() => setIsMenuOpen(false)}>Plan your trip</a>
          <button
            type="button"
            className="trip-nav-bookings"
            onClick={() => navigate('/my-trips')}
            disabled={demoMode}
            title={demoMode ? 'Saved trips are unavailable in Demo Mode.' : undefined}
          >
            My trips
          </button>
          <button
            type="button"
            className="trip-nav-bookings"
            onClick={() => navigate('/booking')}
            disabled={demoMode}
            title={demoMode ? 'Bookings are unavailable in Demo Mode.' : undefined}
          >
            Bookings
          </button>
        </nav>

        <div className="trip-account">
          <span className="trip-account-name"><FaUserCircle aria-hidden="true" /><span>{username || 'Traveler'}</span></span>
          {onLogout && (
            <button type="button" className="trip-signout" onClick={onLogout} aria-label="Sign out">
              <FaSignOutAlt aria-hidden="true" /><span>Sign out</span>
            </button>
          )}
        </div>
      </header>

      <main className="trip-page-content">
        {!showPlan ? (
          <>
            <section className="hero-section" id="explore">
              <div className="hero-image">
                <DestinationImage
                  src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=2400&q=88"
                  alt="Mountain landscape and winding valley in warm evening light"
                  category="mountain"
                  demoMode={demoMode}
                />
                <div className="hero-image-shade" />
                <div className="hero-copy">
                  <span className="hero-kicker">TRAVEL, THOUGHTFULLY PLANNED</span>
                  <h1>Discover the world.<br /><span>Plan your journey.</span></h1>
                  <p>Find your next favourite place, then turn the details into a day-by-day plan.</p>
                </div>
                <span className="hero-location"><FaMapMarkerAlt aria-hidden="true" /> A world of possibility</span>
              </div>

              <form className="trip-search-panel" id="plan" onSubmit={handleSubmit}>
                <label className="trip-search-field" htmlFor="trip-destination">
                  <span>Destination</span>
                  <span className="trip-search-control"><FaMapMarkerAlt aria-hidden="true" />
                    <input
                      ref={destinationInputRef}
                      id="trip-destination"
                      type="text"
                      list="trip-destination-options"
                      value={destination}
                      onChange={(e) => {
                        setDestination(e.target.value);
                        setDatabaseCityData(null);
                        setIsLiveCity(false);
                        setFormError('');
                      }}
                      placeholder="Enter any city worldwide"
                      autoComplete="off"
                      required
                    />
                  </span>
                  <datalist id="trip-destination-options">
                    {destinationOptions.map(({ name, country }) => (
                      <option key={normalizeCityName(name)} value={name} label={country || name} />
                    ))}
                  </datalist>
                </label>
                <label className="trip-search-field" htmlFor="trip-days">
                  <span>Trip length</span>
                  <span className="trip-search-control"><FaRegCalendarAlt aria-hidden="true" />
                    <input
                      id="trip-days"
                      type="number"
                      value={days}
                      onChange={(e) => { setDays(e.target.value); setFormError(''); }}
                      placeholder="Number of days"
                      min="1"
                      max="30"
                      required
                    />
                  </span>
                </label>
                <button type="submit" className="trip-search-submit" disabled={savingTrip || searchingCity}>
                  <span>{searchingCity ? 'Checking city data…' : savingTrip ? 'Saving your trip…' : 'Build my itinerary'}</span>
                  {!savingTrip && !searchingCity && <FaArrowRight aria-hidden="true" />}
                </button>
                {formError && <p className="trip-form-error" role="alert">{formError}</p>}
              </form>
            </section>

            <div className="trip-proof-strip" aria-label="TRIP planning highlights">
              <div><strong>{apiDestinations.length || 11}</strong><span>destinations to explore</span></div>
              <div><strong>6</strong><span>Ways to shape your trip</span></div>
              <div><FaRoute aria-hidden="true" /><span>Day-by-day itineraries</span></div>
            </div>
            {destinationCatalogError && (
              <p className="live-city-save-warning" role="status">{destinationCatalogError}</p>
            )}

            <section className="content-section destinations-section" id="destinations">
              <div className="section-heading">
                <div>
                  <span className="section-kicker">A GOOD PLACE TO BEGIN</span>
                  <h2>Places with a story</h2>
                </div>
                <p>From slow afternoons by the water to streets full of history, find a place that feels like yours.</p>
              </div>
              <div className="destinations-grid">
                {featuredDestinations.map((place) => {
                  const databaseDestination = apiDestinations.find((item) => (
                    normalizeCityName(item.name) === normalizeCityName(place.name)
                      && item.country === 'India'
                  ));
                  return (
                    <article className="destination-card" key={place.name}>
                      <div className="destination-card-image">
                        <DestinationImage
                          src={databaseDestination?.image || destinations[place.name]?.image}
                          alt={`${place.name}, India`}
                          query={buildImageQuery(
                            place.name,
                            databaseDestination?.city,
                            databaseDestination?.region || place.region,
                            databaseDestination?.country || 'India'
                          )}
                          imageMetadata={databaseDestination?.imageMetadata}
                          imageGallery={databaseDestination?.imageGallery}
                          loading="lazy"
                          demoMode={demoMode}
                        />
                        <span className="destination-card-region">{place.region}</span>
                      </div>
                      <div className="destination-card-copy">
                        <div><h3>{place.name}</h3><span>India</span></div>
                        <p>{place.description}</p>
                        <button type="button" onClick={() => chooseDestination(place.name)}>
                          Plan this trip <FaArrowRight aria-hidden="true" />
                        </button>
                        {databaseDestination && (
                          <button type="button" onClick={() => openDestinationDetails(place)}>
                            Destination details <FaArrowRight aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {!!apiDestinations.length && (
              <section className="content-section destinations-section destinations-catalog-section" id="all-destinations">
                <div className="section-heading">
                  <div>
                    <span className="section-kicker">THE TRIP DESTINATION GUIDE</span>
                    <h2>Explore {apiDestinations.length} destinations</h2>
                  </div>
                  <p>Open a destination for its overview, verified details, travel notes, source links, and map.</p>
                </div>
                <div className="destinations-grid destinations-catalog-grid">
                  {apiDestinations.map((place) => (
                    <article className="destination-card" key={place.slug}>
                      <div className="destination-card-image">
                        <DestinationImage
                          src={place.image}
                          alt={`${place.name}, ${place.country}`}
                          query={buildImageQuery(place.name, place.region, place.country)}
                          imageMetadata={place.imageMetadata}
                          imageGallery={place.imageGallery}
                          loading="lazy"
                          demoMode={demoMode}
                        />
                        <span className="destination-card-region">{place.region || place.country}</span>
                      </div>
                      <div className="destination-card-copy">
                        <div><h3>{place.name}</h3><span>{place.country}</span></div>
                        <p>{place.description}</p>
                        <button type="button" onClick={() => navigate(`/destinations/${encodeURIComponent(place.slug)}`)}>
                          Explore details <FaArrowRight aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            <section className="slideshow-section">
              <div className="section-heading slideshow-heading">
                <div>
                  <span className="section-kicker">TAKE THE SCENIC ROUTE</span>
                  <h2>Go beyond the familiar</h2>
                </div>
                <p>Every destination has its own rhythm. Find one that matches yours.</p>
              </div>
              <CitySlideshow onSelectDestination={chooseDestination} demoMode={demoMode} />
            </section>

            <section className="content-section experiences-section">
              <div className="section-heading">
                <div>
                  <span className="section-kicker">MAKE IT MEMORABLE</span>
                  <h2>Experiences worth travelling for</h2>
                </div>
                <p>Small-group walks, local discoveries, and the details that bring a place to life.</p>
              </div>
              <div className="experiences-grid">
                {featuredExperiences.map(({ city, activity }) => (
                  <article className="experience-card" key={`${city}-${activity.name}`}>
                    <DestinationImage
                      src={activity.image}
                      alt={activity.name}
                      query={buildImageQuery(activity.name, city, 'India')}
                      category="activity"
                      loading="lazy"
                      demoMode={demoMode}
                    />
                    <div className="experience-card-copy">
                      <span>{city} <span aria-hidden="true">·</span> Local favourite</span>
                      <h3>{activity.name}</h3>
                      <p>{activity.description}</p>
                      <button type="button" onClick={() => exploreExperience(city)}>
                        Explore experience <FaArrowRight aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="why-section">
              <div className="why-heading">
                <span className="section-kicker">MADE FOR THE WAY YOU TRAVEL</span>
                <h2>More considered.<br />More you.</h2>
                <p>Good travel planning leaves room for the unexpected and takes care of the details in between.</p>
              </div>
              <div className="why-points">
                <article><span>01</span><div><h3>A plan with a point of view</h3><p>Build a day-by-day itinerary from local sights, places to eat, and memorable experiences.</p></div></article>
                <article><span>02</span><div><h3>The useful details, together</h3><p>Compare stays, transport, restaurants, and activities without losing sight of the whole trip.</p></div></article>
                <article><span>03</span><div><h3>Room to make it your own</h3><p>Move between trip sections and explore at the pace that suits you.</p></div></article>
              </div>
            </section>

            <section className="closing-cta">
              <div><span className="section-kicker">YOUR NEXT STORY STARTS HERE</span><h2>Where will you go?</h2></div>
              <button type="button" onClick={() => document.getElementById('plan')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
                Start planning <FaArrowRight aria-hidden="true" />
              </button>
            </section>
          </>
        ) : (
          <div className="trip-results" id="trip-results">
            <div className="results-toolbar">
              <button type="button" onClick={handleBack}><span aria-hidden="true">←</span> All destinations</button>
              <span>YOUR TRIP <span aria-hidden="true">/</span> {destination.toUpperCase()}</span>
            </div>
            <div className="destination-header">
              <DestinationImage
                src={cityData?.image}
                alt={`${destination} landscape`}
                query={buildImageQuery(destination, cityData?.city, cityData?.region, cityData?.country || 'India')}
                imageMetadata={cityData?.imageMetadata}
                className="destination-image"
                demoMode={demoMode}
              />
              <div className="destination-header-shade" />
              <div className="destination-heading-copy">
                <span>{isLiveCity ? 'LIVE GOOGLE MAPS RESULTS' : 'YOUR TRIP, MADE PERSONAL'}</span>
                <h1>Your {days}-day journey in {destination}</h1>
                <p>{isLiveCity
                  ? `Explore attractions, food, stays, parks, and shopping in ${destination}.`
                  : `${cityData?.places?.length || 0} places to explore, plus stays, food, and local experiences.`}</p>
              </div>
            </div>
            {demoMode && (
              <p className="live-city-save-warning" role="status">
                Demo itinerary: preview only. Nothing has been saved.
              </p>
            )}
            {!demoMode && tripSaveError && (
              <p className="live-city-save-warning" role="status">Trip details could not be saved: {tripSaveError}</p>
            )}
            {isLiveCity ? (
              <>
                {databaseLookupNotice && <p className="live-city-save-warning" role="status">{databaseLookupNotice}</p>}
                <p className="live-city-source">No saved recommendations were found for this city. Showing live Google Maps places instead.</p>
                <GoogleCityExplorer city={destination} />
              </>
            ) : (
              <>
                {renderTabs()}
                <div className="tab-content">{renderContent()}</div>
              </>
            )}
          </div>
        )}
      </main>

      <footer className="trip-footer">
        <a className="trip-brand footer-brand" href="#top" onClick={showPlan ? handleBack : undefined}>
          <span className="trip-brand-mark"><FaCompass aria-hidden="true" /></span>
          <span>TRIP<span className="trip-brand-period">.</span></span>
        </a>
        <p>Travel, thoughtfully planned.</p>
        <span>© {new Date().getFullYear()} TRIP</span>
      </footer>
    </div>
  );
};

export default TripPlanner; 