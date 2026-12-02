import { LocateFixed, MapPin, RefreshCw, ShieldAlert } from 'lucide-react';

/**
 * Optional GPS-based current station detector.
 * Captures multiple readings before confirming, displays distance and nearby candidates,
 * preserves manual override, and handles underground GPS unavailability gracefully.
 */
export default function GpsStationDetector({
  gpsState,
  gpsAnalysis,
  onStartDetection,
  onCaptureAnother,
  onStopDetection,
  onSelectCandidate,
  currentStationId,
}) {
  const { isScanning, errorMessage, manuallyCorrected } = gpsState;

  return (
    <div className="msr-gps-box">
      <div className="msr-gps-top">
        <div className="msr-gps-actions">
          {!isScanning ? (
            <button
              type="button"
              className="msr-gps-btn"
              onClick={onStartDetection}
            >
              <LocateFixed size={15} />
              {gpsAnalysis?.readingCount ? 'Re-detect via GPS' : 'Detect via GPS (Optional)'}
            </button>
          ) : (
            <button
              type="button"
              className="msr-gps-btn is-scanning"
              onClick={onStopDetection}
            >
              <span className="msr-spinner msr-spinner-dark" aria-hidden="true" />
              Scanning GPS ({gpsAnalysis?.readingCount || 0}/2 readings)... Stop
            </button>
          )}

          {gpsAnalysis?.readingCount === 1 && !isScanning && (
            <button
              type="button"
              className="msr-gps-secondary-btn"
              onClick={onCaptureAnother}
            >
              <RefreshCw size={14} />
              Take 2nd Reading
            </button>
          )}
        </div>

        <span className="msr-gps-hint">
          Manual selection always stays available (recommended underground).
        </span>
      </div>

      {errorMessage && (
        <div className="msr-gps-alert is-warning" role="status">
          <ShieldAlert size={16} />
          <span>{errorMessage}</span>
        </div>
      )}

      {gpsAnalysis && gpsAnalysis.readingCount > 0 && (
        <div
          className={`msr-gps-result ${
            gpsAnalysis.canAutoAssessMissedStop ? 'is-confirmed' : 'is-pending'
          }`}
        >
          <div className="msr-gps-result-header">
            <span className="msr-gps-detected-title">
              <MapPin size={15} />
              GPS Nearest Station: <strong>{gpsAnalysis.detectedStation.name}</strong> (
              {gpsAnalysis.distanceLabel} away
              {gpsAnalysis.accuracyMeters ? `, ±${gpsAnalysis.accuracyMeters} m` : ''})
            </span>

            <span
              className={`msr-gps-badge ${
                gpsAnalysis.canAutoAssessMissedStop ? 'is-high' : 'is-caution'
              }`}
            >
              {gpsAnalysis.readingCount === 1
                ? '1 Reading · Needs Confirmation'
                : gpsAnalysis.canAutoAssessMissedStop
                ? `${gpsAnalysis.readingCount} Readings · ${gpsAnalysis.confidence} confidence`
                : `${gpsAnalysis.readingCount} Readings · Verify Manually`}
            </span>
          </div>

          <p className="msr-gps-status-msg">{gpsAnalysis.statusMessage}</p>

          {gpsAnalysis.undergroundAdvisory && (
            <p className="msr-gps-underground-note">
              Note: {gpsAnalysis.detectedStation.name} is an underground station where GPS drift can
              occur. Verify the station name below before recovering.
            </p>
          )}

          {manuallyCorrected && (
            <p className="msr-gps-manual-note">
              Manual correction active — using your selected station instead of GPS suggestion.
            </p>
          )}

          {gpsAnalysis.alternatives?.length > 1 && (
            <div className="msr-gps-candidates">
              <span className="msr-gps-cand-label">Nearby stations (tap to correct):</span>
              {gpsAnalysis.alternatives.map(({ station, distanceLabel }) => (
                <button
                  key={station.id}
                  type="button"
                  className={`msr-gps-cand-chip ${
                    currentStationId === station.id ? 'is-selected' : ''
                  }`}
                  onClick={() => onSelectCandidate(station.id)}
                >
                  {station.name} ({distanceLabel})
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
