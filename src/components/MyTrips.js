import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaArrowLeft,
  FaCompass,
  FaEdit,
  FaRoute,
  FaSave,
  FaSignOutAlt,
  FaTrash,
  FaTimes
} from 'react-icons/fa';
import { deleteTrip, getMyTrips, getTrip, updateTrip } from '../api';
import { destinations } from '../data/destinations';
import DestinationImage from './DestinationImage';
import './MyTrips.css';

const MyTrips = ({ username, onLogout, demoMode = false }) => {
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(() => !demoMode);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState('');
  const [editDraft, setEditDraft] = useState({ tripName: '', duration: 1, travelers: 1, notes: '' });
  const [saving, setSaving] = useState(false);
  const [openingTripId, setOpeningTripId] = useState('');

  useEffect(() => {
    if (demoMode) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    getMyTrips()
      .then((response) => {
        if (!active) return;
        if (!Array.isArray(response?.trips)) {
          setTrips([]);
          setError('The saved trips response was incomplete. Please try again later.');
          return;
        }
        setTrips(response.trips.filter((trip) => trip && typeof trip === 'object'));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [demoMode]);

  const beginEdit = (trip) => {
    setEditingId(trip._id);
    setEditDraft({
      tripName: trip.tripName,
      duration: trip.duration,
      travelers: trip.travelers,
      notes: trip.notes || ''
    });
    setError('');
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { trip: updatedTrip } = await updateTrip(editingId, {
        tripName: editDraft.tripName.trim(),
        duration: Number(editDraft.duration),
        travelers: Number(editDraft.travelers),
        notes: editDraft.notes
      });
      setTrips((currentTrips) => currentTrips.map((trip) => trip._id === editingId ? updatedTrip : trip));
      setEditingId('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const removeTrip = async (trip) => {
    if (!window.confirm(`Delete “${trip.tripName}”? This cannot be undone.`)) return;
    setError('');
    try {
      await deleteTrip(trip._id);
      setTrips((currentTrips) => currentTrips.filter((item) => item._id !== trip._id));
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const openTrip = async (trip) => {
    setOpeningTripId(trip._id);
    setError('');
    try {
      const { trip: savedTrip } = await getTrip(trip._id);
      navigate('/', { state: { trip: savedTrip } });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setOpeningTripId('');
    }
  };

  return (
    <main className="saved-trips-page">
      <header className="saved-trips-nav">
        <a className="trip-brand" href="/" aria-label="TRIP home" onClick={(event) => { event.preventDefault(); navigate('/'); }}>
          <span className="trip-brand-mark"><FaCompass aria-hidden="true" /></span>
          <span>TRIP<span className="trip-brand-period">.</span></span>
        </a>
        <div className="saved-trips-account">
          <span>{username}</span>
          {onLogout && (
            <button type="button" onClick={onLogout} aria-label="Sign out">
              <FaSignOutAlt aria-hidden="true" /> <span>Sign out</span>
            </button>
          )}
        </div>
      </header>

      <section className="saved-trips-content">
        <button className="saved-trips-back" type="button" onClick={() => navigate('/')}>
          <FaArrowLeft aria-hidden="true" /> Back to explore
        </button>
        <div className="saved-trips-heading">
          <div>
            <span className="section-kicker">YOUR TRAVEL PLANS</span>
            <h1>My trips</h1>
            <p>{demoMode ? 'This frontend demo does not save trip data.' : 'Saved itineraries, ready when you are.'}</p>
          </div>
          <button type="button" className="saved-trips-create" onClick={() => navigate('/')}>
            <FaRoute aria-hidden="true" /> Plan a new trip
          </button>
        </div>

        {demoMode ? (
          <div className="saved-trips-empty">
            <FaRoute aria-hidden="true" />
            <h2>Saving is disabled in Demo Mode</h2>
            <p>Preview itineraries in the planner. They are not stored or attached to an account.</p>
            <button type="button" className="saved-trips-create" onClick={() => navigate('/')}>Explore destinations</button>
          </div>
        ) : error && <p className="saved-trips-error" role="alert">{error}</p>}
        {!demoMode && loading ? (
          <p className="saved-trips-message" role="status">Loading your trips…</p>
        ) : !demoMode && trips.length === 0 ? (
          <div className="saved-trips-empty">
            <FaRoute aria-hidden="true" />
            <h2>Your next trip starts here</h2>
            <p>Build an itinerary and it will appear here for you to revisit.</p>
            <button type="button" className="saved-trips-create" onClick={() => navigate('/')}>Explore destinations</button>
          </div>
        ) : !demoMode && (
          <div className="saved-trips-grid">
            {trips.map((trip) => (
              <article className="saved-trip-card" key={trip._id}>
                <div className="saved-trip-image">
                  <DestinationImage
                    src={destinations[trip.destination]?.image}
                    alt={trip.destination}
                    query={[trip.destination, trip.country].filter(Boolean).join(', ')}
                    demoMode={demoMode}
                  />
                  <span>{trip.country || 'India'}</span>
                </div>
                {editingId === trip._id ? (
                  <form className="saved-trip-edit" onSubmit={saveEdit}>
                    <label>Trip name<input value={editDraft.tripName} maxLength="120" onChange={(event) => setEditDraft({ ...editDraft, tripName: event.target.value })} required /></label>
                    <div className="saved-trip-edit-row">
                      <label>Days<input type="number" min="1" max="365" value={editDraft.duration} onChange={(event) => setEditDraft({ ...editDraft, duration: event.target.value })} required /></label>
                      <label>Travelers<input type="number" min="1" max="50" value={editDraft.travelers} onChange={(event) => setEditDraft({ ...editDraft, travelers: event.target.value })} required /></label>
                    </div>
                    <label>Notes<textarea value={editDraft.notes} maxLength="5000" onChange={(event) => setEditDraft({ ...editDraft, notes: event.target.value })} /></label>
                    <div className="saved-trip-actions">
                      <button type="submit" disabled={saving}><FaSave aria-hidden="true" /> {saving ? 'Saving…' : 'Save changes'}</button>
                      <button type="button" className="saved-trip-cancel" onClick={() => setEditingId('')}><FaTimes aria-hidden="true" /> Cancel</button>
                    </div>
                  </form>
                ) : (
                  <div className="saved-trip-copy">
                    <span className="saved-trip-destination">{trip.destination}</span>
                    <h2>{trip.tripName}</h2>
                    <div className="saved-trip-meta"><span>{trip.duration} days</span><span>{trip.travelers} traveler{trip.travelers === 1 ? '' : 's'}</span></div>
                    {trip.notes && <p className="saved-trip-notes">{trip.notes}</p>}
                    <p className="saved-trip-updated">Updated {new Date(trip.updatedAt).toLocaleDateString()}</p>
                    <div className="saved-trip-actions">
                      <button type="button" onClick={() => openTrip(trip)} disabled={openingTripId === trip._id}>
                        {openingTripId === trip._id ? 'Loading…' : 'Open trip'}
                      </button>
                      <button type="button" className="saved-trip-icon-action" aria-label={`Edit ${trip.tripName}`} onClick={() => beginEdit(trip)}><FaEdit aria-hidden="true" /></button>
                      <button type="button" className="saved-trip-icon-action saved-trip-delete" aria-label={`Delete ${trip.tripName}`} onClick={() => removeTrip(trip)}><FaTrash aria-hidden="true" /></button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

export default MyTrips;