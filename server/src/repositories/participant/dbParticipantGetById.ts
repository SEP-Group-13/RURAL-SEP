import { pool } from '@/utils/database.js'
import type { Participant } from '@shared/api/generated/schemas/participant.zod.js'

/**
 * GET /participants/{participantId}
 * Returns the participant in the specs Participant shape, or null when the ID doesnt exist.
 * Race and county come from the participant's first on-site survey.
 * The database holds no name or state, so those are always null!!!
 *
 * @param participantId Participant identifier, e.g. 'P0001'
 * @returns The participant, or null when the ID doesn't exist
 */
export const dbParticipantGetById = async (participantId: string): Promise<Participant | null> => {
  const { rows } = await pool.query<Participant>(
    `SELECT p.participant_identifier AS "participantId",
            p.age,
            p.gender_sex             AS "sex",
            CASE WHEN s.white THEN 'White'
                 WHEN NOT s.white THEN 'Other'
            END                      AS "race",
            s.county::text           AS "county",
            NULL::text               AS "state",
            p.final_study_status     AS "studyStatus",
            NULL::text               AS "name",
            (SELECT e.to_email_address
               FROM email_send e
              WHERE e.participant_identifier = p.participant_identifier
              ORDER BY e.message_id
              LIMIT 1)               AS "email",
            COALESCE(
              (SELECT m.phone_number
                 FROM sms_send m
                WHERE m.participant_identifier = p.participant_identifier
                ORDER BY m.timestamp
                LIMIT 1),
              s.phone)               AS "phone"
       FROM participant p
       LEFT JOIN LATERAL (
         SELECT t.white, t.county, t.phone
           FROM test_data_surveys t
          WHERE t.participant_identifier = p.participant_identifier
          ORDER BY t.start_tm
          LIMIT 1
       ) s ON true
      WHERE p.participant_identifier = $1`,
    [participantId],
  )
  return rows[0] ?? null
}
