import { pool } from '@/utils/database.js'
import type { Activity } from '@shared/api/generated/schemas/activity.zod.js'
import type { ActivityList } from '@shared/api/generated/schemas/activityList.zod.js'

/**
 * GET /participants/{participantId}/activities
 * In-person procedures and on-site surveys, ascending by date, in the spec's Activity shape.
 * Returns an empty list for an unknown participant
 *
 * - Body Measures, Blood Pressure and surveys are core; DEXA Scan and Liver Ultrasound are
 *   auxiliary, belonging to the 'Bone density study' and 'Liver study'
 * - Only a completed DEXA scan has radiation; other completed activities have 0
 * - Timestamps are stored in UTC
 * - Remote surveys (survey_results) are not included
 *
 * @param participantId Participant identifier, e.g. 'P0001'
 * @returns The activities, completed or not, ascending by date and then by exam element
 */
export const dbParticipantGetActivities = async (participantId: string): Promise<ActivityList> => {
  const { rows } = await pool.query<Activity>(
    `SELECT to_char(a.start_time, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS "date",
            a.exam_element          AS "examElement",
            a.exam_type             AS "examType",
            a.additional_study      AS "additionalStudy",
            a.type,
            a.location,
            a.duration_minutes      AS "durationMinutes",
            a.radiation_msv         AS "radiationMsv",
            a.status
       FROM (
         -- In-person procedures
         SELECT ev.start_datetime AS start_time,
                ev.procedure_name AS exam_element,
                CASE WHEN ev.procedure_name IN ('DEXA Scan', 'Liver Ultrasound')
                     THEN 'auxiliary' ELSE 'core'
                END AS exam_type,
                CASE ev.procedure_name
                     WHEN 'DEXA Scan'        THEN 'Bone density study'
                     WHEN 'Liver Ultrasound' THEN 'Liver study'
                END AS additional_study,
                'procedure' AS type,
                ev.location_type AS location,
                ev.duration_minutes::float8 AS duration_minutes,
                CASE WHEN ev.completion_status <> 'Completed' THEN NULL
                     WHEN ev.procedure_name = 'DEXA Scan'     THEN COALESCE(dx.radiation_msv, 0)::float8
                     ELSE 0
                END AS radiation_msv,
                CASE WHEN ev.completion_status = 'Completed'
                     THEN 'completed' ELSE 'notCompleted'
                END AS status
           FROM inperson_burden_events ev
           LEFT JOIN dxx_j dx ON dx.participant_identifier = ev.participant_identifier
          WHERE ev.participant_identifier = $1

         UNION ALL

         -- On-site surveys (always completed)
         SELECT sv.start_tm,
                sv.survey,
                'core',
                NULL,
                'survey',
                'On-site',
                ROUND(sv.elapsed_tm / 60.0, 1)::float8,
                0,
                'completed'
           FROM test_data_surveys sv
          WHERE sv.participant_identifier = $1
       ) a
      ORDER BY a.start_time, a.exam_element`,
    [participantId],
  )
  return { activities: rows }
}
