import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VERIFIED_INTERCHANGES,
  VERIFIED_LINES,
  VERIFIED_STATIONS,
} from '../data/verifiedPuneMetro.js';
import { computeMissedStopRecovery } from '../services/routeRecoveryService.js';

test('Verified Pune Metro station order and interchange integrity', () => {
  assert.equal(VERIFIED_LINES.purple.stationIds.length, 14);
  assert.equal(VERIFIED_LINES.aqua.stationIds.length, 16);
  assert.equal(VERIFIED_STATIONS.length, 29);

  assert.equal(VERIFIED_LINES.purple.stationIds[0], 'pcmc-bhavan');
  assert.equal(VERIFIED_LINES.purple.stationIds[13], 'swargate');
  assert.equal(VERIFIED_LINES.aqua.stationIds[0], 'vanaz');
  assert.equal(VERIFIED_LINES.aqua.stationIds[15], 'ramwadi');

  assert.deepEqual(VERIFIED_INTERCHANGES, [
    { stationId: 'civil-court', lines: ['purple', 'aqua'] },
  ]);
});

test('1. Same-line MISSED stop (Purple Line forward: Mandai -> Shivaji Nagar)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'mandai',
    destinationStationId: 'shivaji-nagar',
    travelDirection: 'forward',
    currentLineId: 'purple',
  });

  assert.equal(res.status, 'MISSED');
  assert.equal(res.hasMissedStop, true);
  assert.equal(res.stopsToRecover, 3);
  assert.equal(res.nextStation.id, 'kasba-peth');
  assert.equal(res.destinationStation.id, 'shivaji-nagar');
  assert.match(res.oppositePlatformInstruction, /opposite-direction platform/i);
  assert.match(res.oppositePlatformInstruction, /PCMC Bhavan/);
  assert.deepEqual(
    res.timeline.map((n) => n.station.id),
    ['mandai', 'kasba-peth', 'civil-court', 'shivaji-nagar']
  );
});

test('2. Same-line MISSED stop (Purple Line backward: Khadki -> Swargate)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'khadki',
    destinationStationId: 'swargate',
    travelDirection: 'backward',
    currentLineId: 'purple',
  });

  assert.equal(res.status, 'MISSED');
  assert.equal(res.hasMissedStop, true);
  assert.equal(res.stopsToRecover, 6);
  assert.equal(res.nextStation.id, 'range-hills');
  assert.match(res.oppositePlatformInstruction, /Swargate/);
});

test('3. Same-line MISSED stop (Aqua Line forward: Kalyani Nagar -> Deccan Gymkhana)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'kalyani-nagar',
    destinationStationId: 'deccan-gymkhana',
    travelDirection: 'forward',
    currentLineId: 'aqua',
  });

  assert.equal(res.status, 'MISSED');
  assert.equal(res.hasMissedStop, true);
  assert.equal(res.stopsToRecover, 9);
  assert.equal(res.nextStation.id, 'yerwada');
  assert.match(res.oppositePlatformInstruction, /Vanaz/);
});

test('4. Same-line APPROACHING destination (Purple Line forward: Khadki -> Swargate)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'khadki',
    destinationStationId: 'swargate',
    travelDirection: 'forward',
    currentLineId: 'purple',
  });

  assert.equal(res.status, 'APPROACHING');
  assert.equal(res.hasMissedStop, false);
  assert.equal(res.stopsToRecover, 6);
  assert.equal(res.nextStation.id, 'range-hills');
  assert.equal(res.oppositePlatformInstruction, null);
  assert.match(res.platformInstruction, /Stay onboard/i);
});

test('5. Same-line APPROACHING destination (Aqua Line backward: Bund Garden -> PMC)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'bund-garden',
    destinationStationId: 'pmc',
    travelDirection: 'backward',
    currentLineId: 'aqua',
  });

  assert.equal(res.status, 'APPROACHING');
  assert.equal(res.hasMissedStop, false);
  assert.equal(res.stopsToRecover, 5);
  assert.equal(res.nextStation.id, 'ruby-hall-clinic');
});

test('6. Already ARRIVED at destination', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'civil-court',
    destinationStationId: 'civil-court',
    travelDirection: 'forward',
  });

  assert.equal(res.status, 'ARRIVED');
  assert.equal(res.hasMissedStop, false);
  assert.equal(res.stopsToRecover, 0);
  assert.equal(res.nextStation, null);
  assert.equal(res.oppositePlatformInstruction, null);
});

test('7. Cross-line APPROACHING interchange (Aqua forward: Deccan Gymkhana -> Mandai)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'deccan-gymkhana',
    destinationStationId: 'mandai',
    travelDirection: 'forward',
    currentLineId: 'aqua',
  });

  assert.equal(res.status, 'INTERCHANGE_REQUIRED');
  assert.equal(res.hasMissedStop, false);
  assert.equal(res.needsInterchange, true);
  assert.equal(res.nextStation.id, 'chhatrapati-sambhaji-udyan');
  assert.equal(res.legs.length, 2);
  assert.equal(res.legs[0].lineId, 'aqua');
  assert.equal(res.legs[0].to, 'Civil Court');
  assert.equal(res.legs[0].stops, 3);
  assert.equal(res.legs[1].lineId, 'purple');
  assert.equal(res.legs[1].to, 'Mandai');
  assert.equal(res.legs[1].stops, 2);
  assert.equal(res.stopsToRecover, 5);
});

test('8. Cross-line MISSED interchange (Aqua forward: Pune Railway Station -> Mandai)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'pune-railway-station',
    destinationStationId: 'mandai',
    travelDirection: 'forward',
    currentLineId: 'aqua',
  });

  assert.equal(res.status, 'MISSED_INTERCHANGE');
  assert.equal(res.hasMissedStop, true);
  assert.equal(res.needsInterchange, true);
  assert.equal(res.nextStation.id, 'mangalwar-peth');
  assert.match(res.oppositePlatformInstruction, /opposite-direction platform/i);
  assert.match(res.oppositePlatformInstruction, /Vanaz/);
  assert.equal(res.legs[0].stops, 2);
  assert.equal(res.legs[1].stops, 2);
  assert.equal(res.stopsToRecover, 4);
});

test('9. Cross-line MISSED interchange (Purple backward: Dapodi -> Yerwada)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'dapodi',
    destinationStationId: 'yerwada',
    travelDirection: 'backward',
    currentLineId: 'purple',
  });

  assert.equal(res.status, 'MISSED_INTERCHANGE');
  assert.equal(res.hasMissedStop, true);
  assert.equal(res.nextStation.id, 'bopodi');
  assert.match(res.oppositePlatformInstruction, /Swargate/);
  assert.equal(res.legs[0].stops, 5);
  assert.equal(res.legs[1].stops, 5);
  assert.equal(res.stopsToRecover, 10);
});

test('10. Starting directly at Civil Court Interchange to switch lines (Purple -> Aqua)', () => {
  const res = computeMissedStopRecovery({
    currentStationId: 'civil-court',
    destinationStationId: 'garware-college',
    travelDirection: 'forward',
    currentLineId: 'purple',
  });

  assert.equal(res.status, 'INTERCHANGE_REQUIRED');
  assert.equal(res.hasMissedStop, false);
  assert.equal(res.needsInterchange, true);
  assert.equal(res.nextStation.id, 'pmc');
  assert.equal(res.legs.length, 1);
  assert.equal(res.legs[0].lineId, 'aqua');
  assert.equal(res.legs[0].stops, 4);
});

test('11. Rejects unknown/unverified station IDs', () => {
  assert.throws(
    () =>
      computeMissedStopRecovery({
        currentStationId: 'fake-station',
        destinationStationId: 'mandai',
        travelDirection: 'forward',
      }),
    /Invalid current or destination station/
  );
});
