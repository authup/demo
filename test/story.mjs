// Plays the story of the demo over HTTP: Alice signs in, an admin narrows the
// policy, her list follows. Needs the running demo (docker compose up).
import assert from 'node:assert/strict';
import process from 'node:process';

const AUTHUP = process.env.AUTHUP_URL || 'http://localhost:3000';
const KONTOR = process.env.KONTOR_URL || 'http://localhost:4000';

async function json(url, init) {
    const response = await fetch(url, init);
    const body = await response.json();
    assert.ok(response.ok, `${url} answered ${response.status}: ${JSON.stringify(body)}`);
    return body;
}
async function signIn(username, password, realm) {
    const body = new URLSearchParams({ grant_type: 'password', username, password, realm_id: realm });
    const { access_token: token } = await json(`${AUTHUP}/token`, { method: 'POST', body });
    return { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
}
const cookie = (response) => response.headers.getSetCookie().map((entry) => entry.split(';')[0]).join('; ');

// what the login page does once Alice typed her password
const alice = await signIn('alice', 'start12345', 'acme');
const login = await fetch(`${KONTOR}/login`, { redirect: 'manual' });
const request = Object.fromEntries(new URL(login.headers.get('location')).searchParams);
const { url: callback } = await json(`${AUTHUP}/authorize`, { method: 'POST', headers: alice, body: JSON.stringify(request) });
const session = await fetch(callback, { redirect: 'manual', headers: { cookie: cookie(login) } });
const list = () => json(`${KONTOR}/api/deals`, { headers: { cookie: cookie(session) } });
const facts = ({ user, deals, count, value }) => ({ user, rows: deals.length, count, value });

const user = { name: 'Alice Moreau', tenant: 'acme' };
const before = { user, rows: 13, count: 13, value: 1306200 };
const after = { user, rows: 4, count: 4, value: 257700 };

assert.equal((await fetch(`${KONTOR}/api/deals`)).status, 401, 'nobody sees deals without signing in');
assert.deepEqual(facts(await list()), before);

const admin = await signIn('admin', 'start123', 'master');
const { data: policy } = await json(`${AUTHUP}/policies/visible-deals`, { headers: admin });
const setRule = (query) => json(`${AUTHUP}/policies/${policy.id}`, { method: 'POST', headers: admin, body: JSON.stringify({ query }) });
try {
    await setRule({ status: { $eq: 'active' }, region: { $eq: 'Europe' } });
    const narrowed = await list();
    assert.deepEqual(facts(narrowed), after);
    assert.ok(narrowed.deals.every((deal) => deal.region === 'Europe'));
} finally {
    await setRule(policy.query);
}
assert.deepEqual(facts(await list()), before);
console.log('ok: 13 deals, 4 with the rule, 13 again without it');
