import React from 'react';
import { render, screen } from '@testing-library/react';
import GoogleCityExplorer from './GoogleCityExplorer';

jest.mock('../utils/googleMaps', () => ({
  googleMapsKeyAvailable: false,
  loadGoogleMapsApi: jest.fn()
}));

test('offers a Google Maps search when no Maps key is configured', () => {
  render(<GoogleCityExplorer city="Paris" />);

  expect(screen.queryByText('Live map key not configured')).not.toBeNull();
  const searchLink = screen.getByRole('link', { name: /Search Paris on Google Maps/i });
  expect(searchLink.getAttribute('href')).toBe('https://www.google.com/maps/search/?api=1&query=Paris');
});
