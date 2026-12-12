import type { Request, Response } from 'express'
import {
  PostChartsCountsBody,
  PostChartsHistogramBody,
} from '@shared/api/generated/api.zod.js'
import { asyncHandler } from '@/utils/asyncHandler.js'
import { ok } from '@/utils/httpResponses.js'
import { countChartService, histogramService } from '@/services/charts.service.js'

export const countChartController = asyncHandler(async (req: Request, res: Response) => {
  const request = PostChartsCountsBody.parse(req.body)
  const { counts } = await countChartService(request)
  return ok(res, counts)
})

export const histogramController = asyncHandler(async (req: Request, res: Response) => {
  const request = PostChartsHistogramBody.parse(req.body)
  const { histogram } = await histogramService(request)
  return ok(res, histogram)
})
