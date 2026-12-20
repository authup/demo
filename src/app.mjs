import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { Authup } from './authup.mjs';
import { DEALS } from './deals.mjs';
import { DealStore } from './store.mjs';

const page = (name) => readFileSync(new URL(`../public/${name}.html`, import.meta.url));

/** @param {{ port: number, url: string, authup: ConstructorParameters<typeof Authup>[0] }} options */
export async function startKontor({ port, url, authup: authupOptions }) {
    const authup = new Authup(authupOptions);
    const realmIds = await authup.getRealmIds([...new Set(DEALS.map((deal) => deal.tenant))]);
    const store = new DealStore(DEALS.map(({ tenant, ...deal }) => ({ ...deal, realmId: realmIds[tenant] })));

    const redirectUri = `${url}/callback`;
    const logins = new Map(); // state -> PKCE verifier
    const sessions = new Map(); // cookie -> access token

    const handlers = {
        '/': ({ res, token }) => {
            res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(page(token ? 'deals' : 'start'));
        },
        '/login': ({ res }) => {
            const { state, verifier, location } = authup.startLogin(redirectUri);
            logins.set(state, verifier);
            const cookie = `kontor_login=${state}; HttpOnly; SameSite=Lax; Path=/callback; Max-Age=600`;
            res.writeHead(302, { location, 'set-cookie': cookie }).end();
        },
        '/callback': async ({ res, query, cookies }) => {
            const state = query.get('state');
            const verifier = logins.get(state);
            logins.delete(state);
            // the cookie ties the answer to the browser that asked
            if (!verifier || cookies.kontor_login !== state || query.has('error')) {
                res.writeHead(302, { location: '/' }).end();
                return;
            }
            const token = await authup.finishLogin({ code: query.get('code'), verifier, redirectUri });
            const id = randomBytes(32).toString('hex');
            sessions.set(id, token);
            res.writeHead(302, { location: '/', 'set-cookie': `kontor=${id}; HttpOnly; SameSite=Lax; Path=/` }).end();
        },
        '/api/deals': async ({ res, token, cookies }) => {
            const user = token && await authup.getUser(token);
            if (!user) {
                sessions.delete(cookies.kontor);
                res.writeHead(401).end();
                return;
            }
            const list = await store.list(user.authorization);
            res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
                .end(JSON.stringify({ user: { name: user.name, tenant: user.tenant }, ...list }));
        },
        '/healthz': ({ res }) => { res.writeHead(200).end('ok'); },
    };

    const server = createServer(async (req, res) => {
        try {
            const { pathname, searchParams } = new URL(req.url, url);
            const cookies = Object.fromEntries((req.headers.cookie ?? '').split('; ').map((entry) => entry.split('=')));
            const handler = Object.hasOwn(handlers, pathname) ? handlers[pathname] : undefined;
            if (!handler) {
                res.writeHead(404).end();
                return;
            }
            await handler({ res, query: searchParams, cookies, token: sessions.get(cookies.kontor) });
        } catch (e) {
            console.error(e);
            if (!res.headersSent) res.writeHead(500);
            res.end('Something went wrong, see the log of Kontor.');
        }
    });
    await new Promise((resolve, reject) => { server.once('error', reject).listen(port, resolve); });

    return { url, stop: () => { server.close(); server.closeAllConnections(); } };
}
