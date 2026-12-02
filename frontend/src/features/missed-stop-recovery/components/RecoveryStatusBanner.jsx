import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Flag,
  MapPin,
  Repeat,
  TrainFront,
} from 'lucide-react';

const STATUS_CONFIG = {
  MISSED: {
    badge: 'Missed Stop Detected',
    toneClass: 'msr-status-missed',
    passedLabel: 'Yes — Passed Stop',
    Icon: AlertTriangle,
  },
  MISSED_INTERCHANGE: {
    badge: 'Missed Interchange',
    toneClass: 'msr-status-missed',
    passedLabel: 'Yes — Passed Interchange',
    Icon: AlertTriangle,
  },
  APPROACHING: {
    badge: 'Approaching Destination',
    toneClass: 'msr-status-ontrack',
    passedLabel: 'No — Still Approaching',
    Icon: TrainFront,
  },
  INTERCHANGE_REQUIRED: {
    badge: 'Interchange Needed',
    toneClass: 'msr-status-interchange',
    passedLabel: 'No — Transfer Ahead',
    Icon: Repeat,
  },
  ARRIVED: {
    badge: 'Destination Reached',
    toneClass: 'msr-status-arrived',
    passedLabel: 'Reached Destination',
    Icon: CheckCircle2,
  },
};

/**
 * Displays whether the passenger passed their destination,
 * next station, opposite-direction platform instructions, and destination.
 */
export default function RecoveryStatusBanner({ result }) {
  const config = STATUS_CONFIG[result.status] || STATUS_CONFIG.MISSED;
  const StatusIcon = config.Icon;

  return (
    <section
      className={`msr-card msr-status-card ${config.toneClass}`}
      aria-live="polite"
      aria-label="Recovery Status"
    >
      <div className="msr-status-top">
        <div className="msr-status-pill">
          <StatusIcon size={16} />
          <span>{config.badge}</span>
        </div>

        <div className="msr-station-pair">
          <span className="msr-chip msr-chip-blue">
            <MapPin size={13} />
            Current: <strong>{result.currentStation.name}</strong>
          </span>
          <ArrowRight size={15} className="msr-pair-arrow" />
          <span className="msr-chip msr-chip-purple">
            <Flag size={13} />
            Destination: <strong>{result.destinationStation.name}</strong>
          </span>
        </div>
      </div>

      <h2 className="msr-status-headline">{result.headline}</h2>
      <p className="msr-status-summary">{result.summary}</p>

      {/* Platform / Opposite-Direction Instruction Callout */}
      {(result.oppositePlatformInstruction || result.platformInstruction) && (
        <div
          className={`msr-platform-callout ${
            result.hasMissedStop ? 'is-opposite' : 'is-standard'
          }`}
        >
          <Compass size={18} className="msr-platform-icon" />
          <div>
            <span className="msr-platform-title">
              {result.hasMissedStop
                ? 'Opposite-Direction Platform Instruction'
                : 'Platform & Boarding Instruction'}
            </span>
            <p className="msr-platform-text">
              {result.oppositePlatformInstruction || result.platformInstruction}
            </p>
          </div>
        </div>
      )}

      <div className="msr-metrics-grid">
        <div className="msr-metric-box">
          <span className="msr-metric-label">Destination Passed?</span>
          <span className="msr-metric-value">{config.passedLabel}</span>
        </div>

        <div className="msr-metric-box">
          <span className="msr-metric-label">Next Station</span>
          <span className="msr-metric-value msr-metric-next">
            {result.nextStation ? result.nextStation.name : 'Exit Here'}
          </span>
        </div>

        <div className="msr-metric-box">
          <span className="msr-metric-label">Stops Remaining</span>
          <span className="msr-metric-value">
            {result.stopsToRecover} {result.stopsToRecover === 1 ? 'stop' : 'stops'}
          </span>
        </div>

        <div className="msr-metric-box">
          <span className="msr-metric-label">Target Destination</span>
          <span className="msr-metric-value msr-metric-dest">
            {result.destinationStation.name}
          </span>
        </div>
      </div>
    </section>
  );
}
