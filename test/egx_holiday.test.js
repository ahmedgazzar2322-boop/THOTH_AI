const test = require('node:test');
const assert = require('node:assert');
const holidayEngine = require('../egx_holiday_engine.js');

test('EGX Holiday: Identifies today (2026-10-08) as Armed Forces Day Observed holiday', () => {
  const session = holidayEngine.getEGXSession(new Date('2026-10-08T10:00:00Z'));
  assert.strictEqual(session.isHoliday, true);
  assert.strictEqual(session.isTradingDay, false);
  assert.strictEqual(session.isOpen, false);
  assert.strictEqual(session.phase, 'MARKET_HOLIDAY');
  assert.ok(session.holidayName.includes('Armed Forces Day'));
});

test('EGX Holiday: Identifies October 6 as National Holiday', () => {
  const res = holidayEngine.isEGXHoliday(new Date('2026-10-06T10:00:00Z'));
  assert.strictEqual(res.isHoliday, true);
  assert.ok(res.nameEn.includes('Armed Forces Day'));
});

test('EGX Holiday: Identifies Friday and Saturday as Egyptian weekends', () => {
  // 2026-10-09 is Friday
  const fri = holidayEngine.getEGXSession(new Date('2026-10-09T10:00:00Z'));
  assert.strictEqual(fri.isWeekend, true);
  assert.strictEqual(fri.isTradingDay, false);
  assert.strictEqual(fri.isOpen, false);

  // 2026-10-10 is Saturday
  const sat = holidayEngine.getEGXSession(new Date('2026-10-10T10:00:00Z'));
  assert.strictEqual(sat.isWeekend, true);
  assert.strictEqual(sat.isTradingDay, false);
});

test('EGX Holiday: Identifies normal Sunday trading day during market hours', () => {
  // 2026-10-11 is Sunday at 11:30 Cairo time
  const sunDate = new Date('2026-10-11T08:30:00Z'); // 08:30 UTC = 11:30 Cairo
  const sun = holidayEngine.getEGXSession(sunDate);
  assert.strictEqual(sun.isTradingDay, true);
  assert.strictEqual(sun.isHoliday, false);
  assert.strictEqual(sun.isWeekend, false);
  assert.strictEqual(sun.isOpen, true);
  assert.strictEqual(sun.phase, 'PRIME_EXECUTION');
});

test('EGX Holiday: Calculates next trading day after holiday weekend', () => {
  const nextDay = holidayEngine.getNextTradingDay(new Date('2026-10-08T10:00:00Z'));
  assert.strictEqual(nextDay, '2026-10-11'); // Next Sunday
});

test('EGX Holiday: Identifies key Egyptian holidays (Sham El-Nessim, Eid, Bank Holiday)', () => {
  assert.strictEqual(holidayEngine.isEGXHoliday(new Date('2026-01-01T10:00:00Z')).isHoliday, true);
  assert.strictEqual(holidayEngine.isEGXHoliday(new Date('2026-01-07T10:00:00Z')).isHoliday, true);
  assert.strictEqual(holidayEngine.isEGXHoliday(new Date('2026-04-13T10:00:00Z')).isHoliday, true);
});
