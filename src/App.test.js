import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from './App';
import {
  createBooking,
  createTrip,
  getCurrentUser,
  getDestination,
  getDestinations,
  getMyTrips,
  searchDestinations,
  searchDestinationImage
} from './api';

jest.mock('./api', () => ({
  createBooking: jest.fn(),
  createTrip: jest.fn(),
  getCurrentUser: jest.fn(),
  getDestination: jest.fn(),
  getDestinations: jest.fn(),
  getMyTrips: jest.fn(),
  login: jest.fn(),
  logout: jest.fn(),
  searchDestinations: jest.fn(),
  searchDestinationImage: jest.fn(),
  signup: jest.fn()
}));

jest.mock('./components/DestinationImage', () => {
  const React = jest.requireActual('react');
  return ({ alt }) => React.createElement('img', { alt });
});

jest.mock('./components/CitySlideshow', () => () => null);
jest.mock('./components/ChatBox/ChatBox', () => () => null);

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  window.scrollTo = jest.fn();
  getCurrentUser.mockReset();
  getDestinations.mockReset();
  getDestination.mockReset();
  getMyTrips.mockReset();
  createTrip.mockReset();
  createBooking.mockReset();
  searchDestinations.mockReset();
  searchDestinationImage.mockReset();
});

test('shows local destinations in Demo Mode without loading the backend catalog', async () => {
  getCurrentUser.mockRejectedValue(new Error('Cannot reach the TRIP API.'));

  render(<App />);

  expect(await screen.findByRole('heading', { name: /places with a story/i })).toBeInTheDocument();
  expect(screen.getByText(/Demo mode: explore destinations/i)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /Explore \d+ destinations/ })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Mysore' })).toBeInTheDocument();
  expect(getDestinations).not.toHaveBeenCalled();
});

test('opens destination details from local data without an API request', async () => {
  getCurrentUser.mockRejectedValue(new Error('Cannot reach the TRIP API.'));

  render(<App />);

  await screen.findByRole('heading', { name: /places with a story/i });
  fireEvent.click(screen.getAllByRole('button', { name: /Destination details/ })[0]);

  expect(await screen.findByRole('heading', { name: 'Goa' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Famous attractions' })).toBeInTheDocument();
  expect(getDestination).not.toHaveBeenCalled();
});

test('previews a local itinerary without attempting to save it', async () => {
  getCurrentUser.mockRejectedValue(new Error('Cannot reach the TRIP API.'));

  render(<App />);

  fireEvent.change(await screen.findByLabelText('Destination'), { target: { value: 'Goa' } });
  fireEvent.change(screen.getByLabelText('Trip length'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Build my itinerary' }));

  expect(await screen.findByRole('heading', { name: 'Your 1-day journey in Goa' })).toBeInTheDocument();
  expect(screen.getByText('Demo itinerary: preview only. Nothing has been saved.')).toBeInTheDocument();
  expect(searchDestinations).not.toHaveBeenCalled();
  expect(createTrip).not.toHaveBeenCalled();
});

test('disables backend-only navigation and explains booking limitations', async () => {
  getCurrentUser.mockRejectedValue(new Error('Cannot reach the TRIP API.'));

  const { unmount } = render(<App />);
  await screen.findByRole('heading', { name: /places with a story/i });

  expect(screen.getByRole('button', { name: 'My trips' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Bookings' })).toBeDisabled();

  unmount();
  window.history.replaceState({}, '', '/booking');
  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Bookings are turned off' })).toBeInTheDocument();
  expect(createBooking).not.toHaveBeenCalled();
});

test('does not request saved trips when opening the demo route directly', async () => {
  getCurrentUser.mockRejectedValue(new Error('Cannot reach the TRIP API.'));
  window.history.replaceState({}, '', '/my-trips');

  render(<App />);

  expect(await screen.findByRole('heading', { name: 'Saving is disabled in Demo Mode' })).toBeInTheDocument();
  expect(getMyTrips).not.toHaveBeenCalled();
});
