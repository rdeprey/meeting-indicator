const fetch = require('node-fetch')
const cron = require('node-cron')
const { DateTime } = require('luxon')
const { CHECK_INTERVAL, isWithinWorkHours, calendarWindow, isMeetingHappeningNow } = require('./timing')
const { getToken, tokenRequest, apiConfig } = require('./auth')

// Makes environment variables available
require('dotenv').config()

const workTimeZone = process.env.WORK_TIME_ZONE || 'local'
if (!DateTime.local().setZone(workTimeZone).isValid) {
  throw new Error('WORK_TIME_ZONE must be a valid time zone, such as America/Los_Angeles')
}

// Initializes the Adafruit i2c LCD screen
// Package details: https://www.npmjs.com/package/adafruit-i2c-lcd
const LCDPLATE = require('adafruit-i2c-lcd').plate

// Creates a reference to the LCD screen based on its i2c address
const lcd = new LCDPLATE(1, 0x20)

// Clears message on LCD screen and turns off the backlight
const turnOffScreen = () => {
  lcd.clear()
  lcd.backlight(lcd.colors.OFF)
}

// Runs when you enter CTRL + C
process.on('SIGINT', function () {
  turnOffScreen()
  lcd.close()
  process.exit()
})

// Gets the Microsoft Graph Explorer API auth token
const getAuthToken = async () => {
  const authResponse = await getToken(tokenRequest)
  return authResponse.accessToken
}

// Get's my user ID from Microsoft Graph Explorer API
const getUserId = async (apiOptions) => {
  const userRes = await fetch(apiConfig.uri, apiOptions)
  const { value } = await userRes.json()
  return value[0].id
}

// Gets the calendar events from Outlook using the Microsoft Graph Explorer API
const fetchMeetings = async (now) => {
  const accessToken = await getAuthToken()
  const { start, end } = calendarWindow(now)

  const options = {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'outlook.timezone="UTC"'
    }
  }

  const userId = await getUserId(options)

  // The OUTLOOK_CALENDAR_ID specifies which of your calendars to get meetings from
  const endpointWithQueryParams = `https://graph.microsoft.com/v1.0/users/${userId}/calendars/${process.env.OUTLOOK_CALENDAR_ID}/calendarview?startDateTime=${encodeURIComponent(start)}&endDateTime=${encodeURIComponent(end)}`

  const meetingRes = await fetch(endpointWithQueryParams, options)
  const { value: meetings } = await meetingRes.json()

  return meetings
}

// A slow calendar request should not let two checks race to write the display.
let checking = false
const start = async () => {
  if (checking) return
  checking = true

  try {
    const now = DateTime.utc()
    if (!isWithinWorkHours(now, workTimeZone)) {
      turnOffScreen()
      return
    }

    const meetings = await fetchMeetings(now)
    const checkedAt = DateTime.utc()
    if (!isWithinWorkHours(checkedAt, workTimeZone)) {
      turnOffScreen()
      return
    }

    const isHappeningNow = isMeetingHappeningNow(meetings, checkedAt)

    // Clear the previous message from the screen
    lcd.clear()

    // If there's a meeting happening, show a message and make the screen red
    if (isHappeningNow) {
      lcd.backlight(lcd.colors.RED)
      lcd.message('Meeting in\nProgress!')
    } else {
      // If there isn't a meeting happening, show a message and make the screen green
      lcd.backlight(lcd.colors.GREEN)
      lcd.message("I'm free!")
    }
  } catch (error) {
    console.log(error)
    await fetch(
      `https://api.pushover.net/1/messages.json?title=Meeting+Indicator+Error&message=${error.message}&token=${process.env.PUSHOVER_TOKEN}&user=${process.env.PUSHOVER_USER}`,
      { method: 'POST' }
    )
  } finally {
    checking = false
  }
}

cron.schedule(CHECK_INTERVAL, start) // runs once a minute
start()
