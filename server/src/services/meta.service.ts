import { dbMetaGetBurdenPresets, dbMetaGetColumns, dbMetaGetInfo } from '@/repositories/meta.repository.js'
import { GetMetaInfoResponse, GetMetaColumnsResponse, GetMetaBurdenPresetsResponse } from '@shared/api/generated/api.zod.js'

const cached = new Map<string, Promise<unknown>>()

const getCached = <T>(key: string, load: () => Promise<T>): Promise<T> => {
  const existing = cached.get(key)
  if (existing) return existing as Promise<T>

  const pending = load().catch((err) => {
    cached.delete(key)
    throw err
  })
  cached.set(key, pending)
  return pending
}

export const infoService = async () => {
  const fetchedInfo = await getCached('meta-info', dbMetaGetInfo)

  const safeInfo = GetMetaInfoResponse.parse(fetchedInfo)

  return { info: safeInfo }
}

export const columnsService = async () => {
  const fetchedColumns = await getCached('meta-columns', dbMetaGetColumns)

  const safeColumns = GetMetaColumnsResponse.parse(fetchedColumns)

  return { columns: safeColumns }
}

export const burdenPresetsService = async () => {
  const fetchedBurdenPresets = await getCached('meta-burden-presets', dbMetaGetBurdenPresets)

  const safeBurdenPresets = GetMetaBurdenPresetsResponse.parse(fetchedBurdenPresets)

  return { burdenPresets: safeBurdenPresets }
}