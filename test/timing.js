const assert = require('assert')
const { DateTime } = require('luxon')
const { CHECK_INTERVAL, isWithinWorkHours, calendarWindow, isMeetingHappeningNow } = require('../timing')

const time = (iso) => DateTime.fromISO(iso, { setZone: true })
const zone = 'America/Los_Angeles'
const work = (iso) => isWithinWorkHours(time(iso), zone)

assert.strictEqual(CHECK_INTERVAL, '* * * * *')
// 9 a.m. opens and 5 p.m. closes at the same local hour year-round.
assert.strictEqual(work('2026-01-05T16:59:59Z'), false)
assert.strictEqual(work('2026-01-05T17:00:00Z'), true)
assert.strictEqual(work('2026-01-06T00:59:59Z'), true) // Monday in LA, Tuesday UTC
assert.strictEqual(work('2026-01-06T01:00:00Z'), false)
assert.strictEqual(work('2026-07-06T16:00:00Z'), true)
assert.strictEqual(work('2026-07-07T00:00:00Z'), false)
// Friday afternoon remains a workday even after midnight UTC.
assert.strictEqual(work('2026-01-10T00:30:00Z'), true)
assert.strictEqual(work('2026-01-10T17:00:00Z'), false)

assert.deepStrictEqual(calendarWindow(time('2026-01-05T15:45:00-08:00')), {
  start: '2026-01-05T23:45:00.000Z',
  end: '2026-01-06T00:15:00.000Z'
})

const meeting = (start, end) => ({ start: { dateTime: start }, end: { dateTime: end } })
const meetings = [meeting('2026-01-05T17:00:00.0000000', '2026-01-05T18:00:00.0000000')]
assert.strictEqual(isMeetingHappeningNow(meetings, time('2026-01-05T16:59:59Z')), false)
assert.strictEqual(isMeetingHappeningNow(meetings, time('2026-01-05T17:00:00Z')), true)
assert.strictEqual(isMeetingHappeningNow(meetings, time('2026-01-05T17:59:59Z')), true)
assert.strictEqual(isMeetingHappeningNow(meetings, time('2026-01-05T18:00:00Z')), false)
assert.strictEqual(isMeetingHappeningNow(
  meetings.concat(meeting('2026-01-05T10:00:00-08:00', '2026-01-05T10:30:00-08:00')),
  time('2026-01-05T18:00:00Z')
), true)
assert.strictEqual(isMeetingHappeningNow([meeting('bad', 'bad'), {}], time('2026-01-05T17:00:00Z')), false)
assert.strictEqual(isMeetingHappeningNow([], time('2026-01-05T17:00:00Z')), false)
console.log('Timing tests passed')
