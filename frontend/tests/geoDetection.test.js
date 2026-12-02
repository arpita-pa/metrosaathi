import test from 'node:test';
import assert from 'node:assert/strict';
import { VERIFIED_STATIONS } from '../src/data/verifiedPuneMetro.js';
import {
  analyzeGpsReadings,
  findNearestStations,
  formatGeolocationError,
  haversineDistanceMeters,
} from '../src/features/missed-stop-recovery/utils/geoDetection.js';

test('All 29 verified Pune Metro stations have valid coordinates', () => {
  assert.equal(VERIFIED_STATIONS.length, 29);
  for (const station of VERIFIED_STATIONS) {
    assert.ok(station.coordinates, `${station.id} missing coordinates`);
    assert.ok(
      station.coordinates.lat > 18.4 && station.coordinates.lat < 18.7,
      `${station.id} lat out of Pune bounds`
    );
    assert.ok(
      station.coordinates.lng > 73.7 && station.coordinates.lng < 74.0,
      `${station.id} lng out of Pune bounds`
    );
  }
});

test('Haversine distance and nearest station matching work accurately', () => {
  const zeroDist = haversineDistanceMeters(
    { lat: 18.5123, lng: 73.8559 },
    { lat: 18.5123, lng: 73.8559 }
  );
  assert.equal(zeroDist, 0);

  // Coordinates ~80m from Mandai station
  const nearest = findNearestStations(
    { lat: 18.5126, lng: 73.8562 },
    VERIFIED_STATIONS,
    3
  );
  assert.equal(nearest.length, 3);
  assert.equal(nearest[0].station.id, 'mandai');
  assert.ok(nearest[0].distanceMeters < 150);

  // Coordinates near Pune Railway Station
  const nearestRailway = findNearestStations(
    { lat: 18.5293, lng: 73.8764 },
    VERIFIED_STATIONS,
    2
  );
  assert.equal(nearestRailway[0].station.id, 'pune-railway-station');
});

test('NEVER auto-declares missed stop based on a single GPS reading', () => {
  const singleReading = [{ lat: 18.5124, lng: 73.856, accuracy: 15, timestamp: 1000 }];

  const analysis = analyzeGpsReadings(singleReading, VERIFIED_STATIONS, {
    selectedDirection: 'forward',
  });

  assert.equal(analysis.readingCount, 1);
  assert.equal(analysis.detectedStation.id, 'mandai');
  assert.equal(analysis.canAutoAssessMissedStop, false);
  assert.equal(analysis.requiresConfirmation, true);
  assert.equal(analysis.confidence, 'low');
  assert.match(analysis.statusMessage, /1 GPS reading/i);
});

test('Confirms station with 2+ consistent readings and high accuracy', () => {
  const twoReadings = [
    { lat: 18.5413, lng: 73.8436, accuracy: 20, timestamp: 1000 },
    { lat: 18.5412, lng: 73.8435, accuracy: 18, timestamp: 3000 },
  ];

  const analysis = analyzeGpsReadings(twoReadings, VERIFIED_STATIONS, {
    selectedDirection: 'forward',
  });

  assert.equal(analysis.readingCount, 2);
  assert.equal(analysis.detectedStation.id, 'khadki');
  assert.equal(analysis.confidence, 'high');
  assert.equal(analysis.canAutoAssessMissedStop, true);
  assert.equal(analysis.inferredDirection, 'stationary');
});

test('Infers forward movement direction across consecutive Purple Line readings', () => {
  const movingForward = [
    { lat: 18.5312, lng: 73.8485, accuracy: 25, timestamp: 1000 }, // Shivaji Nagar (idx 9)
    { lat: 18.5268, lng: 73.858, accuracy: 22, timestamp: 5000 }, // Civil Court (idx 10)
    { lat: 18.5178, lng: 73.8552, accuracy: 20, timestamp: 9000 }, // Kasba Peth (idx 11)
  ];

  const analysis = analyzeGpsReadings(movingForward, VERIFIED_STATIONS, {
    selectedDirection: 'forward',
    preferredLineId: 'purple',
  });

  assert.equal(analysis.detectedStation.id, 'kasba-peth');
  assert.equal(analysis.inferredDirection, 'forward');
  assert.equal(analysis.inferredLineId, 'purple');
  assert.equal(analysis.directionMatchesSelection, true);
  assert.equal(analysis.canAutoAssessMissedStop, true);
});

test('Infers backward movement direction across Aqua Line readings', () => {
  const movingBackward = [
    { lat: 18.532, lng: 73.8845, accuracy: 30, timestamp: 1000 }, // Ruby Hall Clinic (idx 11)
    { lat: 18.5292, lng: 73.8763, accuracy: 28, timestamp: 5000 }, // Pune Railway Station (idx 10)
  ];

  const analysis = analyzeGpsReadings(movingBackward, VERIFIED_STATIONS, {
    selectedDirection: 'forward',
    preferredLineId: 'aqua',
  });

  assert.equal(analysis.detectedStation.id, 'pune-railway-station');
  assert.equal(analysis.inferredDirection, 'backward');
  assert.equal(analysis.inferredLineId, 'aqua');
  assert.equal(analysis.directionMatchesSelection, false);
  assert.equal(analysis.canAutoAssessMissedStop, true);
});

test('Blocks auto-assessment when GPS accuracy is poor (underground drift)', () => {
  const poorReadings = [
    { lat: 18.5178, lng: 73.8552, accuracy: 1200, timestamp: 1000 },
    { lat: 18.5123, lng: 73.8559, accuracy: 1100, timestamp: 3000 },
  ];

  const analysis = analyzeGpsReadings(poorReadings, VERIFIED_STATIONS);

  assert.equal(analysis.confidence, 'low');
  assert.equal(analysis.canAutoAssessMissedStop, false);
  assert.equal(analysis.undergroundAdvisory, true);
  assert.match(analysis.statusMessage, /accuracy is low/i);
});

test('Detects coordinates far outside Pune Metro corridor and disables auto-assessment', () => {
  // Mumbai coordinates (~120 km away)
  const farReadings = [
    { lat: 19.076, lng: 72.8777, accuracy: 20, timestamp: 1000 },
    { lat: 19.0761, lng: 72.8778, accuracy: 20, timestamp: 3000 },
  ];

  const analysis = analyzeGpsReadings(farReadings, VERIFIED_STATIONS);

  assert.equal(analysis.isOutsideCorridor, true);
  assert.equal(analysis.canAutoAssessMissedStop, false);
  assert.match(analysis.statusMessage, /outside the Pune Metro corridor/i);
});

test('Formats geolocation errors clearly for underground fallback and manual retention', () => {
  assert.match(formatGeolocationError({ code: 1 }), /manual station selection is retained/i);
  assert.match(formatGeolocationError({ code: 2 }), /underground Pune Metro stations/i);
  assert.match(formatGeolocationError({ code: 3 }), /manual selection is preserved/i);
});
