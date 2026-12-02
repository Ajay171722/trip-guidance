import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createBooking } from '../../api';
import DestinationImage from '../DestinationImage';
import './BookingPage.css';

const BookingPage = ({ adventure: adventureProp, onClose, demoMode = false }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const adventure = adventureProp || location.state?.adventure;
  const destinationName = location.state?.destination;
  const closeBooking = onClose || (() => navigate('/', { replace: true }));
  const [bookingOptions, setBookingOptions] = useState({
    date: '',
    people: 1,
    timeSlot: '',
    pickupRequired: false,
    pickupLocation: '',
    specialRequirements: ''
  });
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (demoMode) return;
    setSubmitting(true);
    setBookingError('');
    try {
      const { booking } = await createBooking({
        adventure,
        destination: destinationName,
        tripId: location.state?.tripId,
        date: bookingOptions.date,
        people: Number(bookingOptions.people),
        timeSlot: bookingOptions.timeSlot,
        pickupRequired: bookingOptions.pickupRequired,
        pickupLocation: bookingOptions.pickupLocation,
        specialRequirements: bookingOptions.specialRequirements
      });
      setBookingSuccess(booking);
    } catch (requestError) {
      setBookingError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (demoMode) {
    return (
      <main className="booking-page booking-empty">
        <div className="booking-empty-content">
          <span className="booking-eyebrow">DEMO MODE</span>
          <h1>Bookings are turned off</h1>
          <p>Explore experiences and preview their details. This frontend demo does not create or save bookings.</p>
          <button type="button" className="submit-booking" onClick={closeBooking}>
            Explore trips
          </button>
        </div>
      </main>
    );
  }

  if (!adventure) {
    return (
      <main className="booking-page booking-empty">
        <div className="booking-empty-content">
          <span className="booking-eyebrow">TRIP EXPERIENCES</span>
          <h1>Choose an experience to book</h1>
          <p>Explore a destination and select an experience to see its details and booking options.</p>
          <button type="button" className="submit-booking" onClick={closeBooking}>
            Explore trips
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="booking-page">
      <div className="booking-header">
        <button className="back-button" type="button" onClick={closeBooking}>← Back to trip</button>
        <div>
          <span className="booking-eyebrow">{destinationName ? `EXPERIENCES IN ${destinationName.toUpperCase()}` : 'TRIP EXPERIENCES'}</span>
          <h1>Book your experience</h1>
        </div>
      </div>

      <div className="adventure-details">
        <DestinationImage
          src={adventure.image}
          alt={adventure.name}
          query={[adventure.name, destinationName].filter(Boolean).join(', ')}
          category="activity"
          imageMetadata={adventure.imageMetadata}
        />
        <div className="adventure-info">
          <h2>{adventure.name}</h2>
          <p className="description">{adventure.description}</p>
          <div className="price">₹{adventure.price}/person</div>
          <div className="includes">
            <h3>Package Includes:</h3>
            <ul>
              {(adventure.includes || []).map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <form className="booking-form" onSubmit={handleSubmit}>
        {bookingError && <p className="booking-feedback booking-feedback-error" role="alert">{bookingError}</p>}
        {bookingSuccess && (
          <div className="booking-feedback booking-feedback-success" role="status">
            <strong>Booking saved</strong>
            <span>Your {bookingSuccess.experienceName} booking is confirmed. Total: ₹{bookingSuccess.total}.</span>
          </div>
        )}
        <div className="form-grid">
          <div className="form-group">
            <label>Select Date</label>
            <input 
              type="date" 
              value={bookingOptions.date}
              onChange={(e) => setBookingOptions({...bookingOptions, date: e.target.value})}
              min={new Date().toISOString().split('T')[0]}
              required 
            />
          </div>

          <div className="form-group">
            <label>Number of People</label>
            <input 
              type="number" 
              value={bookingOptions.people}
              onChange={(e) => setBookingOptions({...bookingOptions, people: e.target.value})}
              min="1" 
              max="10"
              required 
            />
          </div>

          <div className="form-group">
            <label>Preferred Time Slot</label>
            <select 
              value={bookingOptions.timeSlot}
              onChange={(e) => setBookingOptions({...bookingOptions, timeSlot: e.target.value})}
              required
            >
              <option value="">Select time</option>
              <option value="morning">Morning (6 AM - 10 AM)</option>
              <option value="afternoon">Afternoon (11 AM - 2 PM)</option>
              <option value="evening">Evening (3 PM - 6 PM)</option>
            </select>
          </div>

          <div className="form-group checkbox">
            <label>
              <input 
                type="checkbox"
                checked={bookingOptions.pickupRequired}
                onChange={(e) => setBookingOptions({...bookingOptions, pickupRequired: e.target.checked})}
              />
              Require Pickup Service
            </label>
          </div>
        </div>

        {bookingOptions.pickupRequired && (
          <div className="form-group full-width">
            <label>Pickup Location</label>
            <input 
              type="text"
              value={bookingOptions.pickupLocation}
              onChange={(e) => setBookingOptions({...bookingOptions, pickupLocation: e.target.value})}
              placeholder="Enter hotel name or address"
              required
            />
          </div>
        )}

        <div className="form-group full-width">
          <label>Special Requirements</label>
          <textarea 
            value={bookingOptions.specialRequirements}
            onChange={(e) => setBookingOptions({...bookingOptions, specialRequirements: e.target.value})}
            placeholder="Any dietary restrictions, accessibility needs, etc."
          />
        </div>

        <div className="booking-summary">
          <h3>Booking Summary</h3>
          <div className="summary-details">
            <div>Base Price: ₹{adventure.price} × {bookingOptions.people} people</div>
            <div>Pickup Service: {bookingOptions.pickupRequired ? '₹500' : '₹0'}</div>
            <div className="total">
              Total: ₹{(adventure.price * bookingOptions.people) + (bookingOptions.pickupRequired ? 500 : 0)}
            </div>
          </div>
        </div>

        <button type="submit" className="submit-booking" disabled={submitting || Boolean(bookingSuccess)}>
          {submitting ? 'Saving booking…' : bookingSuccess ? 'Booking confirmed' : 'Confirm Booking'}
        </button>
      </form>
    </div>
  );
};

export default BookingPage; 