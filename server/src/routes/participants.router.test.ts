import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import express from 'express'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { pool } from '@/utils/database.js'
import { errorHandler } from '@/routes/error.route.js'
import participantsRouter from '@/routes/participants.router.js'
import { getViewTables } from '@/services/participantQuery.service.js'
import type { ActivityList } from '@shared/api/generated/schemas/activityList.zod.js'
import type { Participant } from '@shared/api/generated/schemas/participant.zod.js'
import type { ParticipantBurden } from '@shared/api/generated/schemas/participantBurden.zod.js'
import type { ParticipantPage } from '@shared/api/generated/schemas/participantPage.zod.js'
import type { ParticipantSearchResult } from '@shared/api/generated/schemas/participantSearchResult.zod.js'

/**
 * Integration tests for the /participants endpoints.
 *
 * Every request goes through the real router, controllers, services and repositories to a real
 * PostgreSQL database: PGlite, in memory, created from db/schema.sql. Each test inserts only the
 * rows it needs, so the expected values can be read from the test itself.
 *
 * The database runs in the America/New_York time zone, so a year that is not taken in UTC fails.
 * Like pg, PGlite returns bigint and numeric values as strings here, so a missing cast fails too.
 */
vi.mock('@/utils/database.js', async () => {
  const fs = await import('node:fs')
  const { PGlite, types } = await import('@electric-sql/pglite')
  const db = await PGlite.create()
  const schema = fs.readFileSync(new URL('../../../db/schema.sql', import.meta.url), 'utf8')
  await db.exec(schema.replace(/^\\.*$/gm, ''))
  await db.exec(`SET TIME ZONE 'America/New_York'`)
  const parsers = { [types.INT8]: (value: string) => value, [types.NUMERIC]: (value: string) => value }
  return { pool: { query: (text: string, params?: unknown[]) => db.query(text, params, { parsers }) } }
})

// ============================================================================
// Test data
// ============================================================================

let nextId = 1

/** A UUID that is unique within the test run; each call returns a higher one. */
const uuid = () => `00000000-0000-0000-0000-${String(nextId++).padStart(12, '0')}`

/** Adds a participant who has not dropped out. */
const addParticipant = async (id: string, { age = 50, sex = 'Female', status = 'Active' } = {}) => {
  await pool.query(
    `INSERT INTO participant VALUES ($1, $2, '2024-01-01', $3, NULL, NULL, $4, 'Some college', 'Student', $5, 1)`,
    [id, uuid(), status, age, sex],
  )
}

/** Adds an in-person procedure; a procedure that was not completed has no end time and no duration. */
const addProcedure = async (id: string, name: string, start: string, { minutes = 30, completed = true } = {}) => {
  await pool.query(
    `INSERT INTO inperson_burden_events VALUES ($1, $2, $3, 'In-Person', $4, $5, $6, $7, 1)`,
    [nextId++, id, name, start, completed ? start : null, completed ? minutes : null, completed ? 'Completed' : 'Not Completed'],
  )
}

/** Adds the radiation dose of a participant's DEXA scan. */
const addDexaRadiation = async (id: string, msv: number) => {
  await pool.query(`INSERT INTO dxx_j (participant_identifier, dxaexsts, radiation_msv, import_file_id) VALUES ($1, 1, $2, 1)`, [id, msv])
}

/** Adds an on-site survey that took `seconds`, with the race, county and phone the participant gave. */
const addSurvey = async (id: string, start: string, { seconds = 600, name = 'Depression', white = true, county = 8, phone = '5550001111' } = {}) => {
  await pool.query(
    `INSERT INTO test_data_surveys VALUES ($1, $2, $2, $2, $3, $4, $5, true, 50, $6, $7, $8, 1)`,
    [id, start, seconds, nextId++, name, white, county, phone],
  )
}

/** Adds a sent email; `deliveredAt` null means it was never delivered. */
const addEmail = async (id: string, address: string, deliveredAt: string | null) => {
  const messageId = uuid()
  await pool.query(`INSERT INTO email_send (participant_id, participant_identifier, message_id, to_email_address, import_file_id) VALUES ($1, $2, $3, $4, 1)`, [uuid(), id, messageId, address])
  await pool.query(`INSERT INTO email_delivery (participant_id, participant_identifier, message_id, delivery_timestamp, import_file_id) VALUES ($1, $2, $3, $4, 1)`, [uuid(), id, messageId, deliveredAt])
}

/** Adds a sent SMS. */
const addSms = async (id: string, phone: string, sentAt: string) => {
  await pool.query(`INSERT INTO sms_send (participant_id, participant_identifier, message_id, phone_number, timestamp, import_file_id) VALUES ($1, $2, $3, $4, $5, 1)`, [uuid(), id, uuid(), phone, sentAt])
}

// ============================================================================
// Test server
// ============================================================================

let server: Server
let baseUrl = ''

/** Sends a GET request; `T` is the spec's response type for a 200. */
const get = async <T>(path: string) => {
  const response = await fetch(baseUrl + path)
  return { status: response.status, type: response.headers.get('content-type'), body: (await response.json()) as T }
}

/** Sends POST /participants/query with the given body. */
const post = async (body: unknown) => {
  const response = await fetch(`${baseUrl}/query`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return { status: response.status, type: response.headers.get('content-type'), body: (await response.json()) as ParticipantPage }
}

/** Sends POST /participants/query with a raw, possibly invalid, JSON text. */
const postRaw = async (text: string) => {
  const response = await fetch(`${baseUrl}/query`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: text })
  return { status: response.status, type: response.headers.get('content-type'), body: (await response.json()) as unknown }
}

/** Starts the router on a free port, mounted like in app.ts. */
beforeAll(async () => {
  const app = express()
  app.use(express.json())
  app.use('/api/participants', participantsRouter)
  app.use(errorHandler)
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/participants`
})

afterAll(() => {
  server.close()
})

/** Every test starts with an empty database that has one import file, which all rows refer to. */
beforeEach(async () => {
  await pool.query('TRUNCATE import_file RESTART IDENTITY CASCADE')
  await pool.query(`INSERT INTO import_file (file_name) VALUES ('test.csv')`)
})

afterEach(() => {
  vi.restoreAllMocks()
})

// ============================================================================
// GET /participants/{participantId}
// ============================================================================

describe('GET /participants/{participantId}', () => {
  /** Race and county come from the earliest survey, email from the first email, phone from the first SMS. */
  it('returns the details, with race and county from the earliest survey and the first email and SMS', async () => {
    await addParticipant('P0001', { age: 56, sex: 'Male', status: 'Completed' })
    await addSurvey('P0001', '2022-07-09 10:00:00', { white: false, county: 3 })
    await addSurvey('P0001', '2022-07-08 10:00:00', { white: true, county: 8 })
    await addEmail('P0001', 'first@example.org', null)
    await addEmail('P0001', 'second@example.org', null)
    await addSms('P0001', '+15550000002', '2025-03-01T10:00:00Z')
    await addSms('P0001', '+15550000001', '2025-02-01T10:00:00Z')

    const { status, body } = await get<Participant>('/P0001')

    expect(status).toBe(200)
    expect(body).toEqual({
      participantId: 'P0001', age: 56, sex: 'Male', race: 'White', county: '8', state: null,
      studyStatus: 'Completed', name: null, email: 'first@example.org', phone: '+15550000001',
    })
  })

  /** Without any SMS, the phone number from the survey is used. */
  it('uses the survey phone when no SMS was sent', async () => {
    await addParticipant('P0001')
    await addSurvey('P0001', '2022-07-08 10:00:00', { phone: '5551234567' })

    const { body } = await get<Participant>('/P0001')

    expect(body.phone).toBe('5551234567')
  })

  /** Without surveys and messages, race, county, email and phone are null. */
  it('returns null for what a participant without surveys or messages does not have', async () => {
    await addParticipant('P0001')

    const { body } = await get<Participant>('/P0001')

    expect(body).toMatchObject({ race: null, county: null, email: null, phone: null })
  })

  /** An unknown ID gives a 404 problem response. */
  it('returns 404 for an unknown participant', async () => {
    const { status, body } = await get('/P9999')

    expect(status).toBe(404)
    expect(body).toMatchObject({ type: 'urn:problem:not-found' })
  })
})

// ============================================================================
// GET /participants/{participantId}/burden
// ============================================================================

const ZERO_BURDEN = {
  timeMinutes: 0, timeByExamElement: [], radiationMsv: 0, emailsSent: 0, smsSent: 0,
  coreExamCompleted: 0, additionalStudies: 0, participation: 0, contactFrequency: 0,
}

/** The burden of one year in a /burden response, or undefined when that year has no data. */
const burdenIn = (body: ParticipantBurden, year: number) => body.perYear.find((entry) => entry.year === year)?.burden

describe('GET /participants/{participantId}/burden', () => {
  /** A participant without activities or messages has no years and only zero totals. */
  it('returns no years and zero totals for a participant without activities', async () => {
    await addParticipant('P0001')

    const { status, body } = await get<ParticipantBurden>('/P0001/burden')

    expect(status).toBe(200)
    expect(body).toEqual({ cumulative: ZERO_BURDEN, perYear: [] })
  })

  /** The core exam counts 1 in the year of the later of Body Measures and Blood Pressure, and 0 in other years. */
  it('counts the core exam once, in the year the later core procedure was completed', async () => {
    await addParticipant('P0001')
    await addProcedure('P0001', 'Body Measures', '2017-12-20 10:00:00', { minutes: 20 })
    await addProcedure('P0001', 'Blood Pressure', '2018-01-05 10:00:00', { minutes: 10 })

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(burdenIn(body, 2017)).toMatchObject({ coreExamCompleted: 0, participation: 0, timeMinutes: 20 })
    expect(burdenIn(body, 2018)).toMatchObject({ coreExamCompleted: 1, participation: 1, timeMinutes: 10 })
    expect(body.cumulative).toMatchObject({ coreExamCompleted: 1, timeMinutes: 30 })
  })

  /** When one core procedure was not completed, the core exam is 0; the completed one still counts for time. */
  it('does not count the core exam when a core procedure was not completed', async () => {
    await addParticipant('P0001')
    await addProcedure('P0001', 'Body Measures', '2018-03-01 10:00:00', { minutes: 20 })
    await addProcedure('P0001', 'Blood Pressure', '2018-03-02 10:00:00', { completed: false })

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(body.cumulative).toMatchObject({ coreExamCompleted: 0, timeMinutes: 20 })
  })

  /** Survey time counts in minutes under the survey's name; surveys are not part of the core exam. */
  it('counts on-site surveys for time but not for the core exam', async () => {
    await addParticipant('P0001')
    await addSurvey('P0001', '2022-07-08 10:00:00', { seconds: 600, name: 'Depression' })

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(burdenIn(body, 2022)).toMatchObject({
      timeMinutes: 10, coreExamCompleted: 0, timeByExamElement: [{ examElement: 'Depression', timeMinutes: 10 }],
    })
  })

  /** Radiation comes from the completed DEXA scan; each completed additional study counts in its own year. */
  it('counts radiation from completed DEXA scans and each additional study in its own year', async () => {
    await addParticipant('P0001')
    await addProcedure('P0001', 'DEXA Scan', '2018-03-01 10:00:00')
    await addDexaRadiation('P0001', 3.5)
    await addProcedure('P0001', 'Liver Ultrasound', '2019-03-01 10:00:00')

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(burdenIn(body, 2018)).toMatchObject({ radiationMsv: 3.5, additionalStudies: 1, participation: 1 })
    expect(burdenIn(body, 2019)).toMatchObject({ radiationMsv: 0, additionalStudies: 1, participation: 1 })
    expect(body.cumulative).toMatchObject({ radiationMsv: 3.5, additionalStudies: 2, participation: 2 })
  })

  /** A DEXA scan that was not completed adds no radiation and no additional study, even with a dose on record. */
  it('counts no radiation and no study for a DEXA scan that was not completed', async () => {
    await addParticipant('P0001')
    await addProcedure('P0001', 'DEXA Scan', '2018-03-01 10:00:00', { completed: false })
    await addDexaRadiation('P0001', 3.5)

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(body.cumulative).toMatchObject({ radiationMsv: 0, additionalStudies: 0 })
  })

  /** Years come in ascending order, whatever order the activities were added in. */
  it('returns the years in ascending order', async () => {
    await addParticipant('P0001')
    await addSurvey('P0001', '2023-07-08 10:00:00')
    await addProcedure('P0001', 'Body Measures', '2017-03-01 10:00:00')
    await addSms('P0001', '+15550000001', '2025-02-01T10:00:00Z')

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(body.perYear.map((entry) => entry.year)).toEqual([2017, 2023, 2025])
  })

  /** Participation is the core exam plus the additional studies of the same year. */
  it('adds the core exam and additional studies of the same year into participation', async () => {
    await addParticipant('P0001')
    await addProcedure('P0001', 'Body Measures', '2018-03-01 10:00:00')
    await addProcedure('P0001', 'Blood Pressure', '2018-03-02 10:00:00')
    await addProcedure('P0001', 'DEXA Scan', '2018-03-03 10:00:00')
    await addProcedure('P0001', 'Liver Ultrasound', '2018-03-04 10:00:00')

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(burdenIn(body, 2018)).toMatchObject({ coreExamCompleted: 1, additionalStudies: 2, participation: 3 })
  })

  /**
   * Delivered emails count in the UTC year of delivery, SMS in the UTC year sent; undelivered emails
   * do not count. 2025-01-01 02:00 UTC is still 2024 in the database's time zone.
   */
  it('counts delivered emails in their delivery year and SMS in their send year, in UTC', async () => {
    await addParticipant('P0001')
    await addEmail('P0001', 'a@example.org', '2025-01-01T02:00:00Z')
    await addEmail('P0001', 'a@example.org', '2024-06-01T08:00:00Z')
    await addEmail('P0001', 'a@example.org', null)
    await addSms('P0001', '+15550000001', '2025-01-01T02:00:00Z')

    const { body } = await get<ParticipantBurden>('/P0001/burden')

    expect(burdenIn(body, 2024)).toMatchObject({ emailsSent: 1, smsSent: 0, contactFrequency: 1 })
    expect(burdenIn(body, 2025)).toMatchObject({ emailsSent: 1, smsSent: 1, contactFrequency: 2 })
    expect(body.cumulative).toMatchObject({ emailsSent: 2, smsSent: 1, contactFrequency: 3 })
  })

  /** An unknown ID gives 404, not zero totals. */
  it('returns 404 for an unknown participant', async () => {
    const { status } = await get('/P9999/burden')

    expect(status).toBe(404)
  })
})

// ============================================================================
// GET /participants/{participantId}/activities
// ============================================================================

describe('GET /participants/{participantId}/activities', () => {
  /** Procedures and surveys come in order of start time, not name, with every field of the spec's Activity. */
  it('lists procedures and surveys by start time', async () => {
    await addParticipant('P0001')
    await addSurvey('P0001', '2022-07-08 10:00:00', { seconds: 600, name: 'Anxiety' })
    await addProcedure('P0001', 'DEXA Scan', '2018-03-02 09:00:00', { completed: false })
    await addProcedure('P0001', 'Blood Pressure', '2018-03-01 14:30:00', { minutes: 12.5 })

    const { status, body } = await get<ActivityList>('/P0001/activities')

    expect(status).toBe(200)
    expect(body.activities).toEqual([
      { date: '2018-03-01T14:30:00Z', examElement: 'Blood Pressure', examType: 'core', additionalStudy: null,
        type: 'procedure', location: 'In-Person', durationMinutes: 12.5, radiationMsv: 0, status: 'completed' },
      { date: '2018-03-02T09:00:00Z', examElement: 'DEXA Scan', examType: 'auxiliary', additionalStudy: 'Bone density study',
        type: 'procedure', location: 'In-Person', durationMinutes: null, radiationMsv: null, status: 'notCompleted' },
      { date: '2022-07-08T10:00:00Z', examElement: 'Anxiety', examType: 'core', additionalStudy: null,
        type: 'survey', location: 'On-site', durationMinutes: 10, radiationMsv: 0, status: 'completed' },
    ])
  })

  /** A survey without a name has `examElement` null, which the spec allows. */
  it('returns a survey without a name with examElement null', async () => {
    await addParticipant('P0001')
    await pool.query(`INSERT INTO test_data_surveys VALUES ('P0001', '2022-07-08 10:00:00', '2022-07-08 10:00:00', '2022-07-08 10:00:00', 60, 1, NULL, true, 50, true, 8, '5550001111', 1)`)

    const { body } = await get<ActivityList>('/P0001/activities')

    expect(body.activities[0]).toMatchObject({ examElement: null, type: 'survey' })
  })

  /** A participant without activities gets an empty list. */
  it('returns an empty list for a participant without activities', async () => {
    await addParticipant('P0001')

    const { body } = await get<ActivityList>('/P0001/activities')

    expect(body).toEqual({ activities: [] })
  })

  /** An unknown ID gives 404, not an empty list. */
  it('returns 404 for an unknown participant', async () => {
    const { status } = await get('/P9999/activities')

    expect(status).toBe(404)
  })
})

// ============================================================================
// GET /participants/search
// ============================================================================

/** The participant IDs a search returns, in order. */
const search = async (query: string) => {
  const { body } = await get<ParticipantSearchResult>(`/search?query=${encodeURIComponent(query)}`)
  return body.participants.map((match) => match.participantId)
}

describe('GET /participants/search', () => {
  /** The query matches the start of the participant ID, in any case. */
  it('matches the start of the participant ID, ignoring case', async () => {
    for (const id of ['P0001', 'P0002', 'P0010']) await addParticipant(id)

    expect(await search('p000')).toEqual(['P0001', 'P0002'])
  })

  /** The query also matches the start of an email address, an SMS phone number or a survey phone number. */
  it('matches the start of an email address, SMS phone or survey phone', async () => {
    for (const id of ['P0001', 'P0002', 'P0003']) await addParticipant(id)
    await addEmail('P0001', 'anna@example.org', null)
    await addSms('P0002', '+15550002222', '2025-02-01T10:00:00Z')
    await addSurvey('P0003', '2022-07-08 10:00:00', { phone: '5559990000' })

    expect([await search('ANNA'), await search('+1555'), await search('555999')]).toEqual([['P0001'], ['P0002'], ['P0003']])
  })

  /** Text in the middle of an email address does not match. */
  it('does not match text in the middle', async () => {
    await addParticipant('P0001')
    await addEmail('P0001', 'anna@example.org', null)

    expect(await search('example')).toEqual([])
  })

  /** The SQL wildcards % and _ only match themselves. */
  it('treats % and _ as normal characters', async () => {
    await addParticipant('P0001')

    expect([await search('%'), await search('P_0')]).toEqual([[], []])
  })

  /** Without a limit, the first 25 matches by ID are returned, with the total of all matches. */
  it('returns 25 matches by default, with the total of all matches', async () => {
    for (let i = 1; i <= 30; i++) await addParticipant(`P${String(i).padStart(4, '0')}`)

    const { status, body } = await get<ParticipantSearchResult>('/search?query=P')

    expect(status).toBe(200)
    expect(body.total).toBe(30)
    expect(body.participants).toHaveLength(25)
    expect(body.participants[0]).toEqual({ participantId: 'P0001', name: null })
  })

  /** A limit in the query string returns at most that many matches; the total still counts all of them. */
  it('returns at most `limit` matches', async () => {
    for (const id of ['P0001', 'P0002', 'P0003']) await addParticipant(id)

    const { status, body } = await get<ParticipantSearchResult>('/search?query=P&limit=2')

    expect(status).toBe(200)
    expect(body).toEqual({ total: 3, participants: [{ participantId: 'P0001', name: null }, { participantId: 'P0002', name: null }] })
  })

  /** The largest limit the spec allows, 250, is accepted. */
  it('accepts a limit of 250', async () => {
    await addParticipant('P0001')

    const { status } = await get('/search?query=P&limit=250')

    expect(status).toBe(200)
  })

  /** A request without a query, or with a limit that is not a whole number from 1 to 250, gives 400. */
  it.each([
    ['no query', '/search'],
    ['an empty query', '/search?query='],
    ['a limit of 0', '/search?query=P&limit=0'],
    ['a limit above 250', '/search?query=P&limit=251'],
    ['a limit that is not a number', '/search?query=P&limit=ten'],
    ['a limit with decimals', '/search?query=P&limit=2.5'],
  ])('returns 400 for %s', async (_case, path) => {
    const { status, body } = await get(path)

    expect(status).toBe(400)
    expect(body).toMatchObject({ type: 'urn:problem:invalid-data' })
  })
})

// ============================================================================
// POST /participants/query
// ============================================================================

const TIME = 'Time burden (min)'
const TIME_BANDS = [{ column: TIME, bands: [{ label: 'Low', upperBound: 100 }, { label: 'High' }] }]

/**
 * The participants of every table test:
 * - P0001: Female, 40. 2017: core exam (100 + 100 min) and a DEXA scan (30 min, 3.2 mSv). 2022: a 20 minute survey.
 * - P0002: Male, 30. 2018: Body Measures (50 min); Blood Pressure not completed. No survey, so no race.
 * - P0003: Female, 55. No activities.
 */
const addTableParticipants = async () => {
  await addParticipant('P0001', { age: 40, sex: 'Female' })
  await addProcedure('P0001', 'Body Measures', '2017-03-01 10:00:00', { minutes: 100 })
  await addProcedure('P0001', 'Blood Pressure', '2017-03-02 10:00:00', { minutes: 100 })
  await addProcedure('P0001', 'DEXA Scan', '2017-03-03 10:00:00', { minutes: 30 })
  await addDexaRadiation('P0001', 3.2)
  await addSurvey('P0001', '2022-07-08 10:00:00', { seconds: 1200 })
  await addParticipant('P0002', { age: 30, sex: 'Male' })
  await addProcedure('P0002', 'Body Measures', '2018-03-01 10:00:00', { minutes: 50 })
  await addProcedure('P0002', 'Blood Pressure', '2018-03-02 10:00:00', { completed: false })
  await addParticipant('P0003', { age: 55, sex: 'Female' })
}

/** Requests one column and returns [participant ID, value] for each row, in order. */
const queryColumn = async (body: object, column: string) => {
  const response = await post({ view: {}, ...body, columns: [column] })
  return response.body.rows.map((row) => [row.participantId, row.values[column]])
}

describe('POST /participants/query', () => {
  beforeEach(addTableParticipants)

  /** Without sort or page, the first 25 participants come by ID, with only the requested columns. */
  it('returns the requested columns of the first 25 participants, ordered by ID', async () => {
    const { status, body } = await post({ view: {}, columns: ['Participant ID', 'Age', 'Sex', 'Race'] })

    expect(status).toBe(200)
    expect(body).toEqual({
      total: 3, page: 1, pageSize: 25, columns: ['Participant ID', 'Age', 'Sex', 'Race'],
      rows: [
        { participantId: 'P0001', values: { 'Participant ID': 'P0001', Age: 40, Sex: 'Female', Race: 'White' } },
        { participantId: 'P0002', values: { 'Participant ID': 'P0002', Age: 30, Sex: 'Male', Race: null } },
        { participantId: 'P0003', values: { 'Participant ID': 'P0003', Age: 55, Sex: 'Female', Race: null } },
      ],
    })
  })

  /** Without selected years, a burden column is the total over every year with data. */
  it('sums burden columns over all years when the view selects none', async () => {
    expect(await queryColumn({}, TIME)).toEqual([['P0001', 250], ['P0002', 50], ['P0003', 0]])
  })

  /** With selected years, a burden column is the total over those years only. */
  it('sums burden columns over the selected years only', async () => {
    expect(await queryColumn({ view: { years: [2022] } }, TIME)).toEqual([['P0001', 20], ['P0002', 0], ['P0003', 0]])
  })

  /** Emails that were never delivered are not counted. */
  it('counts only delivered emails', async () => {
    await addEmail('P0003', 'a@example.org', '2025-03-01T10:00:00Z')
    await addEmail('P0003', 'a@example.org', null)

    expect(await queryColumn({}, 'Emails sent')).toEqual([['P0001', 0], ['P0002', 0], ['P0003', 1]])
  })

  /** Emails and SMS count in their UTC year. 2025-01-01 02:00 UTC is still 2024 in the database's time zone. */
  it('counts delivered emails and SMS in their UTC year, like the burden endpoint', async () => {
    await addEmail('P0003', 'a@example.org', '2025-01-01T02:00:00Z')
    await addSms('P0003', '+15550000003', '2025-01-01T02:00:00Z')
    const view = { years: [2025] }

    expect([await queryColumn({ view }, 'Emails sent'), await queryColumn({ view }, 'SMS sent')]).toEqual([
      [['P0001', 0], ['P0002', 0], ['P0003', 1]],
      [['P0001', 0], ['P0002', 0], ['P0003', 1]],
    ])
  })

  /** The core exam counts only when both core procedures were completed, as on the burden endpoint. */
  it('uses the same core exam rule as the burden endpoint', async () => {
    expect(await queryColumn({}, 'Core exam completed')).toEqual([['P0001', 1], ['P0002', 0], ['P0003', 0]])
  })

  /** "<column> band" comes back once per selected year, in ascending order, each from that year's value. */
  it('returns a band column once per selected year, each from that year only', async () => {
    const { body } = await post({ view: { years: [2022, 2017], bands: TIME_BANDS }, columns: [`${TIME} band`] })

    expect(body.columns).toEqual([`${TIME} band 2017`, `${TIME} band 2022`])
    expect(body.rows[0]?.values).toEqual({ [`${TIME} band 2017`]: 'High', [`${TIME} band 2022`]: 'Low' })
  })

  /** A value equal to a band's upper bound falls in the next band: age 40 with a bound of 40 is Old. */
  it('treats the upper bound of a band as exclusive', async () => {
    const view = { years: [2017], bands: [{ column: 'Age', bands: [{ label: 'Young', upperBound: 40 }, { label: 'Old' }] }] }

    const { body } = await post({ view, columns: ['Age band'] })

    expect(body.rows.map((row) => row.values['Age band 2017'])).toEqual(['Old', 'Young', 'Old'])
  })

  /** A participant has to match every filter of the view. */
  it('keeps participants that match every filter', async () => {
    const view = { filters: [{ column: 'Sex', values: ['Female'] }, { column: 'Age', min: 41 }] }

    expect(await queryColumn({ view }, 'Participant ID')).toEqual([['P0003', 'P0003']])
  })

  /** A range filter includes values equal to its minimum and maximum. */
  it('includes the minimum and maximum of a range filter', async () => {
    const view = { filters: [{ column: 'Age', min: 30, max: 40 }] }

    expect(await queryColumn({ view }, 'Age')).toEqual([['P0001', 40], ['P0002', 30]])
  })

  /** A participant without a value never matches a value filter. */
  it('leaves participants without a value out of a value filter', async () => {
    const view = { filters: [{ column: 'Race', values: ['White', 'Other'] }] }

    expect(await queryColumn({ view }, 'Race')).toEqual([['P0001', 'White']])
  })

  /** A filter on "<column> band" uses the band of the selected years combined. */
  it('filters a band on the selected years combined', async () => {
    const view = { bands: TIME_BANDS, filters: [{ column: `${TIME} band`, values: ['High'] }] }

    expect(await queryColumn({ view }, TIME)).toEqual([['P0001', 250]])
  })

  /** Rows are sorted on the given column in the given direction. */
  it('sorts on a column in the requested direction', async () => {
    expect(await queryColumn({ sort: { column: 'Age', direction: 'desc' } }, 'Age')).toEqual([['P0003', 55], ['P0001', 40], ['P0002', 30]])
  })

  /** Participants without a value come last in both directions, in ID order. */
  it('puts participants without a value last, also when sorting descending', async () => {
    expect(await queryColumn({ sort: { column: 'Race', direction: 'desc' } }, 'Race')).toEqual([['P0001', 'White'], ['P0002', null], ['P0003', null]])
  })

  /** Excluded participants are not in the rows and not in the total. */
  it('leaves out excluded participants, also from the total', async () => {
    const { body } = await post({ view: { excludedParticipantIds: ['P0002'] }, columns: ['Age'] })

    expect(body.total).toBe(2)
    expect(body.rows.map((row) => row.participantId)).toEqual(['P0001', 'P0003'])
  })

  /** The requested page is returned with the total of all pages; a page past the last one has no rows. */
  it('returns the requested page, and no rows past the last one', async () => {
    const second = await post({ view: {}, columns: ['Age'], page: { page: 2, pageSize: 2 } })
    const third = await post({ view: {}, columns: ['Age'], page: { page: 3, pageSize: 2 } })

    expect(second.body).toMatchObject({ total: 3, page: 2, pageSize: 2, rows: [{ participantId: 'P0003' }] })
    expect(third.body).toMatchObject({ total: 3, rows: [] })
  })

  /** A page without a page size gets the default size of 25. */
  it('uses a page size of 25 when only the page is given', async () => {
    const { body } = await post({ view: {}, columns: ['Age'], page: { page: 1 } })

    expect(body).toMatchObject({ page: 1, pageSize: 25, total: 3 })
  })

  /** The frontend's predefined participation formula is calculated per participant. */
  it('calculates the predefined participation formula', async () => {
    const view = { formulas: [{ name: 'Participation burden', expression: '[Core exam completed] + [Additional studies]' }] }

    expect(await queryColumn({ view }, 'Participation burden')).toEqual([['P0001', 2], ['P0002', 0], ['P0003', 0]])
  })

  /** A formula can use a simulation column of the same view. */
  it('lets a formula use a simulation', async () => {
    const view = {
      simulations: [{ name: 'Bone scan (mSv)', value: 5 }],
      formulas: [{ name: 'After scan', expression: '[Radiation burden (mSv)] + [Bone scan (mSv)]' }],
    }

    expect(await queryColumn({ view }, 'After scan')).toEqual([['P0001', 8.2], ['P0002', 5], ['P0003', 5]])
  })

  /** The spec's own example works: math.js functions like sqrt and ^ for powers. */
  it('calculates the spec example with sqrt and powers', async () => {
    const view = { formulas: [{ name: 'Combined', expression: `sqrt(([${TIME}] / 360)^2 + ([Radiation burden (mSv)] / 10)^2)` }] }

    const [[, value]] = await queryColumn({ view }, 'Combined')

    expect(value).toBeCloseTo(Math.sqrt((250 / 360) ** 2 + 0.32 ** 2), 10)
  })

  /** A formula gives null when a column it uses has no value. */
  it('gives a formula no value when a column it uses has none', async () => {
    const view = { formulas: [
      { name: 'Per core exam', expression: '[Age] / [Core exam completed]' },
      { name: 'Plus one', expression: '[Per core exam] + 1' },
    ] }

    expect(await queryColumn({ view }, 'Plus one')).toEqual([['P0001', 41], ['P0002', null], ['P0003', null]])
  })

  /** A band on a formula is assigned per year from the formula's value in that year. */
  it('assigns the band of a formula from each year', async () => {
    const view = {
      years: [2017, 2022],
      formulas: [{ name: 'Participation burden', expression: '[Core exam completed] + [Additional studies]' }],
      bands: [{ column: 'Participation burden', bands: [{ label: 'Low', upperBound: 2 }, { label: 'Medium', upperBound: 3 }, { label: 'High' }] }],
    }

    const { body } = await post({ view, columns: ['Participation burden band'] })

    expect(body.rows[0]?.values).toEqual({ 'Participation burden band 2017': 'Medium', 'Participation burden band 2022': 'Low' })
  })

  /** A formula that divides by zero gives null instead of an error. */
  it('gives a formula no value on division by zero', async () => {
    const view = { formulas: [{ name: 'Per core exam', expression: '[Age] / [Core exam completed]' }] }

    expect(await queryColumn({ view }, 'Per core exam')).toEqual([['P0001', 40], ['P0002', null], ['P0003', null]])
  })

  /** A request with the right shape but a view that makes no sense gives a 422 problem response. */
  it.each([
    ['an unknown column', { view: {}, columns: ['Nope'] }],
    ['an unknown sort column', { view: {}, columns: ['Age'], sort: { column: 'Nope', direction: 'asc' } }],
    ['a range filter on a categorical column', { view: { filters: [{ column: 'Sex', min: 1 }] }, columns: ['Age'] }],
    ['a value filter on a numeric column', { view: { filters: [{ column: 'Age', values: ['40'] }] }, columns: ['Age'] }],
    ['a minimum above the maximum', { view: { filters: [{ column: 'Age', min: 5, max: 1 }] }, columns: ['Age'] }],
    ['a formula with a syntax error', { view: { formulas: [{ name: 'F', expression: '[Age] +' }] }, columns: ['F'] }],
    ['a formula using a text column', { view: { formulas: [{ name: 'F', expression: '[Email] * 2' }] }, columns: ['F'] }],
    ['formulas using each other', { view: { formulas: [{ name: 'F', expression: '[G]' }, { name: 'G', expression: '[F]' }] }, columns: ['F'] }],
    ['a simulation named like a column', { view: { simulations: [{ name: 'AGE', value: 1 }] }, columns: ['Age'] }],
    ['a formula using an unknown column', { view: { formulas: [{ name: 'F', expression: '[Nope] + 1' }] }, columns: ['F'] }],
    ['a formula using itself', { view: { formulas: [{ name: 'F', expression: '[F] + 1' }] }, columns: ['F'] }],
    ['a formula named like a simulation', { view: { simulations: [{ name: 'X', value: 1 }], formulas: [{ name: 'x', expression: '1' }] }, columns: ['Age'] }],
    ['two formulas with the same name', { view: { formulas: [{ name: 'F', expression: '1' }, { name: 'F', expression: '2' }] }, columns: ['Age'] }],
    ['bands on a categorical column', { view: { bands: [{ column: 'Sex', bands: [{ label: 'All' }] }] }, columns: ['Age'] }],
    ['bands on an unknown column', { view: { bands: [{ column: 'Nope', bands: [{ label: 'All' }] }] }, columns: ['Age'] }],
    ['bands whose bounds go down', { view: { bands: [{ column: 'Age', bands: [{ label: 'A', upperBound: 50 }, { label: 'B', upperBound: 10 }, { label: 'C' }] }] }, columns: ['Age'] }],
    ['bands with the same bound', { view: { bands: [{ column: 'Age', bands: [{ label: 'A', upperBound: 50 }, { label: 'B', upperBound: 50 }, { label: 'C' }] }] }, columns: ['Age'] }],
    ['bands with the same label', { view: { bands: [{ column: 'Age', bands: [{ label: 'A', upperBound: 50 }, { label: 'A' }] }] }, columns: ['Age'] }],
    ['a last band with an upper bound', { view: { bands: [{ column: 'Age', bands: [{ label: 'A', upperBound: 50 }] }] }, columns: ['Age'] }],
    ['a band without an upper bound before the last', { view: { bands: [{ column: 'Age', bands: [{ label: 'A' }, { label: 'B' }] }] }, columns: ['Age'] }],
  ])('returns 422 for %s', async (_case, body) => {
    const { status, body: problem } = await post(body)

    expect(status).toBe(422)
    expect(problem).toMatchObject({ type: 'urn:problem:unprocessable-content' })
  })

  /** A request body that does not match the spec's schema gives a 400 problem response. */
  it.each([
    ['no columns', { view: {} }],
    ['no view', { columns: ['Age'] }],
    ['a page size above 100', { view: {}, columns: ['Age'], page: { page: 1, pageSize: 101 } }],
    ['an unknown sort direction', { view: {}, columns: ['Age'], sort: { column: 'Age', direction: 'up' } }],
    ['an empty column list', { view: {}, columns: [] }],
    ['an empty column name', { view: {}, columns: [''] }],
    ['page 0', { view: {}, columns: ['Age'], page: { page: 0 } }],
    ['a page size of 0', { view: {}, columns: ['Age'], page: { pageSize: 0 } }],
    ['an empty year list', { view: { years: [] }, columns: ['Age'] }],
    ['a year that is not a whole number', { view: { years: [2017.5] }, columns: ['Age'] }],
    ['a value filter without values', { view: { filters: [{ column: 'Sex', values: [] }] }, columns: ['Age'] }],
    ['a range filter without min and max', { view: { filters: [{ column: 'Age' }] }, columns: ['Age'] }],
    ['a band set without bands', { view: { bands: [{ column: 'Age', bands: [] }] }, columns: ['Age'] }],
    ['a band without a label', { view: { bands: [{ column: 'Age', bands: [{ label: '' }] }] }, columns: ['Age'] }],
    ['a simulation without a value', { view: { simulations: [{ name: 'S' }] }, columns: ['Age'] }],
  ])('returns 400 for %s', async (_case, body) => {
    const { status, body: problem } = await post(body)

    expect(status).toBe(400)
    expect(problem).toMatchObject({ type: 'urn:problem:invalid-data' })
  })

  /** A body that is not valid JSON gives 400, not a server error. */
  it('returns 400 for a body that is not valid JSON', async () => {
    const { status, body } = await postRaw('{"view": {')

    expect(status).toBe(400)
    expect(body).toMatchObject({ type: 'urn:problem:bad-request' })
  })
})

// ============================================================================
// getViewTables, the full table of each view, for the charts
// ============================================================================

/** The rows of a view table as [participant ID, value of each given column]. */
const cellsOf = (table: Awaited<ReturnType<typeof getViewTables>>[number] | undefined, names: string[]) =>
  table?.rows.map((row) => [row.participantId, ...names.map((name) => row.values[name])])

describe('getViewTables', () => {
  beforeEach(addTableParticipants)

  /** Every participant a view selects comes back, not one page, ascending by ID. */
  it('returns every participant of the view, not one page', async () => {
    for (let i = 4; i <= 30; i++) await addParticipant(`P${String(i).padStart(4, '0')}`)

    const [table] = await getViewTables([{}])

    expect(table?.rows).toHaveLength(30)
    expect(table?.rows[0]?.participantId).toBe('P0001')
  })

  /** One table per view, in the order of the views, each with its own filters and exclusions. */
  it('returns one table per view, in order', async () => {
    const [women, men] = await getViewTables([
      { filters: [{ column: 'Sex', values: ['Female'] }], excludedParticipantIds: ['P0003'] },
      { filters: [{ column: 'Sex', values: ['Male'] }] },
    ])

    expect([cellsOf(women, ['Sex']), cellsOf(men, ['Sex'])]).toEqual([[['P0001', 'Female']], [['P0002', 'Male']]])
  })

  /** Every column has a value in every row: base, burden over the selected years, formulas and bands per year. */
  it('fills in every column of the view', async () => {
    const view = { years: [2017, 2022], formulas: [{ name: 'Double time', expression: `[${TIME}] * 2` }], bands: TIME_BANDS }

    const [table] = await getViewTables([view])

    expect(table?.years).toEqual([2017, 2022])
    expect(cellsOf(table, ['Sex', TIME, 'Double time', `${TIME} band 2017`, `${TIME} band 2022`])).toEqual([
      ['P0001', 'Female', 250, 500, 'High', 'Low'],
      ['P0002', 'Male', 0, 0, 'Low', 'Low'],
      ['P0003', 'Female', 0, 0, 'Low', 'Low'],
    ])
  })

  /** Each column comes with its type, which tells the charts what they can count or bin. */
  it('lists every column with its type', async () => {
    const [table] = await getViewTables([{ formulas: [{ name: 'F', expression: '[Age]' }], bands: TIME_BANDS }])

    expect(table?.columns).toEqual(expect.arrayContaining([
      { name: 'Participant ID', type: 'text' }, { name: 'Sex', type: 'categorical', values: ['Female', 'Male'] },
      { name: 'Age', type: 'numeric' }, { name: 'F', type: 'numeric' },
      { name: `${TIME} band 2018`, type: 'categorical', values: ['Low', 'High'] },
    ]))
  })

  /** A categorical column lists every value of all participants, also ones no participant of the view has. */
  it('lists every possible value of a categorical column, also outside the view', async () => {
    const [womenOnly] = await getViewTables([{ filters: [{ column: 'Sex', values: ['Female'] }] }])

    expect(womenOnly?.columns.find((column) => column.name === 'Sex')?.values).toEqual(['Female', 'Male'])
  })

  /** A band column lists its labels in band order, for the combined and the per-year column. */
  it('lists the labels of a band column in band order', async () => {
    const [table] = await getViewTables([{ years: [2017], bands: TIME_BANDS }])
    const valuesOf = (name: string) => table?.columns.find((column) => column.name === name)?.values

    expect([valuesOf(`${TIME} band`), valuesOf(`${TIME} band 2017`)]).toEqual([['Low', 'High'], ['Low', 'High']])
  })

  /** Without selected years, the years are every year with data, ascending. */
  it('uses every year with data when the view selects none', async () => {
    const [table] = await getViewTables([{}])

    expect(table?.years).toEqual([2017, 2018, 2022])
  })

  /** An invalid view throws a ValidationError, which the routes answer with 422. */
  it('throws a ValidationError for an invalid view', async () => {
    await expect(getViewTables([{ formulas: [{ name: 'F', expression: '[Nope]' }] }])).rejects.toMatchObject({ name: 'ValidationError' })
  })
})

// ============================================================================
// Error handling, all endpoints
// ============================================================================

/** A database error with a PostgreSQL or Node error code, as pg throws it. */
const databaseError = (code: string) => Object.assign(new Error('database error'), { code })

const ALL_ENDPOINTS = [
  ['GET /participants/{participantId}', () => get('/P0001')],
  ['GET /participants/{participantId}/burden', () => get('/P0001/burden')],
  ['GET /participants/{participantId}/activities', () => get('/P0001/activities')],
  ['GET /participants/search', () => get('/search?query=P')],
  ['POST /participants/query', () => post({ view: {}, columns: ['Age'] })],
] as const

describe('error handling', () => {
  /** When the database cannot be reached, every endpoint answers 503 Data Unavailable, as the spec lists. */
  it.each(ALL_ENDPOINTS)('returns 503 when the database cannot be reached on %s', async (_endpoint, send) => {
    await addParticipant('P0001')
    vi.spyOn(pool, 'query').mockRejectedValue(databaseError('ECONNREFUSED'))

    const { status, body } = await send()

    expect(status).toBe(503)
    expect(body).toMatchObject({ type: 'urn:problem:data-unavailable' })
  })

  /** Lost connections and PostgreSQL connection errors also count as the data source being unavailable. */
  it.each([
    ['a connection exception (08006)', databaseError('08006')],
    ['an administrator shutdown (57P01)', databaseError('57P01')],
    ['too many connections (53300)', databaseError('53300')],
    ['a terminated connection', new Error('Connection terminated unexpectedly')],
  ])('returns 503 for %s', async (_case, error) => {
    vi.spyOn(pool, 'query').mockRejectedValue(error)

    const { status } = await get('/P0001')

    expect(status).toBe(503)
  })

  /** Any other database error is a bug: 500, without the error's details in the response. */
  it('returns 500 without details for other database errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(pool, 'query').mockRejectedValue(databaseError('42P01'))

    const { status, body } = await get('/P0001')

    expect(status).toBe(500)
    expect(body).toEqual({ type: 'urn:problem:internal-server-error', title: 'Internal Server Error', detail: 'An internal server error occurred.' })
  })

  /** Every error the spec lists is sent as application/problem+json with a type and a title. */
  it.each([
    ['400', () => get('/search')],
    ['404', () => get('/P9999')],
    ['422', () => post({ view: {}, columns: ['Nope'] })],
    ['503', () => { vi.spyOn(pool, 'query').mockRejectedValue(databaseError('ECONNREFUSED')); return get('/P0001') }],
  ])('sends a %s as a problem+json response', async (code, send) => {
    const { status, type, body } = await send()

    expect(status).toBe(Number(code))
    expect(type).toContain('application/problem+json')
    expect(body).toEqual(expect.objectContaining({ type: expect.stringMatching(/^urn:problem:[a-z][a-z0-9-]*$/), title: expect.any(String) }))
  })
})
