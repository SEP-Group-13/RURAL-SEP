import { pool } from '@/utils/database.js'
import type { BurdenSummary } from '@shared/api/generated/schemas/burdenSummary.zod.js'
import type { Participant } from '@shared/api/generated/schemas/participant.zod.js'

/** A participant's burden totals in one calendar year. */
export type YearTotals = { year: number } & Pick<
  BurdenSummary,
  'timeMinutes' | 'radiationMsv' | 'emailsSent' | 'smsSent' | 'coreExamCompleted' | 'additionalStudies'
>

/** A participant's details with their totals per year: the input for the service, not an API response. */
export type ParticipantTableRow = Participant & { perYear: YearTotals[] }

/**
 * POST /participants/query
 * Every participant (by ID) with their details and burden totals per calendar year.
 * The service applies the view (years, filters, bands, ...), sorting and paging.
 *
 * Details follow dbParticipantGetById, counting rules follow dbParticipantGetBurden:
 * change them together.
 *
 * @returns All participants, ascending by ID. `perYear` is ascending by year, holds only the years
 *          with data, and is empty for a participant without any
 */
export const dbParticipantGetTableRows = async (): Promise<ParticipantTableRow[]> => {
  // The query is built from several named steps that run in order.
  // activities: every completed in-person procedure and every on-site survey, with its year,
  // its duration, its radiation (only for DEXA scans) and its study name (only for additional studies).
  // core_exams: the year each participant finished the core exam (Body Measures and Blood Pressure),
  // only for participants who completed both. Surveys do not count for the core exam.
  // counts: the activities added up per participant and year, plus the finished core exams, the
  // delivered emails and the sent text messages per participant and year. Each source gives its own rows here.
  // year_totals: the rows of counts merged into one set of totals per participant and year.
  // per_year: the totals of each participant collected into one list, ordered by year.
  // first_survey, first_email and first_sms: the contact details and race of each participant,
  // taken from their earliest survey, email and text message.
  // The final select joins all of this onto the participant table, so participants without any
  // activity are still returned, with an empty list of totals.
  const { rows } = await pool.query<ParticipantTableRow>(
    `WITH activities AS (
       -- Completed in-person procedures
       SELECT ev.participant_identifier AS pid,
              EXTRACT(YEAR FROM ev.start_datetime)::int AS year,
              ev.duration_minutes AS minutes,
              CASE WHEN ev.procedure_name = 'DEXA Scan'
                   THEN COALESCE(dx.radiation_msv, 0) ELSE 0
              END AS radiation,
              CASE WHEN ev.procedure_name IN ('DEXA Scan', 'Liver Ultrasound')
                   THEN ev.procedure_name
              END AS additional_study
         FROM inperson_burden_events ev
         LEFT JOIN dxx_j dx ON dx.participant_identifier = ev.participant_identifier
        WHERE ev.completion_status = 'Completed'

       UNION ALL

       -- On-site surveys (always completed; count for time, not for the core exam)
       SELECT sv.participant_identifier,
              EXTRACT(YEAR FROM sv.start_tm)::int,
              ROUND(sv.elapsed_tm / 60.0, 1),
              0,
              NULL
         FROM test_data_surveys sv
     ),
     -- One row per participant who completed both core procedures, in the year of the later one
     core_exams AS (
       SELECT participant_identifier AS pid,
              EXTRACT(YEAR FROM MAX(start_datetime))::int AS year
         FROM inperson_burden_events
        WHERE procedure_name IN ('Body Measures', 'Blood Pressure')
        GROUP BY participant_identifier
       HAVING COUNT(*) FILTER (WHERE completion_status = 'Completed') = 2
     ),
     -- One row per participant, year and source; summed in year_totals
     counts AS (
       SELECT pid, year,
              SUM(minutes)   AS minutes,
              SUM(radiation) AS radiation,
              0 AS emails,
              0 AS sms,
              0 AS core_exam,
              COUNT(DISTINCT additional_study)       AS additional_studies
         FROM activities
        GROUP BY pid, year

       UNION ALL

       SELECT pid, year, 0, 0, 0, 0, 1, 0
         FROM core_exams

       UNION ALL

       SELECT e.participant_identifier,
              EXTRACT(YEAR FROM d.delivery_timestamp AT TIME ZONE 'UTC')::int,
              0, 0, COUNT(*), 0, 0, 0
         FROM email_send e
         JOIN email_delivery d ON d.message_id = e.message_id
        WHERE d.delivery_timestamp IS NOT NULL
        GROUP BY 1, 2

       UNION ALL

       SELECT m.participant_identifier,
              EXTRACT(YEAR FROM m.timestamp AT TIME ZONE 'UTC')::int,
              0, 0, 0, COUNT(*), 0, 0
         FROM sms_send m
        GROUP BY 1, 2
     ),
     year_totals AS (
       SELECT pid, year,
              json_build_object(
                'year',              year,
                'timeMinutes',       ROUND(SUM(minutes), 1),
                'radiationMsv',      ROUND(SUM(radiation), 2),
                'emailsSent',        SUM(emails),
                'smsSent',           SUM(sms),
                'coreExamCompleted', SUM(core_exam),
                'additionalStudies', SUM(additional_studies)
              ) AS totals
         FROM counts
        GROUP BY pid, year
     ),
     per_year AS (
       SELECT pid, json_agg(totals ORDER BY year) AS years
         FROM year_totals
        GROUP BY pid
     ),
     first_survey AS (
       SELECT DISTINCT ON (participant_identifier)
              participant_identifier AS pid, white, county, phone
         FROM test_data_surveys
        ORDER BY participant_identifier, start_tm
     ),
     first_email AS (
       SELECT DISTINCT ON (participant_identifier)
              participant_identifier AS pid, to_email_address
         FROM email_send
        ORDER BY participant_identifier, message_id
     ),
     first_sms AS (
       SELECT DISTINCT ON (participant_identifier)
              participant_identifier AS pid, phone_number
         FROM sms_send
        ORDER BY participant_identifier, timestamp
     )
     SELECT p.participant_identifier        AS "participantId",
            p.age,
            p.gender_sex                    AS "sex",
            CASE WHEN s.white THEN 'White'
                 WHEN NOT s.white THEN 'Other'
            END                             AS "race",
            s.county::text                  AS "county",
            NULL::text                      AS "state",
            p.final_study_status            AS "studyStatus",
            NULL::text                      AS "name",
            e.to_email_address              AS "email",
            COALESCE(m.phone_number, s.phone) AS "phone",
            COALESCE(y.years, '[]'::json)   AS "perYear"
       FROM participant p
       LEFT JOIN first_survey s ON s.pid = p.participant_identifier
       LEFT JOIN first_email e  ON e.pid = p.participant_identifier
       LEFT JOIN first_sms m    ON m.pid = p.participant_identifier
       LEFT JOIN per_year y     ON y.pid = p.participant_identifier
      ORDER BY p.participant_identifier`,
  )
  return rows
}
