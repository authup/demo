<h1 align="center">Authup demo: who sees which data</h1>

<p align="center">
    Kontor is a small sales app. <a href="https://github.com/authup/authup">Authup</a> signs its users in and decides which deals each of them may see.
</p>

<p align="center">
    <img src="./.github/demo.gif" alt="Alice signs in to Kontor through Authup and sees the 13 active deals of her company, worth 1,306,200 euros. In the Authup admin console, an admin adds the rule that the region is Europe. Back in Kontor, her list shrinks to 4 deals and the total to 257,700 euros, without a change to the app." width="100%" />
</p>

## Run it

You need [Docker](https://docs.docker.com/get-docker/) and the free ports 3000 and 4000.

```shell
git clone https://github.com/authup/demo.git
cd demo
docker compose up --wait
```

| | Address | Sign in with |
|---|---|---|
| **Kontor**, the sales app | http://localhost:4000 | `alice` / `start12345` |
| **Authup**, the admin console | http://localhost:3000/console/admin/ | realm `master`, `admin` / `start123` |

All names, companies and amounts are made up, and the passwords are public. Run the demo on your own computer only.

## Change the rule

1. Sign in to Kontor as Alice. She sees 13 deals.
2. Open the admin console in a private window, so both can stay signed in. Choose the realm `master`.
3. Go to **Policies**, open **Visible deals** and choose **Add rule**.
4. Type `region` and press Enter, then enter `Europe` as the value, and choose **Update**.
5. Go back to Kontor. The list has 4 deals, and the totals match.

Kontor was not changed or restarted. Remove the rule, and the other deals are back.

## How it works

The rule lives in Authup. Kontor asks for it as a filter and uses it for the rows and for the totals, so both always match. This is the core of [`src/store.mjs`](src/store.mjs):

```js
const scope = await scopeReadQuery(query, authorization, { names: ['deal_read'] });
const { where, params } = new Adapter({ ...sqlite, rootAlias: 'deal' }).execute(scope.query);

db.prepare(`SELECT * FROM deal WHERE ${where}`).all(...params);
db.prepare(`SELECT COUNT(*), SUM(value) FROM deal WHERE ${where}`).get(...params);
```

With the rule in place, `where` limits the query to Alice's company, active deals and the region Europe. The table also holds a lost deal and a deal of another company. She never sees either.

| File | What it does |
|---|---|
| [`authup/demo.yaml`](authup/demo.yaml) | The sample setup Authup loads on startup: two realms, Alice, the permission and the policy |
| [`src/authup.mjs`](src/authup.mjs) | Sign-in with the authorization code flow and PKCE, and what Alice may do |
| [`src/store.mjs`](src/store.mjs) | The filtered query |
| [`src/app.mjs`](src/app.mjs) | The web server, without a framework |
| [`public/`](public) | The two pages |

Kontor keeps its sessions in memory and has no logout, to stay short. It is an example, not a template for production.

## Clean up

```shell
docker compose down --volumes
```

## Test

`npm test` plays the story against the running demo: 13 deals, 4 with the rule, 13 again without it.

## Learn more

- [Why Authup?](https://authup.org/getting-started/why)
- [Filter your own data with Authup](https://authup.org/sdks/javascript/access/authorization)
- [Provisioning files](https://authup.org/guide/deployment/provisioning)

## License

[Apache 2.0](LICENSE)
