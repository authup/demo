// Everything Kontor says to Authup, over plain OAuth 2.0 and HTTP.
import { createHash, randomBytes } from 'node:crypto';
import { createAuthorizationEvaluator } from '@authup/access';

export class Authup {
    /**
     * @param {{ url: string, internalUrl?: string, realm: string, clientId: string, clientSecret: string }} options
     * `url` is what the browser opens, `internalUrl` what this server calls.
     */
    constructor({ url, internalUrl, realm, clientId, clientSecret }) {
        this.url = url;
        this.internalUrl = internalUrl || url;
        this.realm = realm;
        this.clientId = clientId;
        this.clientSecret = clientSecret;
    }

    async #request(route, { token, form } = {}) {
        const response = await fetch(`${this.internalUrl}${route}`, {
            method: form ? 'POST' : 'GET',
            headers: token ? { authorization: `Bearer ${token}` } : {},
            body: form && new URLSearchParams(form),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(`${route} answered ${response.status}: ${body.message ?? JSON.stringify(body)}`);
        return body;
    }

    #token(form) {
        return this.#request('/token', { form: { ...form, realm_id: this.realm, client_id: this.clientId, client_secret: this.clientSecret } });
    }

    /** Where to send the browser, and what to remember until it comes back. */
    startLogin(redirectUri) {
        const state = randomBytes(16).toString('hex');
        const verifier = randomBytes(32).toString('base64url');
        const query = new URLSearchParams({
            response_type: 'code',
            realm_id: this.realm,
            client_id: this.clientId,
            redirect_uri: redirectUri,
            scope: 'openid global',
            state,
            code_challenge: createHash('sha256').update(verifier).digest('base64url'),
            code_challenge_method: 'S256',
        });
        return { state, verifier, location: `${this.url}/authorize?${query}` };
    }

    async finishLogin({ code, verifier, redirectUri }) {
        const { access_token: token } = await this.#token({
            grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: verifier,
        });
        return token;
    }

    /** The realm ids the rows are tagged with, keyed by name. */
    async getRealmIds(names) {
        const { access_token: token } = await this.#token({ grant_type: 'client_credentials' });
        const realms = await Promise.all(names.map((name) => this.#request(`/realms/${name}`, { token })));
        return Object.fromEntries(realms.map(({ data }) => [data.name, data.id]));
    }

    /** Who the token belongs to, and an evaluator that decides like Authup does. */
    async getUser(accessToken) {
        // Read on every request, so a changed policy applies at once. A busy app
        // keeps its own token and the catalog, see the documentation of @authup/access.
        const { access_token: token } = await this.#token({ grant_type: 'client_credentials' });
        const [catalog, user] = await Promise.all([
            this.#request('/authorization', { token }),
            this.#request('/token/introspect', { token, form: { token: accessToken } }),
        ]);
        if (!user.active) return null;

        return {
            name: user.preferred_username ?? user.name,
            tenant: user.realm_name,
            authorization: await createAuthorizationEvaluator({
                catalog,
                grants: user.permissions ?? [],
                identity: { id: user.sub, type: user.sub_kind, realmId: user.realm_id, realmName: user.realm_name, clientId: null },
            }),
        };
    }
}
