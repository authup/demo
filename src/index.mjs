import process from 'node:process';
import { startKontor } from './app.mjs';

const port = Number(process.env.PORT || 4000);
const { url, stop } = await startKontor({
    port,
    url: process.env.KONTOR_URL || `http://localhost:${port}`,
    authup: {
        url: process.env.AUTHUP_URL || 'http://localhost:3000',
        internalUrl: process.env.AUTHUP_INTERNAL_URL,
        realm: 'acme',
        clientId: 'kontor',
        clientSecret: process.env.CLIENT_SECRET || 'kontor-demo-secret',
    },
});
console.log(`Kontor is ready: ${url}`);
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
