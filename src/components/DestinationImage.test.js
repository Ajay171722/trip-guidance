import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DestinationImage from './DestinationImage';
import { searchDestinationImage } from '../api';

jest.mock('../api', () => ({
  searchDestinationImage: jest.fn()
}));

const imageUrl = (name) => `https://thumb.wikimedia.org/test/${encodeURIComponent(name)}.jpg`;

beforeEach(() => {
  window.localStorage.clear();
  searchDestinationImage.mockReset();
});

test('resolves different attraction queries to their own images', async () => {
  searchDestinationImage.mockImplementation(async (query) => ({ imageUrl: imageUrl(query) }));
  render(
    <>
      <DestinationImage
        src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee"
        alt="Shibuya Scramble Crossing"
        query="Shibuya Scramble Crossing, Tokyo, Japan"
      />
      <DestinationImage
        src="https://images.unsplash.com/photo-1500530855697-b586d89ba3ee"
        alt="Hachiko Statue"
        query="Hachiko Statue, Tokyo, Japan"
      />
    </>
  );

  await waitFor(() => {
    expect(screen.getByAltText('Shibuya Scramble Crossing').getAttribute('src'))
      .toBe(imageUrl('Shibuya Scramble Crossing, Tokyo, Japan'));
    expect(screen.getByAltText('Hachiko Statue').getAttribute('src'))
      .toBe(imageUrl('Hachiko Statue, Tokyo, Japan'));
  });
  expect(searchDestinationImage).toHaveBeenCalledTimes(2);
});

test('reuses a resolved image after remounting instead of showing the old shared image', async () => {
  const query = 'Meiji Jingu Shrine, Tokyo, Japan';
  searchDestinationImage.mockResolvedValue({ imageUrl: imageUrl(query) });
  const firstRender = render(<DestinationImage alt="Meiji Jingu" query={query} />);
  await screen.findByAltText('Meiji Jingu');
  await waitFor(() => expect(screen.getByAltText('Meiji Jingu').getAttribute('src')).toBe(imageUrl(query)));
  firstRender.unmount();

  render(<DestinationImage alt="Meiji Jingu" query={query} />);
  await waitFor(() => expect(screen.getByAltText('Meiji Jingu').getAttribute('src')).toBe(imageUrl(query)));
  expect(searchDestinationImage).toHaveBeenCalledTimes(1);
});

test('uses the neutral placeholder if no relevant image is found', async () => {
  searchDestinationImage.mockResolvedValue({ imageUrl: null });
  render(<DestinationImage alt="Unknown attraction" query="Unknown attraction, Nowhere" />);

  await waitFor(() => {
    expect(screen.getByAltText('Unknown attraction').getAttribute('src')).toContain('data:image/svg+xml');
  });
  expect(searchDestinationImage).toHaveBeenCalledWith('Unknown attraction, Nowhere');
});

test('keeps a destination-specific MongoDB image when Commons lookup is unavailable', async () => {
  const databaseImage = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/taj-mahal.jpg';
  searchDestinationImage.mockRejectedValue(new Error('Image search unavailable'));
  render(
    <DestinationImage
      src={databaseImage}
      alt="Taj Mahal"
      query="Taj Mahal, Agra, India"
      imageMetadata={{ verificationStatus: 'verified' }}
    />
  );

  await waitFor(() => {
    expect(screen.getByAltText('Taj Mahal').getAttribute('src')).toBe(databaseImage);
  });
});

test('uses a verified MongoDB image without making another provider request', async () => {
  const databaseImage = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/hotel.jpg';
  render(
    <DestinationImage
      src={databaseImage}
      alt="Verified hotel"
      query="Verified hotel, Jaipur, India"
      category="hotel"
      imageMetadata={{ verificationStatus: 'verified' }}
    />
  );

  await waitFor(() => {
    expect(screen.getByAltText('Verified hotel').getAttribute('src')).toBe(databaseImage);
  });
  expect(searchDestinationImage).not.toHaveBeenCalled();
});

test('uses verified Unsplash images from MongoDB without another provider request', async () => {
  const databaseImage = 'https://images.unsplash.com/photo-1537996194471-e657df975ab4';
  render(
    <DestinationImage
      src={databaseImage}
      alt="Bali"
      query="Bali, Indonesia"
      imageMetadata={{ verificationStatus: 'verified' }}
    />
  );

  await waitFor(() => {
    expect(screen.getByAltText('Bali').getAttribute('src')).toBe(databaseImage);
  });
  expect(searchDestinationImage).not.toHaveBeenCalled();
});

test('uses the supplied image directly in Demo Mode without a backend lookup', async () => {
  const localImage = 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee';
  render(
    <DestinationImage
      src={localImage}
      alt="Demo destination"
      query="Demo destination, India"
      demoMode
    />
  );

  await waitFor(() => expect(screen.getByAltText('Demo destination').getAttribute('src')).toBe(localImage));
  expect(searchDestinationImage).not.toHaveBeenCalled();
});

test('uses a verified gallery image when the primary photo fails to load', async () => {
  const primaryImage = imageUrl('primary');
  const galleryImage = imageUrl('gallery');
  render(
    <DestinationImage
      src={primaryImage}
      alt="Destination"
      query="Destination, Country"
      imageMetadata={{ verificationStatus: 'verified' }}
      imageGallery={[{ url: galleryImage, verificationStatus: 'verified' }]}
    />
  );

  const image = screen.getByAltText('Destination');
  fireEvent.error(image);

  await waitFor(() => expect(image.getAttribute('src')).toBe(galleryImage));
});

test('creates a category-specific visual placeholder', async () => {
  searchDestinationImage.mockRejectedValue(new Error('Image search unavailable'));
  render(
    <DestinationImage
      alt="Restaurant card"
      query="Bukhara, Delhi, India"
      category="restaurant"
    />
  );

  const source = await waitFor(() => screen.getByAltText('Restaurant card').getAttribute('src'));
  expect(decodeURIComponent(source)).toContain('RESTAURANT IMAGE');
});
