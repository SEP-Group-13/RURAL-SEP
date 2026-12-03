import { client } from '@/utils/database.js'
import type { ParticipantSearchResult } from '@shared/api/generated/schemas/participantSearchResult.zod.js'

type ParticipantSearchMatch = ParticipantSearchResult['participants'][number]

/**
 * GET /participants/search
 * Case-insensitive match on the start of the participant ID, email address or phone number.
 * Returns at most `limit` participants (by ID), and the total number of matches.
 * The database holds no names, so names never match and are always null.
 */
export const dbParticipantSearch = async (query: string, limit: number): Promise<ParticipantSearchResult> => {
  // Escape LIKE wildcards so a search for "%" or "_" matches those characters literally
  const pattern = query.replace(/[\\%_]/g, '\\$&') + '%'

  const { rows } = await client.query<ParticipantSearchMatch & { total: number }>(
    `WITH matches AS (
       SELECT participant_identifier FROM participant
        WHERE participant_identifier ILIKE $1
       UNION
       SELECT participant_identifier FROM email_send
        WHERE to_email_address ILIKE $1
       UNION
       SELECT participant_identifier FROM sms_send
        WHERE phone_number ILIKE $1
       UNION
       SELECT participant_identifier FROM test_data_surveys
        WHERE phone ILIKE $1
     )
     SELECT participant_identifier AS "participantId",
            NULL::text             AS "name",
            COUNT(*) OVER ()::int  AS "total"
       FROM matches
      ORDER BY participant_identifier
      LIMIT $2`,
    [pattern, limit],
  )

  return {
    total: rows[0]?.total ?? 0,
    participants: rows.map(({ participantId, name }) => ({ participantId, name })),
  }
}
