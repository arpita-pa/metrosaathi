import {
  VERIFIED_LINES,
  getVerifiedStationById,
} from '../data/verifiedPuneMetro.js';
import {
  buildMetroGraph,
  findShortestRoute,
  getNextStationOnLine,
} from './routeGraph.js';

const metroGraph = buildMetroGraph();

/**
 * Groups consecutive 'ride' edges on the same line and direction into structured legs.
 */
function buildRouteLegs(edges) {
  const legs = [];

  for (const edge of edges) {
    if (edge.type !== 'ride') {
      continue;
    }

    const line = VERIFIED_LINES[edge.lineId];
    const lastLeg = legs[legs.length - 1];

    if (lastLeg && lastLeg.lineId === edge.lineId && lastLeg.direction === edge.direction) {
      lastLeg.toStation = getVerifiedStationById(edge.toStationId);
      lastLeg.stations.push(lastLeg.toStation);
      lastLeg.stops += 1;
    } else {
      const fromStation = getVerifiedStationById(edge.fromStationId);
      const toStation = getVerifiedStationById(edge.toStationId);
      legs.push({
        lineId: edge.lineId,
        lineName: line.name,
        direction: edge.direction,
        terminal: edge.terminal,
        directionLabel: `Towards ${edge.terminal}`,
        fromStation,
        toStation,
        from: fromStation.name,
        to: toStation.name,
        stops: 1,
        stations: [fromStation, toStation],
      });
    }
  }

  return legs.map((leg) => ({
    ...leg,
    from: leg.fromStation.name,
    to: leg.toStation.name,
  }));
}

/**
 * Builds the visual timeline nodes from the graph edges and legs.
 */
function buildTimelineNodes({
  edges,
  legs,
  currentStation,
  activeCurrentLineId,
  hasPassedDestination,
}) {
  const timeline = [];
  const firstEdge = edges[0];

  // If starting at an interchange and immediately switching lines
  if (firstEdge?.type === 'interchange') {
    const firstRide = legs[0];
    timeline.push({
      id: `interchange-start-${currentStation.id}`,
      station: currentStation,
      role: 'interchange',
      lineId: firstEdge.toLineId,
      badge: 'Interchange Here',
      instruction: `You are at ${currentStation.name} Interchange. Transfer from ${VERIFIED_LINES[firstEdge.fromLineId].name} to the ${VERIFIED_LINES[firstEdge.toLineId].name} platform heading towards ${firstRide.terminal}.`,
    });
  }

  legs.forEach((leg, legIndex) => {
    leg.stations.forEach((station, stationIdx) => {
      const isFirstNodeOfJourney = legIndex === 0 && stationIdx === 0 && firstEdge?.type !== 'interchange';
      const isLegEnd = stationIdx === leg.stations.length - 1;
      const isFinalDestination = legIndex === legs.length - 1 && isLegEnd;
      const isInterchangeEnd = isLegEnd && !isFinalDestination;

      // Skip repeating the interchange station at the start of the next leg
      if (legIndex > 0 && stationIdx === 0) {
        return;
      }
      if (legIndex === 0 && firstEdge?.type === 'interchange' && stationIdx === 0) {
        return;
      }

      let role = 'intermediate';
      let badge = leg.lineName;
      let instruction = `Continue on ${leg.lineName} (${leg.directionLabel}) through ${station.name}.`;

      if (isFirstNodeOfJourney) {
        role = 'current';
        badge = 'Current Station';
        instruction = hasPassedDestination
          ? `Alight at ${station.name} and switch to the opposite-direction platform for ${leg.lineName} (${leg.directionLabel}).`
          : `Stay onboard ${leg.lineName} (${leg.directionLabel}).`;
      } else if (isInterchangeEnd) {
        const nextLeg = legs[legIndex + 1];
        role = 'interchange';
        badge = 'Interchange Transfer';
        instruction = `Alight at ${station.name} and transfer to the ${nextLeg.lineName} platform (${nextLeg.directionLabel}).`;
      } else if (isFinalDestination) {
        role = 'destination';
        badge = 'Destination';
        instruction = `Alight at ${station.name} to complete your journey.`;
      }

      timeline.push({
        id: `node-${legIndex}-${station.id}`,
        station,
        role,
        lineId: leg.lineId,
        badge,
        instruction,
      });
    });
  });

  // Ensure current station always appears first if path started with an interchange
  if (timeline[0]?.station.id === currentStation.id && timeline[0]?.role === 'interchange') {
    timeline[0].role = 'current';
    timeline[0].badge = 'Current Station (Interchange)';
    timeline[0].lineId = activeCurrentLineId;
  }

  return timeline;
}

/**
 * Evaluates Missed Stop Detection using verified Pune Metro station order,
 * travel direction, and route graph pathfinding.
 */
export function computeMissedStopRecovery({
  currentStationId,
  destinationStationId,
  travelDirection = 'forward',
  currentLineId,
}) {
  const currentStation = getVerifiedStationById(currentStationId);
  const destinationStation = getVerifiedStationById(destinationStationId);

  if (!currentStation || !destinationStation) {
    const error = new Error('Invalid current or destination station selected.');
    error.statusCode = 400;
    throw error;
  }

  const normalizedDirection = travelDirection === 'backward' ? 'backward' : 'forward';

  // Determine the line the passenger is currently riding
  const sharedLineId = currentStation.lineIds.find((id) =>
    destinationStation.lineIds.includes(id)
  );

  let activeCurrentLineId = currentStation.primaryLine;
  if (currentLineId && currentStation.lineIds.includes(currentLineId)) {
    activeCurrentLineId = currentLineId;
  } else if (sharedLineId) {
    activeCurrentLineId = sharedLineId;
  }

  const activeCurrentLine = VERIFIED_LINES[activeCurrentLineId];

  // 1. Passenger has already reached their destination
  if (currentStation.id === destinationStation.id) {
    return {
      status: 'ARRIVED',
      hasMissedStop: false,
      headline: `You have reached ${destinationStation.name}`,
      summary: `You are already at your destination (${destinationStation.name}). Exit the train and follow station exit signs.`,
      stopsToRecover: 0,
      needsPlatformSwitch: false,
      needsInterchange: false,
      travelDirection: normalizedDirection,
      currentLineId: activeCurrentLineId,
      currentStation,
      destinationStation,
      nextStation: null,
      oppositePlatformInstruction: null,
      platformInstruction: `Exit at ${destinationStation.name} — no further train ride is needed.`,
      recommendedLine: activeCurrentLine,
      recommendedDirectionLabel: 'Exit Station',
      legs: [],
      timeline: [
        {
          id: `arrived-${currentStation.id}`,
          station: currentStation,
          role: 'arrived',
          lineId: activeCurrentLineId,
          badge: 'Destination Reached',
          instruction: `You are at ${destinationStation.name}. Exit the metro here.`,
        },
      ],
    };
  }

  // 2. Solve optimal route across the verified Pune Metro graph
  const edges = findShortestRoute(
    metroGraph,
    currentStation.id,
    activeCurrentLineId,
    destinationStation.id
  );

  if (!edges || edges.length === 0) {
    const error = new Error('No verified metro route found between the selected stations.');
    error.statusCode = 400;
    throw error;
  }

  const legs = buildRouteLegs(edges);
  const firstEdge = edges[0];
  const firstRideLeg = legs[0];
  const totalStops = legs.reduce((sum, leg) => sum + leg.stops, 0);
  const needsInterchange = legs.length > 1 || firstEdge.type === 'interchange';

  // 3. Detect whether the passenger passed their destination (or passed the interchange)
  const startsWithRideOnCurrentLine = firstEdge.type === 'ride' && firstEdge.lineId === activeCurrentLineId;
  const hasMissedStop = startsWithRideOnCurrentLine
    ? firstEdge.direction !== normalizedDirection
    : false;

  // 4. Identify immediate Next Station on the recovery / continuing journey
  const nextStation = getNextStationOnLine(
    firstRideLeg.lineId,
    firstRideLeg.fromStation.id,
    firstRideLeg.direction
  );

  // 5. Build clear opposite-direction platform instructions & status copy
  let status;
  let headline;
  let summary;
  let oppositePlatformInstruction = null;
  let platformInstruction;

  if (hasMissedStop && !needsInterchange) {
    status = 'MISSED';
    headline = `Missed Stop Detected — ${totalStops} ${totalStops === 1 ? 'stop' : 'stops'} past ${destinationStation.name}`;
    summary = `While traveling on the ${activeCurrentLine.name} towards ${activeCurrentLine.terminals[normalizedDirection]}, you passed ${destinationStation.name}. Alight at ${currentStation.name} and take the opposite-direction train towards ${firstRideLeg.terminal}.`;
    oppositePlatformInstruction = `Alight at ${currentStation.name}. Stay inside the paid concourse and cross to the opposite-direction platform for ${firstRideLeg.lineName} trains heading towards ${firstRideLeg.terminal}.`;
    platformInstruction = oppositePlatformInstruction;
  } else if (hasMissedStop && needsInterchange) {
    const interchangeStation = firstRideLeg.toStation;
    const secondLeg = legs[1];
    status = 'MISSED_INTERCHANGE';
    headline = `Missed Interchange — Return to ${interchangeStation.name} for ${secondLeg.lineName}`;
    summary = `You passed the ${interchangeStation.name} interchange while heading towards ${activeCurrentLine.terminals[normalizedDirection]}. Switch to the opposite platform at ${currentStation.name} towards ${firstRideLeg.terminal} (${firstRideLeg.stops} ${firstRideLeg.stops === 1 ? 'stop' : 'stops'}), then transfer to ${secondLeg.lineName} towards ${secondLeg.terminal}.`;
    oppositePlatformInstruction = `Alight at ${currentStation.name} and cross inside the paid concourse to the opposite-direction platform for ${firstRideLeg.lineName} towards ${firstRideLeg.terminal}.`;
    platformInstruction = `${oppositePlatformInstruction} Transfer at ${interchangeStation.name} to ${secondLeg.lineName} towards ${secondLeg.terminal}.`;
  } else if (needsInterchange) {
    status = 'INTERCHANGE_REQUIRED';
    if (firstEdge.type === 'interchange') {
      headline = `Interchange Required at ${currentStation.name}`;
      summary = `You are at ${currentStation.name} on the ${activeCurrentLine.name}. Transfer to the ${firstRideLeg.lineName} platform heading towards ${firstRideLeg.terminal} for ${totalStops} ${totalStops === 1 ? 'stop' : 'stops'} to reach ${destinationStation.name}.`;
      platformInstruction = `Stay inside ${currentStation.name} Interchange and follow signs to the ${firstRideLeg.lineName} platform heading towards ${firstRideLeg.terminal}.`;
    } else {
      const interchangeStation = firstRideLeg.toStation;
      const secondLeg = legs[1];
      headline = `Approaching ${interchangeStation.name} Interchange`;
      summary = `You have not missed your stop. Stay on ${firstRideLeg.lineName} towards ${firstRideLeg.terminal} for ${firstRideLeg.stops} ${firstRideLeg.stops === 1 ? 'stop' : 'stops'} to ${interchangeStation.name}, then transfer to ${secondLeg.lineName} towards ${secondLeg.terminal} for ${secondLeg.stops} ${secondLeg.stops === 1 ? 'stop' : 'stops'}.`;
      platformInstruction = `Stay onboard ${firstRideLeg.lineName} towards ${firstRideLeg.terminal} until ${interchangeStation.name}, then transfer to ${secondLeg.lineName} towards ${secondLeg.terminal}.`;
    }
  } else {
    status = 'APPROACHING';
    headline = `Approaching ${destinationStation.name} — ${totalStops} ${totalStops === 1 ? 'stop' : 'stops'} ahead`;
    summary = `You have not missed ${destinationStation.name}. Stay onboard the ${firstRideLeg.lineName} heading towards ${firstRideLeg.terminal} for ${totalStops} more ${totalStops === 1 ? 'stop' : 'stops'}.`;
    platformInstruction = `Stay onboard your current ${firstRideLeg.lineName} train heading towards ${firstRideLeg.terminal}.`;
  }

  const timeline = buildTimelineNodes({
    edges,
    legs,
    currentStation,
    activeCurrentLineId,
    hasMissedStop,
  });

  const recommendedDirectionLabel =
    legs.length > 1
      ? `${legs[0].lineName} (${legs[0].directionLabel}) → ${legs[1].lineName} (${legs[1].directionLabel})`
      : `${firstRideLeg.lineName} · ${firstRideLeg.directionLabel}`;

  return {
    status,
    hasMissedStop,
    headline,
    summary,
    stopsToRecover: totalStops,
    needsPlatformSwitch: hasMissedStop,
    needsInterchange,
    travelDirection: normalizedDirection,
    currentLineId: activeCurrentLineId,
    currentStation,
    destinationStation,
    nextStation,
    oppositePlatformInstruction,
    platformInstruction,
    recommendedLine: VERIFIED_LINES[firstRideLeg.lineId],
    recommendedDirectionLabel,
    legs: legs.map(({ stations, ...legSummary }) => legSummary),
    timeline,
  };
}
