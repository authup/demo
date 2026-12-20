// The sample data of Kontor: company, region, stage, owner, closing date, value.
const ACME = [
    ['Aldermoor Foods', 'Europe', 2, 'Sofia', '14 Jan', 84000],
    ['Andina Coffee', 'Americas', 0, 'Tom', '2 Mar', 42500],
    ['Brightwell Clinics', 'Americas', 3, 'Mei', '9 Jan', 156000],
    ['Casa Lindo Hotels', 'Europe', 1, 'Jonas', '28 Jan', 67200],
    ['Kitano Optics', 'Asia', 2, 'Mei', '20 Jan', 118400],
    ['Lotus Bay Ferries', 'Asia', 1, 'Tom', '11 Feb', 93000],
    ['Mirae Robotics', 'Asia', 3, 'Sofia', '7 Jan', 204000],
    ['Nordhavn Cycles', 'Europe', 3, 'Jonas', '16 Jan', 58900],
    ['Prairie Grain Co.', 'Americas', 1, 'Sofia', '5 Feb', 71300],
    ['Redwood Modular', 'Americas', 2, 'Jonas', '23 Jan', 139000],
    ['Saigon Paperworks', 'Asia', 0, 'Mei', '19 Feb', 36800],
    ['Tidewater Rail', 'Americas', 1, 'Tom', '30 Jan', 187500],
    ['Velden Acoustics', 'Europe', 0, 'Sofia', '24 Feb', 47600],
];

/** Two tenants share one table. Alice works at acme. */
export const DEALS = [
    ...ACME.map(([name, region, stage, owner, closes, value]) => ({ name, region, stage, owner, closes, value, status: 'active', tenant: 'acme' })),
    // never on Alice's screen: a lost deal, and one of another tenant
    { name: 'Harbour Lane Books', region: 'Europe', stage: 1, owner: 'Tom', closes: '1 Feb', value: 50000, status: 'lost', tenant: 'acme' },
    { name: 'Globex Energy', region: 'Europe', stage: 1, owner: 'Tom', closes: '1 Feb', value: 50000, status: 'active', tenant: 'globex' },
];
