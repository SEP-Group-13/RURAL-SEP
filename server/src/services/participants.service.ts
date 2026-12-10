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
  dbParticipantExists,
  dbParticipantGetActivities,
  dbParticipantGetBurden,
  dbParticipantGetById,
  dbParticipantSearch,
} from '@/repositories/participant/participant.repository.js'
// TODO: replace with dbParticipantGetTableRows once the view (filters, sorting, paging) is applied here
import { dbQueryParticipants } from '@/repositories/participants.repository.js'

import { NotFoundError } from '@/types/error.types.js'

/**
 * POST /participants/query
 * One page of the participant data table for a view (years, filters, bands, sorting, paging).
 * Repository: dbParticipantGetTableRows, which returns all participants; the view is applied here.
 */
export const queryParticipantsService = async (request: PostParticipantsQueryBodyOutput) => {
  const fetchedParticipantPage = await dbQueryParticipants(request)

  const participantPage = PostParticipantsQueryResponse.parse(fetchedParticipantPage)

  return { participantPage }
}

/**
 * GET /participants/search?query=...&limit=...
 * Participants whose ID, email address or phone number starts with the query.
 * Repository: dbParticipantSearch(query, limit)
 */
export const searchParticipantsService = async (
  params: GetParticipantsSearchQueryParamsOutput,
) => {
  const fetchedSearchResults = await dbParticipantSearch(params.query, params.limit)

  const searchResults = GetParticipantsSearchResponse.parse(fetchedSearchResults)

  return { searchResults }
}

/**
 * GET /participants/{participantId}
 * The details of one participant; 404 when the ID doesn't exist.
 * Repository: dbParticipantGetById, which returns null for an unknown ID
 * @param participantId Participant identifier, e.g. 'P0001'
 */
export const getParticipantService = async (participantId: string) => {
  const fetchedParticipant = await dbParticipantGetById(participantId)
  if (fetchedParticipant === null) throw new NotFoundError(`No participant with ID ${participantId}`)

  const participant = GetParticipantsParticipantIdResponse.parse(fetchedParticipant)

  return { participant }
}

/**
 * GET /participants/{participantId}/burden
 * The burden of one participant per year and over all years; 404 when the ID doesn't exist.
 * Repository: dbParticipantExists for the 404, then dbParticipantGetBurden
 */
export const getParticipantBurdenService = async (participantId: string) => {
  if (!(await dbParticipantExists(participantId))) throw new NotFoundError(`No participant with ID ${participantId}`)
  const fetchedBurden = await dbParticipantGetBurden(participantId)

  const burden = GetParticipantsParticipantIdBurdenResponse.parse(fetchedBurden)

  return { burden }
}

/**
 * GET /participants/{participantId}/activities
 * All activities of one participant, ascending by date; 404 when the ID doesn't exist.
 * Repository: dbParticipantExists for the 404, then dbParticipantGetActivities
 */
export const getParticipantActivitiesService = async (participantId: string) => {
  if (!(await dbParticipantExists(participantId))) throw new NotFoundError(`No participant with ID ${participantId}`)
  const fetchedActivities = await dbParticipantGetActivities(participantId)

  const activityList = GetParticipantsParticipantIdActivitiesResponse.parse(fetchedActivities)

  return { activityList }
}
