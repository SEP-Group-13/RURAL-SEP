import express from 'express'
import {
  countChartController,
  histogramController,
} from '@/controllers/charts.controller.js'

const router = express.Router()

router.post('/counts', countChartController)
router.post('/histogram', histogramController)

export default router
