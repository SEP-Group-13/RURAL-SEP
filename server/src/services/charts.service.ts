import {
  PostChartsCountsResponse,
  PostChartsHistogramResponse,
} from '@shared/api/generated/api.zod.js'
import type {
  PostChartsCountsBodyOutput,
  PostChartsHistogramBodyOutput,
} from '@shared/api/generated/api.zod.js'
import {
  dbCountChart,
  dbHistogram,
} from '@/repositories/charts.repository.js'

export const countChartService = async (request: PostChartsCountsBodyOutput) => {
  const fetchedCounts = await dbCountChart(request)

  const counts = PostChartsCountsResponse.parse(fetchedCounts)

  return { counts }
}

export const histogramService = async (request: PostChartsHistogramBodyOutput) => {
  const fetchedHistogram = await dbHistogram(request)

  const histogram = PostChartsHistogramResponse.parse(fetchedHistogram)

  return { histogram }
}
