import type {
  GetParticipantsSearchQueryParamsOutput,
  PostParticipantsQueryBodyOutput,
} from '@shared/api/generated/api.zod.js'

const repositoryPending = (): never => {
  throw new Error('Participant repository implementation is pending.')
}

export const dbQueryParticipants = async (
  _request: PostParticipantsQueryBodyOutput,
): Promise<unknown> => repositoryPending()

export const dbSearchParticipants = async (
  _params: GetParticipantsSearchQueryParamsOutput,
): Promise<unknown> => repositoryPending()

export const dbGetParticipant = async (
  _participantId: string,
): Promise<unknown> => repositoryPending()

export const dbGetParticipantBurden = async (
  _participantId: string,
): Promise<unknown> => repositoryPending()

export const dbGetParticipantActivities = async (
  _participantId: string,
): Promise<unknown> => repositoryPending()
