// Shared by the tests: the live weather service is answered by the test itself (an empty answer), so no test depends on the internet.
// With an empty answer the game falls back to the likely weather for the date, as it does on a PC with no internet.
module.exports = async page => { await page.route(/open-meteo\.com/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{}' })); return page; };
