/**
 * SAMPLE / DEMO SCENARIOS (Separated from Verified Pune Metro Data)
 *
 * These sample commuter scenarios are only for quick UI testing and demonstration.
 * They reference valid station IDs from verifiedPuneMetro.js.
 */

export const SAMPLE_SCENARIOS = [
  {
    id: 'sample-missed-purple',
    label: 'Missed Shivaji Nagar (at Mandai)',
    destinationStationId: 'shivaji-nagar',
    currentStationId: 'mandai',
    currentLineId: 'purple',
    travelDirection: 'forward',
  },
  {
    id: 'sample-missed-interchange',
    label: 'Missed Civil Court Interchange (at Pune Railway Station)',
    destinationStationId: 'mandai',
    currentStationId: 'pune-railway-station',
    currentLineId: 'aqua',
    travelDirection: 'forward',
  },
  {
    id: 'sample-approaching-purple',
    label: 'Approaching Swargate (at Khadki)',
    destinationStationId: 'swargate',
    currentStationId: 'khadki',
    currentLineId: 'purple',
    travelDirection: 'forward',
  },
  {
    id: 'sample-crossline-approaching',
    label: 'Transfer Needed: Deccan Gymkhana → Mandai',
    destinationStationId: 'mandai',
    currentStationId: 'deccan-gymkhana',
    currentLineId: 'aqua',
    travelDirection: 'forward',
  },
];
