const { DateTime } = require('luxon')

const CHECK_INTERVAL = '* * * * *'

const isWithinWorkHours = (now, workTimeZone) => {
  const local = now.setZone(workTimeZone)
  return local.weekday <= 5 && local.hour >= 9 && local.hour < 17
}

const calendarWindow = (now) => {
  const start = now.toUTC()
  return { start: start.toISO(), end: start.plus({ minutes: 30 }).toISO() }
}

const isMeetingHappeningNow = (meetings, now) => {
  const instant = now.toMillis()
  return (meetings || []).some(({ start, end }) => {
    if (!start || !end || typeof start.dateTime !== 'string' ||
        typeof end.dateTime !== 'string') {
      return false
    }

    // CalendarView returns UTC. Offset-free values are UTC, not Pi-local time.
    const startsAt = DateTime.fromISO(start.dateTime, { zone: 'utc' }).toMillis()
    const endsAt = DateTime.fromISO(end.dateTime, { zone: 'utc' }).toMillis()
    return startsAt <= instant && instant < endsAt
  })
}

module.exports = { CHECK_INTERVAL, isWithinWorkHours, calendarWindow, isMeetingHappeningNow }
