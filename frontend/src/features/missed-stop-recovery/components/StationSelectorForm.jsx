import { ArrowLeftRight, Compass, Flag, Layers, MapPin, Navigation, Sparkles } from 'lucide-react';
import GpsStationDetector from './GpsStationDetector';

/**
 * Form allowing the passenger to choose their destination station,
 * current station (manually or via optional GPS), active metro line,
 * and train travel direction.
 */
export default function StationSelectorForm({
  lines,
  stations,
  sampleScenarios,
  destinationStationId,
  currentStationId,
  currentLineId,
  travelDirection,
  onChangeDestination,
  onChangeCurrent,
  onChangeCurrentLine,
  onChangeDirection,
  onSwapStations,
  onApplyPreset,
  onSubmit,
  isLoading,
  gpsState,
  gpsAnalysis,
  onStartGps,
  onCaptureSecondGps,
  onStopGps,
  onSelectGpsCandidate,
}) {
  const currentStation = stations.find((s) => s.id === currentStationId);
  const effectiveLineId =
    currentStation && currentStation.lineIds.includes(currentLineId)
      ? currentLineId
      : currentStation?.primaryLine || 'purple';
  const activeLine = lines.find((line) => line.id === effectiveLineId) || lines[0];

  const groupedStations = lines.map((line) => ({
    line,
    items: stations
      .filter((station) => station.lineIds.includes(line.id))
      .sort((a, b) => (a.lineOrder?.[line.id] ?? 0) - (b.lineOrder?.[line.id] ?? 0)),
  }));

  const handleFormSubmit = (event) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <section className="msr-card msr-form-card" aria-label="Journey Details">
      <form onSubmit={handleFormSubmit} className="msr-form">
        <div className="msr-selectors-grid">
          {/* Destination Station Dropdown */}
          <div className="msr-field-card msr-field-destination">
            <div className="msr-field-header">
              <label htmlFor="destination-station" className="msr-field-label">
                <Flag size={16} className="msr-icon-purple" />
                Destination Station
              </label>
              <span className="msr-role-pill msr-role-pill-purple">Target Stop</span>
            </div>
            <div className="msr-select-wrapper">
              <select
                id="destination-station"
                className="msr-select"
                value={destinationStationId}
                onChange={(e) => onChangeDestination(e.target.value)}
                required
              >
                <option value="" disabled>
                  Select your destination station...
                </option>
                {groupedStations.map(({ line, items }) => (
                  <optgroup
                    key={`dest-${line.id}`}
                    label={`${line.officialName || line.name} (${line.corridor})`}
                  >
                    {items.map((station) => (
                      <option key={`dest-${line.id}-${station.id}`} value={station.id}>
                        {station.name}
                        {station.isInterchange ? ' ★ Interchange' : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {/* Swap Button */}
          <div className="msr-swap-col">
            <button
              type="button"
              className="msr-swap-btn"
              onClick={onSwapStations}
              title="Swap destination and current station"
              aria-label="Swap destination and current station"
            >
              <ArrowLeftRight size={18} />
            </button>
          </div>

          {/* Current Station Dropdown */}
          <div className="msr-field-card msr-field-current">
            <div className="msr-field-header">
              <label htmlFor="current-station" className="msr-field-label">
                <MapPin size={16} className="msr-icon-blue" />
                Current Station
              </label>
              <span className="msr-role-pill msr-role-pill-blue">You Are Here</span>
            </div>
            <div className="msr-select-wrapper">
              <select
                id="current-station"
                className="msr-select"
                value={currentStationId}
                onChange={(e) => onChangeCurrent(e.target.value)}
                required
              >
                <option value="" disabled>
                  Select your current station...
                </option>
                {groupedStations.map(({ line, items }) => (
                  <optgroup
                    key={`curr-${line.id}`}
                    label={`${line.officialName || line.name} (${line.corridor})`}
                  >
                    {items.map((station) => (
                      <option key={`curr-${line.id}-${station.id}`} value={station.id}>
                        {station.name}
                        {station.isInterchange ? ' ★ Interchange' : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <GpsStationDetector
              gpsState={gpsState}
              gpsAnalysis={gpsAnalysis}
              onStartDetection={onStartGps}
              onCaptureAnother={onCaptureSecondGps}
              onStopDetection={onStopGps}
              onSelectCandidate={onSelectGpsCandidate}
              currentStationId={currentStationId}
            />
          </div>
        </div>

        {/* Direction selector (+ Active Line selector if at Civil Court Interchange) */}
        <div className="msr-controls-row">
          <div className="msr-controls-left">
            {currentStation?.isInterchange && (
              <div className="msr-direction-box">
                <span className="msr-direction-title">
                  <Layers size={15} />
                  Arrived On Line:
                </span>
                <div className="msr-direction-pills" role="group" aria-label="Current metro line">
                  {currentStation.lineIds.map((lineId) => {
                    const lineObj = lines.find((l) => l.id === lineId);
                    return (
                      <button
                        key={lineId}
                        type="button"
                        className={`msr-dir-pill ${effectiveLineId === lineId ? 'is-active' : ''}`}
                        onClick={() => onChangeCurrentLine(lineId)}
                      >
                        {lineObj?.name || lineId}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="msr-direction-box">
              <span className="msr-direction-title">
                <Compass size={15} />
                Train Direction ({activeLine?.name || 'Metro Line'}):
              </span>
              <div className="msr-direction-pills" role="group" aria-label="Train travel direction">
                <button
                  type="button"
                  className={`msr-dir-pill ${travelDirection === 'forward' ? 'is-active' : ''}`}
                  onClick={() => onChangeDirection('forward')}
                >
                  Towards {activeLine?.terminals?.forward || 'Swargate'}
                </button>
                <button
                  type="button"
                  className={`msr-dir-pill ${travelDirection === 'backward' ? 'is-active' : ''}`}
                  onClick={() => onChangeDirection('backward')}
                >
                  Towards {activeLine?.terminals?.backward || 'PCMC Bhavan'}
                </button>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="msr-primary-btn"
            disabled={isLoading || !currentStationId || !destinationStationId}
          >
            {isLoading ? (
              <>
                <span className="msr-spinner" aria-hidden="true" />
                Analyzing Route...
              </>
            ) : (
              <>
                <Navigation size={18} />
                Recover My Journey
              </>
            )}
          </button>
        </div>

        {/* Sample test scenarios (separated from verified network data) */}
        {Array.isArray(sampleScenarios) && sampleScenarios.length > 0 && (
          <div className="msr-presets-row">
            <span className="msr-presets-label">
              <Sparkles size={13} />
              Sample scenarios:
            </span>
            {sampleScenarios.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                className="msr-preset-chip"
                onClick={() => onApplyPreset(scenario)}
              >
                {scenario.label}
              </button>
            ))}
          </div>
        )}
      </form>
    </section>
  );
}
