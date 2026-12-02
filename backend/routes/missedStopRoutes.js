import { Router } from 'express';
import {
  DATA_PROVENANCE,
  VERIFIED_INTERCHANGES,
  VERIFIED_LINES,
  VERIFIED_STATIONS,
} from '../data/verifiedPuneMetro.js';
import { SAMPLE_SCENARIOS } from '../data/sampleScenarios.js';
import { computeMissedStopRecovery } from '../services/routeRecoveryService.js';
import {
  SUPPORTED_LANGUAGES,
  generateRecoveryInstructions,
} from '../services/geminiService.js';

const router = Router();

/**
 * GET /api/missed-stop/stations
 * Returns verified Pune Metro lines, ordered stations, interchanges,
 * supported assistant languages, and separated sample scenarios.
 */
router.get('/stations', (_req, res) => {
  res.json({
    provenance: DATA_PROVENANCE,
    lines: Object.values(VERIFIED_LINES),
    stations: VERIFIED_STATIONS,
    interchanges: VERIFIED_INTERCHANGES,
    supportedLanguages: Object.values(SUPPORTED_LANGUAGES),
    sampleScenarios: SAMPLE_SCENARIOS,
  });
});

/**
 * POST /api/missed-stop/recover
 * Evaluates missed stop / interchange detection using the verified route graph
 * and includes friendly Gemini AI recovery instructions in the selected language.
 */
router.post('/recover', async (req, res, next) => {
  try {
    const {
      currentStationId,
      destinationStationId,
      travelDirection,
      currentLineId,
      language = 'en',
    } = req.body || {};

    if (!currentStationId || !destinationStationId) {
      return res.status(400).json({
        error: 'Both currentStationId and destinationStationId are required.',
      });
    }

    const recoveryPlan = computeMissedStopRecovery({
      currentStationId,
      destinationStationId,
      travelDirection,
      currentLineId,
    });

    const aiGuidance = await generateRecoveryInstructions(recoveryPlan, language);

    return res.json({
      provenance: DATA_PROVENANCE,
      ...recoveryPlan,
      aiGuidance,
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/missed-stop/explain
 * Dedicated endpoint for Gemini-powered journey recovery explanations
 * in English ('en'), Hindi ('hi'), or Marathi ('mr').
 */
router.post('/explain', async (req, res, next) => {
  try {
    const {
      currentStationId,
      destinationStationId,
      travelDirection,
      currentLineId,
      language = 'en',
    } = req.body || {};

    if (!currentStationId || !destinationStationId) {
      return res.status(400).json({
        error: 'Both currentStationId and destinationStationId are required.',
      });
    }

    const recoveryPlan = computeMissedStopRecovery({
      currentStationId,
      destinationStationId,
      travelDirection,
      currentLineId,
    });

    const aiGuidance = await generateRecoveryInstructions(recoveryPlan, language);

    return res.json({
      provenance: DATA_PROVENANCE,
      currentStation: recoveryPlan.currentStation,
      destinationStation: recoveryPlan.destinationStation,
      status: recoveryPlan.status,
      aiGuidance,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
