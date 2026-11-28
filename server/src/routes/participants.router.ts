import express from 'express'
import {
  getParticipantActivitiesController,
  getParticipantBurdenController,
  getParticipantController,
  searchParticipantsController,
  queryParticipantsController,
} from '@/controllers/participants.controller.js'

const router = express.Router()

router.post('/query', queryParticipantsController)
router.get('/search', searchParticipantsController)
router.get('/:participantId/burden', getParticipantBurdenController)
router.get('/:participantId/activities', getParticipantActivitiesController)
router.get('/:participantId', getParticipantController)

export default router
