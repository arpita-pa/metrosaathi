/**
 * VERIFIED PUNE METRO NETWORK DATA
 *
 * Official operational corridors, station order, interchange topology,
 * elevated/underground classification, and geographic coordinates:
 * - Purple Line (Line 1): PCMC Bhavan <-> Swargate (14 stations)
 * - Aqua Line (Line 2): Vanaz <-> Ramwadi (16 stations)
 * - Interchange: Civil Court (connects Purple Line and Aqua Line)
 */

export const DATA_PROVENANCE = 'VERIFIED_PUNE_METRO';

export const VERIFIED_LINES = {
  purple: {
    id: 'purple',
    officialName: 'Line 1 (Purple Line)',
    name: 'Purple Line',
    corridor: 'PCMC Bhavan – Swargate',
    color: '#7c3aed',
    terminals: {
      forward: 'Swargate',
      backward: 'PCMC Bhavan',
    },
    stationIds: [
      'pcmc-bhavan',
      'sant-tukaram-nagar',
      'bhosari',
      'kasarwadi',
      'phugewadi',
      'dapodi',
      'bopodi',
      'khadki',
      'range-hills',
      'shivaji-nagar',
      'civil-court',
      'kasba-peth',
      'mandai',
      'swargate',
    ],
  },
  aqua: {
    id: 'aqua',
    officialName: 'Line 2 (Aqua Line)',
    name: 'Aqua Line',
    corridor: 'Vanaz – Ramwadi',
    color: '#2563eb',
    terminals: {
      forward: 'Ramwadi',
      backward: 'Vanaz',
    },
    stationIds: [
      'vanaz',
      'anand-nagar',
      'ideal-colony',
      'nal-stop',
      'garware-college',
      'deccan-gymkhana',
      'chhatrapati-sambhaji-udyan',
      'pmc',
      'civil-court',
      'mangalwar-peth',
      'pune-railway-station',
      'ruby-hall-clinic',
      'bund-garden',
      'yerwada',
      'kalyani-nagar',
      'ramwadi',
    ],
  },
};

export const VERIFIED_INTERCHANGES = [
  {
    stationId: 'civil-court',
    lines: ['purple', 'aqua'],
  },
];

const STATION_METADATA = {
  // Purple Line (PCMC Bhavan -> Swargate)
  'pcmc-bhavan': { name: 'PCMC Bhavan', lat: 18.62939, lng: 73.80336, isUnderground: false },
  'sant-tukaram-nagar': { name: 'Sant Tukaram Nagar', lat: 18.6234, lng: 73.8155, isUnderground: false },
  bhosari: { name: 'Bhosari (Nashik Phata)', lat: 18.6111, lng: 73.8217, isUnderground: false },
  kasarwadi: { name: 'Kasarwadi', lat: 18.5955, lng: 73.8252, isUnderground: false },
  phugewadi: { name: 'Phugewadi', lat: 18.5802, lng: 73.831, isUnderground: false },
  dapodi: { name: 'Dapodi', lat: 18.5664, lng: 73.8371, isUnderground: false },
  bopodi: { name: 'Bopodi', lat: 18.5529, lng: 73.8402, isUnderground: false },
  khadki: { name: 'Khadki', lat: 18.5412, lng: 73.8435, isUnderground: false },
  'range-hills': { name: 'Range Hills', lat: 18.5375, lng: 73.8465, isUnderground: false },
  'shivaji-nagar': { name: 'Shivaji Nagar', lat: 18.5312, lng: 73.8485, isUnderground: true },
  'civil-court': { name: 'Civil Court', lat: 18.5268, lng: 73.858, isUnderground: true },
  'kasba-peth': { name: 'Kasba Peth', lat: 18.5178, lng: 73.8552, isUnderground: true },
  mandai: { name: 'Mandai', lat: 18.5123, lng: 73.8559, isUnderground: true },
  swargate: { name: 'Swargate', lat: 18.50095, lng: 73.85696, isUnderground: true },

  // Aqua Line (Vanaz -> Ramwadi)
  vanaz: { name: 'Vanaz', lat: 18.5082, lng: 73.8055, isUnderground: false },
  'anand-nagar': { name: 'Anand Nagar', lat: 18.5089, lng: 73.8131, isUnderground: false },
  'ideal-colony': { name: 'Ideal Colony', lat: 18.5094, lng: 73.8202, isUnderground: false },
  'nal-stop': { name: 'Nal Stop', lat: 18.5135, lng: 73.8306, isUnderground: false },
  'garware-college': { name: 'Garware College', lat: 18.5175, lng: 73.8431, isUnderground: false },
  'deccan-gymkhana': { name: 'Deccan Gymkhana', lat: 18.5189, lng: 73.8493, isUnderground: false },
  'chhatrapati-sambhaji-udyan': { name: 'Chhatrapati Sambhaji Udyan', lat: 18.5204, lng: 73.854, isUnderground: false },
  pmc: { name: 'PMC', lat: 18.5238, lng: 73.8551, isUnderground: false },
  'mangalwar-peth': { name: 'Mangalwar Peth', lat: 18.5285, lng: 73.8672, isUnderground: false },
  'pune-railway-station': { name: 'Pune Railway Station', lat: 18.5292, lng: 73.8763, isUnderground: false },
  'ruby-hall-clinic': { name: 'Ruby Hall Clinic', lat: 18.532, lng: 73.8845, isUnderground: false },
  'bund-garden': { name: 'Bund Garden', lat: 18.5391, lng: 73.8931, isUnderground: false },
  yerwada: { name: 'Yerwada', lat: 18.5478, lng: 73.9002, isUnderground: false },
  'kalyani-nagar': { name: 'Kalyani Nagar', lat: 18.5521, lng: 73.9038, isUnderground: false },
  ramwadi: { name: 'Ramwadi', lat: 18.5571, lng: 73.9096, isUnderground: false },
};

/**
 * Builds the canonical list of unique verified stations with their ordered
 * index on each line they belong to and geographic coordinates.
 */
export const VERIFIED_STATIONS = Object.entries(STATION_METADATA).map(([stationId, meta]) => {
  const lineIds = [];
  const lineOrder = {};

  Object.values(VERIFIED_LINES).forEach((line) => {
    const idx = line.stationIds.indexOf(stationId);
    if (idx !== -1) {
      lineIds.push(line.id);
      lineOrder[line.id] = idx;
    }
  });

  return {
    id: stationId,
    name: meta.name,
    lineIds,
    primaryLine: lineIds[0],
    lineOrder,
    isInterchange: lineIds.length > 1,
    isUnderground: meta.isUnderground,
    coordinates: {
      lat: meta.lat,
      lng: meta.lng,
    },
    verified: true,
  };
});

export function getVerifiedStationById(stationId) {
  return VERIFIED_STATIONS.find((station) => station.id === stationId) || null;
}

export function getVerifiedStationsForLine(lineId) {
  const line = VERIFIED_LINES[lineId];
  if (!line) return [];
  return line.stationIds.map((id) => getVerifiedStationById(id)).filter(Boolean);
}
