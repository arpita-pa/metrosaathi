/**
 * Geographic distance, multi-reading GPS station detection, and direction inference
 * for MetroSaathi Missed Stop Recovery.
 */

const EARTH_RADIUS_METERS = 6371000;
export const MAX_CORRIDOR_DISTANCE_METERS = 3000;
export const POOR_ACCURACY_METERS = 800;
export const HIGH_CONFIDENCE_ACCURACY_METERS = 250;

function toRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

/**
 * Calculates great-circle distance in meters between two { lat, lng } points.
 */
export function haversineDistanceMeters(pointA, pointB) {
  const lat1 = toRadians(pointA.lat);
  const lat2 = toRadians(pointB.lat);
  const dLat = toRadians(pointB.lat - pointA.lat);
  const dLng = toRadians(pointB.lng - pointA.lng);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);

  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function formatDistance(meters) {
  if (meters < 1000) {
    return `${meters} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * Finds the nearest verified Pune Metro stations to `{ lat, lng }`.
 */
export function findNearestStations(coords, stations, limit = 3) {
  if (!coords || typeof coords.lat !== 'number' || typeof coords.lng !== 'number') {
    return [];
  }

  return stations
    .filter((station) => station.coordinates)
    .map((station) => {
      const distanceMeters = haversineDistanceMeters(coords, station.coordinates);
      return {
        station,
        distanceMeters,
        distanceLabel: formatDistance(distanceMeters),
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

/**
 * Infers metro travel direction ('forward' | 'backward' | 'stationary' | 'inconclusive')
 * from chronological GPS readings mapped to nearest stations.
 */
export function inferDirectionFromReadings(mappedReadings, preferredLineId = null) {
  if (mappedReadings.length < 2) {
    return { direction: 'inconclusive', lineId: null, stationDelta: 0 };
  }

  const first = mappedReadings[0].nearest.station;
  const last = mappedReadings[mappedReadings.length - 1].nearest.station;

  if (first.id === last.id) {
    return {
      direction: 'stationary',
      lineId: preferredLineId && first.lineIds.includes(preferredLineId) ? preferredLineId : first.primaryLine,
      stationDelta: 0,
    };
  }

  const sharedLineId =
    preferredLineId && first.lineIds.includes(preferredLineId) && last.lineIds.includes(preferredLineId)
      ? preferredLineId
      : first.lineIds.find((id) => last.lineIds.includes(id));

  if (!sharedLineId) {
    return { direction: 'inconclusive', lineId: null, stationDelta: 0 };
  }

  const delta = last.lineOrder[sharedLineId] - first.lineOrder[sharedLineId];
  return {
    direction: delta > 0 ? 'forward' : 'backward',
    lineId: sharedLineId,
    stationDelta: Math.abs(delta),
  };
}

/**
 * Analyzes 1 or more GPS readings `{ lat, lng, accuracy, timestamp }` against
 * verified Pune Metro stations.
 *
 * Safety rule: NEVER sets `canAutoAssessMissedStop = true` from a single reading,
 * poor accuracy (> 800m), or readings outside the Pune Metro corridor (> 3km).
 */
export function analyzeGpsReadings(readings, stations, options = {}) {
  const { selectedDirection = null, preferredLineId = null } = options;

  if (!Array.isArray(readings) || readings.length === 0) {
    return {
      readingCount: 0,
      detectedStation: null,
      distanceMeters: null,
      distanceLabel: null,
      alternatives: [],
      inferredDirection: 'inconclusive',
      inferredLineId: null,
      directionMatchesSelection: null,
      confidence: 'none',
      isOutsideCorridor: false,
      canAutoAssessMissedStop: false,
      requiresConfirmation: true,
      undergroundAdvisory: false,
      statusMessage: 'No GPS readings captured yet.',
    };
  }

  const mapped = readings
    .map((reading) => {
      const candidates = findNearestStations(reading, stations, 3);
      if (candidates.length === 0) return null;
      return {
        reading,
        nearest: candidates[0],
        alternatives: candidates,
      };
    })
    .filter(Boolean);

  if (mapped.length === 0) {
    return {
      readingCount: 0,
      detectedStation: null,
      distanceMeters: null,
      distanceLabel: null,
      alternatives: [],
      inferredDirection: 'inconclusive',
      inferredLineId: null,
      directionMatchesSelection: null,
      confidence: 'none',
      isOutsideCorridor: false,
      canAutoAssessMissedStop: false,
      requiresConfirmation: true,
      undergroundAdvisory: false,
      statusMessage: 'Unable to match GPS coordinates to station data.',
    };
  }

  const latest = mapped[mapped.length - 1];
  const latestStation = latest.nearest.station;
  const distanceMeters = latest.nearest.distanceMeters;
  const distanceLabel = latest.nearest.distanceLabel;
  const latestAccuracy = typeof latest.reading.accuracy === 'number' ? latest.reading.accuracy : null;
  const isOutsideCorridor = distanceMeters > MAX_CORRIDOR_DISTANCE_METERS;
  const hasPoorAccuracy = latestAccuracy !== null && latestAccuracy > POOR_ACCURACY_METERS;
  const undergroundAdvisory =
    latestStation.isUnderground && (latestAccuracy === null || latestAccuracy > 200);

  // Rule: Never auto-declare missed stop on a single GPS reading
  if (mapped.length === 1) {
    return {
      readingCount: 1,
      detectedStation: latestStation,
      distanceMeters,
      distanceLabel,
      accuracyMeters: latestAccuracy !== null ? Math.round(latestAccuracy) : null,
      alternatives: latest.alternatives,
      inferredDirection: 'inconclusive',
      inferredLineId: latestStation.primaryLine,
      directionMatchesSelection: null,
      confidence: 'low',
      isOutsideCorridor,
      canAutoAssessMissedStop: false,
      requiresConfirmation: true,
      undergroundAdvisory,
      statusMessage: isOutsideCorridor
        ? `Nearest station is ${latestStation.name} (${distanceLabel} away — outside the Pune Metro corridor). Please select your station manually.`
        : `1 GPS reading captured near ${latestStation.name} (${distanceLabel} away). Waiting for a second reading or manual confirmation before assessing missed stops.`,
    };
  }

  const movement = inferDirectionFromReadings(mapped, preferredLineId);
  const prev = mapped[mapped.length - 2];
  const prevStation = prev.nearest.station;

  // Check spatial consistency across the last two readings
  const sharedLineBetweenLastTwo = prevStation.lineIds.find((id) =>
    latestStation.lineIds.includes(id)
  );
  const stepJump = sharedLineBetweenLastTwo
    ? Math.abs(
        latestStation.lineOrder[sharedLineBetweenLastTwo] -
          prevStation.lineOrder[sharedLineBetweenLastTwo]
      )
    : Infinity;
  const readingsConsistent = prevStation.id === latestStation.id || stepJump <= 2;

  const directionMatchesSelection =
    selectedDirection && (movement.direction === 'forward' || movement.direction === 'backward')
      ? movement.direction === selectedDirection
      : null;

  let confidence = 'medium';
  if (isOutsideCorridor || hasPoorAccuracy || !readingsConsistent) {
    confidence = 'low';
  } else if (
    (latestAccuracy === null || latestAccuracy <= HIGH_CONFIDENCE_ACCURACY_METERS) &&
    distanceMeters <= 1500
  ) {
    confidence = 'high';
  }

  const canAutoAssessMissedStop =
    mapped.length >= 2 &&
    !isOutsideCorridor &&
    !hasPoorAccuracy &&
    readingsConsistent &&
    confidence !== 'low';

  let statusMessage;
  if (isOutsideCorridor) {
    statusMessage = `GPS location is ${distanceLabel} from ${latestStation.name} (outside the Pune Metro corridor). Please choose your station manually.`;
  } else if (hasPoorAccuracy) {
    statusMessage = `GPS accuracy is low (±${Math.round(latestAccuracy)} m), possibly due to an underground tunnel or indoor signal. Nearest match: ${latestStation.name} — please verify manually.`;
  } else if (!readingsConsistent) {
    statusMessage = `GPS readings jumped between ${prevStation.name} and ${latestStation.name}. Please confirm or manually select your current station.`;
  } else if (movement.direction === 'forward' || movement.direction === 'backward') {
    statusMessage = `${mapped.length} GPS readings confirmed near ${latestStation.name} (${distanceLabel} away) moving ${movement.direction}.`;
  } else {
    statusMessage = `${mapped.length} consistent GPS readings confirmed near ${latestStation.name} (${distanceLabel} away).`;
  }

  return {
    readingCount: mapped.length,
    detectedStation: latestStation,
    distanceMeters,
    distanceLabel,
    accuracyMeters: latestAccuracy !== null ? Math.round(latestAccuracy) : null,
    alternatives: latest.alternatives,
    inferredDirection: movement.direction,
    inferredLineId: movement.lineId || latestStation.primaryLine,
    directionMatchesSelection,
    confidence,
    isOutsideCorridor,
    canAutoAssessMissedStop,
    requiresConfirmation: !canAutoAssessMissedStop,
    undergroundAdvisory,
    statusMessage,
  };
}

/**
 * Formats browser Geolocation errors into commuter-friendly messages,
 * highlighting underground Pune Metro limitations and manual fallback.
 */
export function formatGeolocationError(error) {
  if (!error) {
    return 'Location is unavailable. Please select your current station manually from the dropdown.';
  }

  if (error.code === 1) {
    return 'Location permission was denied. Your manual station selection is retained — pick your current station from the dropdown anytime.';
  }

  if (error.code === 2) {
    return 'GPS signal is unavailable (common inside underground Pune Metro stations like Shivaji Nagar, Civil Court, Kasba Peth, Mandai, and Swargate). Please select your current station manually.';
  }

  if (error.code === 3) {
    return 'GPS signal timed out (often happens underground or in dense tunnels). Your manual selection is preserved — choose your current station manually.';
  }

  return 'Unable to read GPS location. Please select your current station manually.';
}
