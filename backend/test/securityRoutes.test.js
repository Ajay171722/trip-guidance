const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('node:os');
const app = require('../app');
const { isMongoUriConfigured } = require('../config/database');

test('health endpoint reports database state and allows the dev frontend origin', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const previousOpenAiKey = process.env.OPENAI_API_KEY;
  const healthTestKey = 'health-test-sentinel-not-a-credential';
  process.env.OPENAI_API_KEY = healthTestKey;
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`, {
      headers: { Origin: 'http://localhost:3002' }
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'http://localhost:3002');
    const body = await response.json();
    assert.deepEqual(body, {
      status: 'degraded',
      databaseConnected: false,
      configuration: {
        mongoUriConfigured: isMongoUriConfigured(process.env.MONGODB_URI),
        mongoHostMatchesTarget: Boolean(process.env.MONGODB_URI?.includes('cluster0.ft4xd.mongodb.net')),
        mongoDatabaseMatchesTarget: Boolean(process.env.MONGODB_URI && /\/tripguidance(?:\?|$)/.test(process.env.MONGODB_URI)),
        jwtSecretConfigured: Boolean(process.env.JWT_SECRET && Buffer.byteLength(process.env.JWT_SECRET, 'utf8') >= 32),
        openAiKeyConfigured: true
      }
    });
    assert.equal(JSON.stringify(body).includes(healthTestKey), false);
  } finally {
    if (previousOpenAiKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousOpenAiKey;
  }
});

test('health and authentication routes allow credentialed preflight from ports 3000 and 3002', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const localAddress = Object.values(os.networkInterfaces())
    .flatMap((interfaces) => interfaces || [])
    .find((entry) => entry.family === 'IPv4' && !entry.internal)?.address;
  const origins = ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002'];
  if (localAddress) origins.push(`http://${localAddress}:3002`);

  for (const origin of origins) {
    for (const route of ['/api/health', '/api/auth/signup', '/api/auth/login']) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${route}`, {
        method: 'OPTIONS',
        headers: {
          Origin: origin,
          'Access-Control-Request-Method': route.endsWith('/health') ? 'GET' : 'POST',
          'Access-Control-Request-Headers': 'content-type'
        }
      });
      assert.equal(response.status, 204, `${route} preflight for ${origin}`);
      assert.equal(response.headers.get('access-control-allow-origin'), origin);
      assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
      assert.notEqual(response.headers.get('access-control-allow-origin'), '*');
    }
  }
});

test('CORS rejects unrelated external origins', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/signup`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://untrusted.example',
      'Access-Control-Request-Method': 'POST'
    }
  });

  assert.equal(response.status, 403);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
});

test('database-backed routes explain missing MongoDB setup', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/destinations`);
  assert.equal(response.status, 503);
  const body = await response.json();
  const expectedMessage = !process.env.MONGODB_URI
    ? /MONGODB_URI is missing/
    : !isMongoUriConfigured(process.env.MONGODB_URI)
      ? /MONGODB_URI contains placeholder values/
      : /MongoDB is not connected/;
  assert.match(body.message, expectedMessage);
});

test('private trip routes reject requests without an authentication cookie', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/trips/my-trips`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: 'Authentication required.' });
});

test('travel assistant route requires the existing authenticated session', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: 'Tell me about the Taj Mahal.' }] })
  });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { message: 'Authentication required.' });
});