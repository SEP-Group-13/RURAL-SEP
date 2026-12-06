import { pool } from '@/utils/database.js'
import type { BurdenSummary } from '@shared/api/generated/schemas/burdenSummary.zod.js'
import type { ParticipantBurden } from '@shared/api/generated/schemas/participantBurden.zod.js'

/** One row of the per-year query below: a BurdenSummary without its two derived fields, plus the year. */
type BurdenYearRow = Omit<BurdenSummary, 'contactFrequency' | 'participation'> & { year: number }

/**
 * GET /participants/{participantId}/burden
 * Burden per calendar year (ascending) and over all years, in the spec's ParticipantBurden shape.
 * Returns empty results for an unknown participant: use dbParticipantExists for the 404.
 *
 * Counting rules (same as the client mock in client/app/mocks/data/mockServer.ts):
 * - Time and radiation count completed activities only: in-person procedures and on-site surveys
 * - Radiation comes from completed DEXA scans only
 * - coreExamCompleted is 1 for a year with any completed core exam (Body Measures, Blood Pressure
 *   or a survey), else 0
 * - additionalStudies counts the different additional studies (DEXA Scan, Liver Ultrasound) completed
 * - Emails count in the year they were delivered (email_send has no date), SMS in the year sent
 * - Years are UTC calendar years
 *
 * @param participantId Participant identifier, e.g. 'P0001'
 * @returns `perYear` with only the years that have data, and `cumulative` over all those years.
 *          For an unknown participant `perYear` is empty and all totals are 0
 */
export const dbParticipantGetBurden = async (participantId: string): Promise<ParticipantBurden> => {
  const { rows } = await pool.query<BurdenYearRow>(
    `WITH activities AS (
       -- Completed in-person procedures
       SELECT EXTRACT(YEAR FROM ev.start_datetime)::int AS year,
              ev.procedure_name AS exam_element,
              ev.procedure_name IN ('DEXA Scan', 'Liver Ultrasound') AS is_additional,
              ev.duration_minutes AS minutes,
              CASE WHEN ev.procedure_name = 'DEXA Scan'
                   THEN COALESCE(dx.radiation_msv, 0) ELSE 0
              END AS radiation
         FROM inperson_burden_events ev
         LEFT JOIN dxx_j dx ON dx.participant_identifier = ev.participant_identifier
        WHERE ev.participant_identifier = $1
          AND ev.completion_status = 'Completed'

       UNION ALL

       -- On-site surveys (always completed, always core)
       SELECT EXTRACT(YEAR FROM sv.start_tm)::int,
              COALESCE(sv.survey, 'Survey'),
              false,
              ROUND(sv.elapsed_tm / 60.0, 1),
              0
         FROM test_data_surveys sv
        WHERE sv.participant_identifier = $1
     ),
     activity_totals AS (
       SELECT year,
              ROUND(SUM(minutes), 1)::float8   AS time_minutes,
              ROUND(SUM(radiation), 2)::float8 AS radiation_msv,
              BOOL_OR(NOT is_additional)::int  AS core_exam_completed,
              (COUNT(DISTINCT exam_element) FILTER (WHERE is_additional))::int AS additional_studies
         FROM activities
        GROUP BY year
     ),
     time_by_element AS (
       SELECT year,
              json_agg(json_build_object('examElement', exam_element, 'timeMinutes', minutes)
                       ORDER BY exam_element) AS elements
         FROM (SELECT year, exam_element, ROUND(SUM(minutes), 1)::float8 AS minutes
                 FROM activities
                GROUP BY year, exam_element) per_element
        GROUP BY year
     ),
     emails AS (
       SELECT EXTRACT(YEAR FROM d.delivery_timestamp AT TIME ZONE 'UTC')::int AS year,
              COUNT(*)::int AS sent
         FROM email_send e
         JOIN email_delivery d ON d.message_id = e.message_id
        WHERE e.participant_identifier = $1
          AND d.delivery_timestamp IS NOT NULL
        GROUP BY 1
     ),
     sms AS (
       SELECT EXTRACT(YEAR FROM m.timestamp AT TIME ZONE 'UTC')::int AS year,
              COUNT(*)::int AS sent
         FROM sms_send m
        WHERE m.participant_identifier = $1
        GROUP BY 1
     ),
     years AS (
       SELECT year FROM activities
       UNION SELECT year FROM emails
       UNION SELECT year FROM sms
     )
     SELECT y.year,
            COALESCE(a.time_minutes, 0)        AS "timeMinutes",
            COALESCE(t.elements, '[]'::json)   AS "timeByExamElement",
            COALESCE(a.radiation_msv, 0)       AS "radiationMsv",
            COALESCE(e.sent, 0)                AS "emailsSent",
            COALESCE(s.sent, 0)                AS "smsSent",
            COALESCE(a.core_exam_completed, 0) AS "coreExamCompleted",
            COALESCE(a.additional_studies, 0)  AS "additionalStudies"
       FROM years y
       LEFT JOIN activity_totals a ON a.year = y.year
       LEFT JOIN time_by_element t ON t.year = y.year
       LEFT JOIN emails e          ON e.year = y.year
       LEFT JOIN sms s             ON s.year = y.year
      ORDER BY y.year`,
    [participantId],
  )

  const perYear = rows.map(({ year, ...totals }) => ({ year, burden: toSummary(totals) }))
  return { cumulative: sumYears(rows), perYear }
}

/**
 * Adds the two derived fields the spec defines: contactFrequency and participation.
 *
 * @param totals Burden totals of one year, or of several years combined
 * @returns A new, complete BurdenSummary; `totals` is not changed
 */
const toSummary = (totals: Omit<BurdenYearRow, 'year'>): BurdenSummary => ({
  ...totals,
  contactFrequency: totals.emailsSent + totals.smsSent,
  participation: totals.coreExamCompleted + totals.additionalStudies,
})

/**
 * Totals over all years. Summing additionalStudies is safe: each study happens at most once
 * per participant (UNIQUE (participant_identifier, procedure_name) in inperson_burden_events)
 *
 * @pre All rows belong to the same participant, with at most one row per year
 * @param rows The participant's totals per year
 * @returns The combined BurdenSummary, with timeByExamElement sorted by exam element.
 *          All totals are 0 when `rows` is empty
 */
const sumYears = (rows: BurdenYearRow[]): BurdenSummary => {
  /** Rounds `value` to `digits` decimals, which removes floating point noise from summing. */
  const round = (value: number, digits: number) => Number(value.toFixed(digits))
  const minutesByElement = new Map<string, number>()
  for (const row of rows) {
    for (const { examElement, timeMinutes } of row.timeByExamElement) {
      minutesByElement.set(examElement, (minutesByElement.get(examElement) ?? 0) + timeMinutes)
    }
  }
  /** Adds up one numeric field over all rows; 0 when there are none. */
  const sum = (field: 'timeMinutes' | 'radiationMsv' | 'emailsSent' | 'smsSent' | 'coreExamCompleted' | 'additionalStudies') =>
    rows.reduce((total, row) => total + row[field], 0)

  return toSummary({
    timeMinutes: round(sum('timeMinutes'), 1),
    timeByExamElement: [...minutesByElement]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([examElement, minutes]) => ({ examElement, timeMinutes: round(minutes, 1) })),
    radiationMsv: round(sum('radiationMsv'), 2),
    emailsSent: sum('emailsSent'),
    smsSent: sum('smsSent'),
    coreExamCompleted: sum('coreExamCompleted'),
    additionalStudies: sum('additionalStudies'),
  })
}
