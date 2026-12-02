import { CheckCircle2, Flag, MapPin, Repeat, Route } from 'lucide-react';

const LINE_LABELS = {
  purple: 'Purple Line',
  aqua: 'Aqua Line',
};

/**
 * Renders the visual step-by-step route timeline from Current Station to Destination.
 */
export default function RouteTimeline({ result }) {
  const { timeline = [], legs = [], nextStation } = result;

  const getNodeIcon = (role) => {
    if (role === 'current') return <MapPin size={16} />;
    if (role === 'destination') return <Flag size={16} />;
    if (role === 'interchange') return <Repeat size={16} />;
    if (role === 'arrived') return <CheckCircle2 size={16} />;
    return <span className="msr-dot-inner" />;
  };

  return (
    <section className="msr-card msr-timeline-card" aria-label="Recovery Route Timeline">
      <div className="msr-section-header">
        <div className="msr-section-title-group">
          <span className="msr-icon-box msr-icon-box-blue">
            <Route size={18} />
          </span>
          <div>
            <h3 className="msr-section-title">Visual Route Timeline</h3>
            <p className="msr-section-subtitle">
              Verified Pune Metro progression from your current stop to your destination
            </p>
          </div>
        </div>
      </div>

      {legs.length > 0 && (
        <div className="msr-legs-strip">
          {legs.map((leg, index) => (
            <div key={`${leg.lineId}-${index}`} className={`msr-leg-pill msr-line-${leg.lineId}`}>
              <span className="msr-leg-dot" />
              <span>
                <strong>{leg.lineName}</strong> · {leg.directionLabel} ({leg.stops}{' '}
                {leg.stops === 1 ? 'stop' : 'stops'})
              </span>
            </div>
          ))}
        </div>
      )}

      <ol className="msr-timeline">
        {timeline.map((node, index) => {
          const isLast = index === timeline.length - 1;
          const isNextStop =
            nextStation &&
            node.station.id === nextStation.id &&
            node.role !== 'current' &&
            index === 1;

          return (
            <li
              key={node.id}
              className={`msr-timeline-item msr-role-${node.role} msr-line-accent-${node.lineId}`}
            >
              <div className="msr-timeline-rail">
                <span className={`msr-timeline-marker msr-marker-${node.role}`}>
                  {getNodeIcon(node.role)}
                </span>
                {!isLast && <span className="msr-timeline-connector" aria-hidden="true" />}
              </div>

              <div className="msr-timeline-content">
                <div className="msr-timeline-top">
                  <div className="msr-station-heading">
                    <span className="msr-station-name">{node.station.name}</span>
                    {isNextStop && <span className="msr-next-pill">Next Stop</span>}
                  </div>
                  <div className="msr-node-badges">
                    <span className={`msr-line-tag msr-tag-${node.lineId}`}>
                      {LINE_LABELS[node.lineId] || node.lineId}
                    </span>
                    <span className={`msr-role-tag msr-rtag-${node.role}`}>{node.badge}</span>
                  </div>
                </div>
                <p className="msr-timeline-instruction">{node.instruction}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
