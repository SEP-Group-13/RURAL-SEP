import { pool } from '@/utils/database.js'

/**
 * Whether a participant with this ID exists.
 * For endpoints whose own query returns an empty result for an unknown Id,
 * so the service can tell "no data" apart from "no participant" and return a 404.
 *
 * @param participantId Participant identifier, e.g. 'P0001'
 * @returns true if the participant table holds this ID, else false
 */
export const dbParticipantExists = async (participantId: string): Promise<boolean> => {
  const { rows } = await pool.query(
    'SELECT 1 FROM participant WHERE participant_identifier = $1',
    [participantId],
  )
  return rows.length > 0
}
