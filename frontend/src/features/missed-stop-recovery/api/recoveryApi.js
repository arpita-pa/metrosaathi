const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

/**
 * Fetches verified Pune Metro lines, ordered stations, supported languages,
 * and sample scenarios from the backend.
 */
export async function fetchMetroStations() {
  const response = await fetch(`${API_BASE_URL}/api/missed-stop/stations`);
  if (!response.ok) {
    throw new Error('Failed to load Pune Metro stations from server.');
  }
  return response.json();
}

/**
 * Requests Missed Stop Detection + Route Graph Recovery + Gemini AI instructions.
 */
export async function requestJourneyRecovery({
  currentStationId,
  destinationStationId,
  travelDirection,
  currentLineId,
  language = 'en',
}) {
  const response = await fetch(`${API_BASE_URL}/api/missed-stop/recover`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      currentStationId,
      destinationStationId,
      travelDirection,
      currentLineId,
      language,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || 'Unable to compute recovery journey.');
  }

  return payload;
}

/**
 * Requests a Gemini AI journey recovery explanation in the chosen language
 * ('en', 'hi', or 'mr') from the dedicated /explain endpoint.
 */
export async function requestRecoveryExplanation({
  currentStationId,
  destinationStationId,
  travelDirection,
  currentLineId,
  language = 'en',
}) {
  const response = await fetch(`${API_BASE_URL}/api/missed-stop/explain`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      currentStationId,
      destinationStationId,
      travelDirection,
      currentLineId,
      language,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || 'Unable to generate recovery explanation.');
  }

  return payload;
}
