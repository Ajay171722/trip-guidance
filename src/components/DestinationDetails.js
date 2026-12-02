import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FaArrowLeft, FaExternalLinkAlt, FaMapMarkerAlt } from 'react-icons/fa';
import { getDestination } from '../api';
import { getLocalDestinationBySlug } from '../data/destinations';
import DestinationImage from './DestinationImage';
import './DestinationDetails.css';

const missingDetails = 'Not verified in the destination database. Check an official source before travel.';

const DestinationDetails = ({ demoMode = false }) => {
  const { slug } = useParams();
  const [destination, setDestination] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    if (demoMode) {
      const localDestination = getLocalDestinationBySlug(slug);
      setDestination(localDestination || null);
      setError(localDestination ? '' : 'This destination is not included in the local demo guide.');
      setLoading(false);
      return () => { active = false; };
    }

    getDestination(slug)
      .then(({ destination: result }) => {
        if (active) setDestination(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [slug, demoMode]);

  if (loading) {
    return <main className="destination-details-state" role="status">Loading destination details…</main>;
  }
  if (error || !destination) {
    return (
      <main className="destination-details-state">
        <p role="alert">{error || 'Destination not found.'}</p>
        <Link className="destination-back-link" to="/"><FaArrowLeft aria-hidden="true" /> Back to destinations</Link>
      </main>
    );
  }

  const attractions = destination.attractions?.length
    ? destination.attractions
    : destination.places?.map((place) => place.name).filter(Boolean) || [];
  const mapQuery = destination.coordinates?.latitude && destination.coordinates?.longitude
    ? `${destination.coordinates.latitude},${destination.coordinates.longitude}`
    : [destination.name, destination.city, destination.region, destination.country].filter(Boolean).join(', ');
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`;
  const sources = [...new Map((destination.officialLinks || [])
    .filter((source) => /^https?:\/\//i.test(source.url || ''))
    .map((source) => [source.url, source])).values()];

  const section = (title, content) => (
    <section className="destination-detail-section" key={title}>
      <h2>{title}</h2>
      {content}
    </section>
  );
  const textSection = (title, value) => section(title, (
    <p>{value || missingDetails}</p>
  ));
  const listSection = (title, values, emptyMessage = missingDetails) => section(title, values?.length
    ? <ul>{values.map((value, index) => <li key={`${value}-${index}`}>{value}</li>)}</ul>
    : <p>{emptyMessage}</p>);

  return (
    <main className="destination-details-page">
      <Link className="destination-back-link" to="/"><FaArrowLeft aria-hidden="true" /> All destinations</Link>
      <header className="destination-detail-hero">
        <DestinationImage
          src={destination.image}
          alt={`${destination.name} in ${destination.country}`}
          query={[destination.name, destination.city, destination.region, destination.country].filter(Boolean).join(', ')}
          category="destination"
          imageMetadata={destination.imageMetadata}
          imageGallery={destination.imageGallery}
          demoMode={demoMode}
        />
        <div className="destination-detail-hero-shade" />
        <div className="destination-detail-hero-copy">
          <span><FaMapMarkerAlt aria-hidden="true" /> {[destination.city, destination.region, destination.country].filter(Boolean).join(' · ')}</span>
          <h1>{destination.name}</h1>
          <p>{destination.description || missingDetails}</p>
        </div>
      </header>

      <div className="destination-detail-layout">
        <div className="destination-detail-main">
          {textSection('Overview', destination.description)}
          {textSection('Historical background', destination.historicalBackground)}
          {textSection('Cultural importance', destination.culturalImportance)}
          {textSection('Why it is famous', destination.whyFamous)}
          {listSection('Famous attractions', attractions)}
          {listSection('Things to do', destination.thingsToDo)}
          {textSection('Best time to visit', destination.bestTime)}
          {textSection('Opening hours', destination.openingHours)}
          {textSection('Entry fees', destination.entryFees)}
          {textSection('Approximate visit duration', destination.visitDuration)}
          {listSection('Nearby attractions', destination.nearbyAttractions)}
          {listSection('Local food to try', destination.localFoods)}
          {listSection('Nearby hotels and stays', destination.hotels?.map((hotel) => hotel.name), 'No verified hotel recommendations are stored for this destination yet.')}
          {listSection('Nearby restaurants', destination.restaurants?.map((restaurant) => restaurant.name), 'No verified restaurant recommendations are stored for this destination yet.')}
          {listSection('Getting around', destination.transportation)}
          {textSection('Nearest airport or railway station', destination.nearestAirportOrRailway)}
          {textSection('Estimated daily expenses', destination.estimatedDailyExpenses)}
          {listSection('Travel tips', destination.travelTips)}
          {section('Map', (
            <div className="destination-map">
              <iframe
                title={`Map of ${destination.name}`}
                src={mapUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          ))}
          {section('Official and trusted sources', sources.length
            ? <ul className="destination-source-list">{sources.map((source) => (
              <li key={source.url}>
                <a href={source.url} target="_blank" rel="noreferrer">
                  {source.label || source.url} <FaExternalLinkAlt aria-hidden="true" />
                </a>
              </li>
            ))}</ul>
            : <p>{missingDetails}</p>)}
        </div>
        <aside className="destination-detail-note">
          <span className="destination-detail-kicker">PLAN WITH CONFIDENCE</span>
          <h2>Check details before you go</h2>
          <p>Opening schedules, permits, ticket prices, and local transport can change. Confirm time-sensitive information with the linked official source.</p>
          <Link to="/" className="destination-plan-link">Explore more places <FaArrowLeft aria-hidden="true" /></Link>
        </aside>
      </div>
    </main>
  );
};

export default DestinationDetails;
