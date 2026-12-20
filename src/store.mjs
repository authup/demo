// The table of Kontor, and the one place that decides which rows are read.
import { DatabaseSync } from 'node:sqlite';
import { scopeReadQuery } from '@authup/access';
import { Adapter, sqlite } from '@rapiq/adapter-sql';
import { Pagination, Query } from '@rapiq/core';

const PAGE_SIZE = 50;

export class DealStore {
    constructor(deals) {
        this.db = new DatabaseSync(':memory:');
        this.db.exec(`CREATE TABLE deal (
            id INTEGER PRIMARY KEY, name TEXT, status TEXT, region TEXT, stage INTEGER, owner TEXT, closes TEXT, value INTEGER, realmId TEXT
        )`);
        const insert = this.db.prepare(`INSERT INTO deal (name, status, region, stage, owner, closes, value, realmId)
            VALUES (:name, :status, :region, :stage, :owner, :closes, :value, :realmId)`);
        deals.forEach((deal) => insert.run(deal));
    }

    /** The deals this user may see, and totals over exactly the same rows. */
    async list(authorization) {
        const scope = await scopeReadQuery(
            new Query({ pagination: new Pagination(PAGE_SIZE, 0) }),
            authorization,
            { names: ['deal_read'] },
        );
        // A policy without an equivalent filter: check the rows one by one, or refuse.
        if (scope.post) throw new Error('This policy cannot be expressed as a filter.');

        const { where, params, limit, offset } = new Adapter({ ...sqlite, rootAlias: 'deal' }).execute(scope.query);
        const from = `FROM deal${where ? ` WHERE ${where}` : ''}`;

        return {
            deals: this.db.prepare(`SELECT name, region, stage, owner, closes, value ${from} ORDER BY name LIMIT ${limit} OFFSET ${offset}`).all(...params),
            ...this.db.prepare(`SELECT COUNT(*) AS count, COALESCE(SUM(value), 0) AS value ${from}`).get(...params),
            stages: this.db.prepare(`SELECT stage, COUNT(*) AS count, SUM(value) AS value ${from} GROUP BY stage`).all(...params),
        };
    }
}
