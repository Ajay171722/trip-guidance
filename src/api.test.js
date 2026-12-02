import { getCurrentUser } from './api';

test('rejects a successful non-JSON response instead of treating it as an empty session', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: jest.fn().mockRejectedValue(new SyntaxError('Unexpected token <'))
  });

  await expect(getCurrentUser()).rejects.toThrow(/invalid response/i);
});
