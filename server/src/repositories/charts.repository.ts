import type {
  PostChartsCountsBodyOutput,
  PostChartsHistogramBodyOutput,
} from '@shared/api/generated/api.zod.js'

const repositoryPending = (): never => {
  throw new Error('Chart repository implementation is pending.')
}

export const dbCountChart = async (
  _request: PostChartsCountsBodyOutput,
): Promise<unknown> => repositoryPending()

export const dbHistogram = async (
  _request: PostChartsHistogramBodyOutput,
): Promise<unknown> => repositoryPending()
