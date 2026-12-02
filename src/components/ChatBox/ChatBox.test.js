import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import ChatBox from './ChatBox';
import { sendChatMessage } from '../../api';

jest.mock('../../api', () => ({
  sendChatMessage: jest.fn()
}));

beforeEach(() => {
  Element.prototype.scrollIntoView = jest.fn();
  sendChatMessage.mockReset();
});

test('disables chat prompts and sending in Demo Mode', () => {
  render(<ChatBox demoMode />);
  fireEvent.click(screen.getByRole('button', { name: 'Open travel assistant' }));

  expect(screen.getByRole('status')).toHaveTextContent(/disabled in Demo Mode/i);
  expect(screen.getByRole('textbox', { name: 'Message the travel assistant' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Tell me about the Taj Mahal' })).toBeDisabled();
  expect(sendChatMessage).not.toHaveBeenCalled();
});
