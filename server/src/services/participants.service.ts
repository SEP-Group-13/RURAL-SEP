import {
  GetParticipantsParticipantIdActivitiesResponse,
  GetParticipantsParticipantIdBurdenResponse,
  GetParticipantsParticipantIdResponse,
  GetParticipantsSearchResponse,
  PostParticipantsQueryResponse,
} from '@shared/api/generated/api.zod.js'
import type {
  GetParticipantsSearchQueryParamsOutput,
  PostParticipantsQueryBodyOutput,
} from '@shared/api/generated/api.zod.js'
import {
  dbGetParticipant,
  dbGetParticipantActivities,
  dbGetParticipantBurden,
  dbQueryParticipants,
  dbSearchParticipants,
} from '@/repositories/participants.repository.js'

export const queryParticipantsService = async (request: PostParticipantsQueryBodyOutput) => {
  const fetchedParticipantPage = await dbQueryParticipants(request)

  const participantPage = PostParticipantsQueryResponse.parse(fetchedParticipantPage)

  return { participantPage }
}

export const searchParticipantsService = async (
  params: GetParticipantsSearchQueryParamsOutput,
) => {
  const fetchedSearchResults = await dbSearchParticipants(params)

  const searchResults = GetParticipantsSearchResponse.parse(fetchedSearchResults)

  return { searchResults }
}

export const getParticipantService = async (participantId: string) => {
  const fetchedParticipant = await dbGetParticipant(participantId)

  const participant = GetParticipantsParticipantIdResponse.parse(fetchedParticipant)

  return { participant }
}

export const getParticipantBurdenService = async (participantId: string) => {
  const fetchedBurden = await dbGetParticipantBurden(participantId)

  const burden = GetParticipantsParticipantIdBurdenResponse.parse(fetchedBurden)

  return { burden }
}

export const getParticipantActivitiesService = async (participantId: string) => {
  const fetchedActivities = await dbGetParticipantActivities(participantId)

  const activityList = GetParticipantsParticipantIdActivitiesResponse.parse(fetchedActivities)

  return { activityList }
}
