import { client } from '@/utils/database.js'

/**
 * Whether a participant with this ID exists.
 * For endpoints whose own query returns an empty result for an unknown Id,
 * so the service can tell "no data" apart from "no participant" and return a 404.
 */
export const dbParticipantExists = async (participantId: string): Promise<boolean> => {
  const { rows } = await client.query(
    'SELECT 1 FROM participant WHERE participant_identifier = $1',
    [participantId],
  )
  return rows.length > 0
}
