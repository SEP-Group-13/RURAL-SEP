import type { Request, Response } from 'express'
import {
  GetParticipantsParticipantIdActivitiesParams,
  GetParticipantsParticipantIdBurdenParams,
  GetParticipantsParticipantIdParams,
  GetParticipantsSearchQueryParams,
  PostParticipantsQueryBody,
} from '@shared/api/generated/api.zod.js'
import { asyncHandler } from '@/utils/asyncHandler.js'
import { ok } from '@/utils/httpResponses.js'
import {
  getParticipantActivitiesService,
  getParticipantBurdenService,
  getParticipantService,
  queryParticipantsService,
  searchParticipantsService,
} from '@/services/participants.service.js'

export const queryParticipantsController = asyncHandler(async (req: Request, res: Response) => {
  const request = PostParticipantsQueryBody.parse(req.body)
  const { participantPage } = await queryParticipantsService(request)
  return ok(res, participantPage)
})

export const searchParticipantsController = asyncHandler(async (req: Request, res: Response) => {
  const params = GetParticipantsSearchQueryParams.parse(req.query)
  const { searchResults } = await searchParticipantsService(params)
  return ok(res, searchResults)
})

export const getParticipantController = asyncHandler(async (req: Request, res: Response) => {
  const { participantId } = GetParticipantsParticipantIdParams.parse(req.params)
  const { participant } = await getParticipantService(participantId)
  return ok(res, participant)
})

export const getParticipantBurdenController = asyncHandler(async (req: Request, res: Response) => {
  const { participantId } = GetParticipantsParticipantIdBurdenParams.parse(req.params)
  const { burden } = await getParticipantBurdenService(participantId)
  return ok(res, burden)
})

export const getParticipantActivitiesController = asyncHandler(async (req: Request, res: Response) => {
  const { participantId } = GetParticipantsParticipantIdActivitiesParams.parse(req.params)
  const { activityList } = await getParticipantActivitiesService(participantId)
  return ok(res, activityList)
})
