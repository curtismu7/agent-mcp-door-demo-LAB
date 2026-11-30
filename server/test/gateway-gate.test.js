// POST /api/gateway-check and POST /api/mode are gated by mode. This lab has one mode, Mock, so with a gateway door configured in the
// environment the check must still answer 409 before any network access, door construction or netguard permit, and a switch to Real must
// still be refused. The REAL netguard is installed (not a stub); the door's host is a reserved name, so a call that got through would be recorded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { installNetguard } from '../src/netguard.js';
import { withServer } from './helpers.js';

const DOOR = 'https://door.example.invalid';

async function withDoorConfigured(fn) {
  const saved = { ...process.env };
  Object.assign(process.env, { STANDALONE_ENV: '/nonexistent/none.env', AMD_GW_URL: DOOR, AMD_GW_APPS: 'flights-mcp', AMD_GW_KEY_TESTER: `fake-key-${randomBytes(12).toString('hex')}` });
  const guard = installNetguard();
  try { await withServer((url) => fn(url, guard)); } finally {
    guard.restore();
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
}
const post = (url, path, body) => fetch(`${url}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', origin: url }, body: JSON.stringify(body) }).then(async (r) => ({ status: r.status, body: await r.json() }));

test('with a door configured, gateway-check answers 409 mock_mode before any network access: zero netguard attempts, and the door origin is not permitted', () => withDoorConfigured(async (url, guard) => {
  const r = await post(url, '/api/gateway-check', {});
  assert.equal(r.status, 409);
  assert.equal(r.body.error, 'mock_mode');
  assert.match(r.body.message, /Mock mode: no gateway is called/);
  assert.deepEqual(guard.attempts, [], 'the refused check made no outbound attempt');
  // netguard permits no origin: the door's own origin is refused and recorded like any other host
  await assert.rejects(fetch(`${DOOR}/`, { signal: AbortSignal.timeout(1500) }), /network blocked/);
  assert.deepEqual(guard.attempts, ['fetch:door.example.invalid']);
}));

test('with a door configured, a switch to Real is still refused 409, /api/info still says Mock and Real unavailable, and the check stays 409', () => withDoorConfigured(async (url, guard) => {
  const sw = await post(url, '/api/mode', { source: 'real' });
  assert.equal(sw.status, 409);
  assert.equal(sw.body.error, 'real_not_available');
  assert.equal(sw.body.realAvailable, false);
  const info = await (await fetch(`${url}/api/info`)).json();
  assert.equal(info.source, 'mock');
  assert.equal(info.realAvailable, false);
  assert.equal((await post(url, '/api/gateway-check', { app: 'flights-mcp' })).status, 409);
  assert.deepEqual(guard.attempts, []);
}));
