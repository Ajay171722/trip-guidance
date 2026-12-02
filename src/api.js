const API_BASE = (process.env.REACT_APP_API_URL || '/api').replace(/\/$/, '');

const request = async (path, options = {}) => {
  const headers = { Accept: 'application/json', ...options.headers };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
  } catch (error) {
    const connectionError = new Error('Cannot reach the TRIP API. Start the backend and try again.');
    connectionError.cause = error;
    throw connectionError;
  }

  let data = {};
  try {
    data = await response.json();
  } catch (error) {
    if (response.ok) {
      throw new Error('TRIP API returned an invalid response. Check backend availability and API routing.');
    }
  }
  if (!response.ok) {
    const message = data?.message || (response.status >= 500
      ? 'TRIP API is unavailable. Start the backend and check its MongoDB setup.'
      : 'The request could not be completed.');
    const apiError = new Error(message);
    apiError.status = response.status;
    throw apiError;
  }
  return data;
};

export const signup = (details) => request('/auth/signup', { method: 'POST', body: details });
export const login = (credentials) => request('/auth/login', { method: 'POST', body: credentials });
export const logout = () => request('/auth/logout', { method: 'POST' });
export const getCurrentUser = () => request('/auth/me');
export const getDestinations = () => request('/destinations');
export const searchDestinations = (query) => request(`/destinations/search?q=${encodeURIComponent(query)}`);
export const getDestination = (id) => request(`/destinations/${encodeURIComponent(id)}`);
export const searchDestinationImage = (query) => request(`/images/search?q=${encodeURIComponent(query)}`);
export const sendChatMessage = (messages) => request('/chat', { method: 'POST', body: { messages } });
export const createTrip = (trip) => request('/trips', { method: 'POST', body: trip });
export const getMyTrips = () => request('/trips/my-trips');
export const getTrip = (id) => request(`/trips/${encodeURIComponent(id)}`);
export const updateTrip = (id, changes) => request(`/trips/${encodeURIComponent(id)}`, { method: 'PUT', body: changes });
export const deleteTrip = (id) => request(`/trips/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const createBooking = (booking) => request('/bookings', { method: 'POST', body: booking });
export const getMyBookings = () => request('/bookings/my-bookings');