import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ShieldCheck, TrainFront } from 'lucide-react';
import { VERIFIED_METRO_LINES, VERIFIED_STATIONS } from '../../data/verifiedPuneMetro';
import { SAMPLE_SCENARIOS } from '../../data/sampleScenarios';
import {
  fetchMetroStations,
  requestJourneyRecovery,
  requestRecoveryExplanation,
} from './api/recoveryApi';
import {
  analyzeGpsReadings,
  formatGeolocationError,
} from './utils/geoDetection';
import StationSelectorForm from './components/StationSelectorForm';
import RecoveryStatusBanner from './components/RecoveryStatusBanner';
import RouteTimeline from './components/RouteTimeline';
import GeminiAssistantCard from './components/GeminiAssistantCard';
import './MissedStopRecovery.css';

/**
 * Self-contained Missed Stop Recovery feature for MetroSaathi.
 * Uses verified Pune Metro station order, route-graph interchange logic,
 * optional multi-reading GPS station detection, and Gemini AI explanations.
 */
export default function MissedStopRecovery() {
  const [lines, setLines] = useState(VERIFIED_METRO_LINES);
  const [stations, setStations] = useState(VERIFIED_STATIONS);
  const [sampleScenarios, setSampleScenarios] = useState(SAMPLE_SCENARIOS);

  const [destinationStationId, setDestinationStationId] = useState('shivaji-nagar');
  const [currentStationId, setCurrentStationId] = useState('mandai');
  const [currentLineId, setCurrentLineId] = useState('purple');
  const [travelDirection, setTravelDirection] = useState('forward');
  const [language, setLanguage] = useState('en');

  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExplaining, setIsExplaining] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Optional GPS detection state
  const [gpsReadings, setGpsReadings] = useState([]);
  const [gpsState, setGpsState] = useState({
    isScanning: false,
    errorMessage: '',
    manuallyCorrected: false,
  });

  const watchIdRef = useRef(null);
  const followUpTimerRef = useRef(null);
  const readingsRef = useRef([]);
  const manuallyCorrectedRef = useRef(false);

  const stopGpsWatchers = () => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (followUpTimerRef.current !== null) {
      clearTimeout(followUpTimerRef.current);
      followUpTimerRef.current = null;
    }
    setGpsState((prev) => ({ ...prev, isScanning: false }));
  };

  useEffect(() => {
    let active = true;
    fetchMetroStations()
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.lines) && data.lines.length > 0) {
          setLines(data.lines);
        }
        if (Array.isArray(data.stations) && data.stations.length > 0) {
          setStations(data.stations);
        }
        if (Array.isArray(data.sampleScenarios) && data.sampleScenarios.length > 0) {
          setSampleScenarios(data.sampleScenarios);
        }
      })
      .catch(() => {
        // Keep local verified Pune Metro dataset if server isn't reachable yet
      });

    return () => {
      active = false;
      stopGpsWatchers();
    };
  }, []);

  const gpsAnalysis = useMemo(
    () =>
      analyzeGpsReadings(gpsReadings, stations, {
        selectedDirection: travelDirection,
        preferredLineId: currentLineId,
      }),
    [gpsReadings, stations, travelDirection, currentLineId]
  );

  const applyStationSelection = (stationId, preferredLine = null) => {
    setCurrentStationId(stationId);
    const station = stations.find((s) => s.id === stationId);
    if (!station) return;
    if (preferredLine && station.lineIds.includes(preferredLine)) {
      setCurrentLineId(preferredLine);
    } else if (!station.lineIds.includes(currentLineId)) {
      setCurrentLineId(station.primaryLine);
    }
  };

  const handleManualCurrentStationChange = (stationId) => {
    stopGpsWatchers();
    if (readingsRef.current.length > 0) {
      manuallyCorrectedRef.current = true;
      setGpsState((prev) => ({ ...prev, manuallyCorrected: true }));
    }
    applyStationSelection(stationId);
  };

  const runRecovery = async (params) => {
    setIsLoading(true);
    setErrorMessage('');

    try {
      const recoveryData = await requestJourneyRecovery({
        ...params,
        language: params.language || language,
      });
      setResult(recoveryData);
    } catch (error) {
      setErrorMessage(
        error.message ||
          'Could not connect to the MetroSaathi backend. Make sure the Node.js server is running on port 5000.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const processIncomingPosition = (position) => {
    const newReading = {
      lat: position.coords.latitude,
      lng: position.coords.longitude,
      accuracy: position.coords.accuracy,
      timestamp: position.timestamp || Date.now(),
    };

    const nextReadings = [...readingsRef.current, newReading];
    readingsRef.current = nextReadings;
    setGpsReadings(nextReadings);

    const analysis = analyzeGpsReadings(nextReadings, stations, {
      selectedDirection: travelDirection,
      preferredLineId: currentLineId,
    });

    // Update detected station in dropdown (still manually editable anytime)
    if (!analysis.isOutsideCorridor && !manuallyCorrectedRef.current && analysis.detectedStation) {
      const lineToUse = analysis.inferredLineId || analysis.detectedStation.primaryLine;
      applyStationSelection(analysis.detectedStation.id, lineToUse);
    }

    // Never auto-declare missed stop on 1 reading; wait for >= 2 confirmed readings + direction
    if (nextReadings.length >= 2) {
      let nextDirection = travelDirection;
      if (analysis.inferredDirection === 'forward' || analysis.inferredDirection === 'backward') {
        nextDirection = analysis.inferredDirection;
        setTravelDirection(nextDirection);
      }

      stopGpsWatchers();

      if (
        analysis.canAutoAssessMissedStop &&
        !manuallyCorrectedRef.current &&
        analysis.detectedStation &&
        destinationStationId
      ) {
        runRecovery({
          currentStationId: analysis.detectedStation.id,
          destinationStationId,
          travelDirection: nextDirection,
          currentLineId: analysis.inferredLineId || analysis.detectedStation.primaryLine,
          language,
        });
      }
    }
  };

  const handleStartGpsDetection = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState({
        isScanning: false,
        errorMessage:
          'Browser geolocation is not available. Your manual station selection is retained.',
        manuallyCorrected: false,
      });
      return;
    }

    stopGpsWatchers();
    readingsRef.current = [];
    manuallyCorrectedRef.current = false;
    setGpsReadings([]);
    setGpsState({
      isScanning: true,
      errorMessage: '',
      manuallyCorrected: false,
    });

    const handleGeoError = (err) => {
      stopGpsWatchers();
      setGpsState((prev) => ({
        ...prev,
        isScanning: false,
        errorMessage: formatGeolocationError(err),
      }));
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      processIncomingPosition,
      handleGeoError,
      {
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: 0,
      }
    );

    // If stationary and watchPosition emits only once, capture a 2nd reading after 2 seconds
    followUpTimerRef.current = setTimeout(() => {
      if (readingsRef.current.length === 1 && watchIdRef.current !== null) {
        navigator.geolocation.getCurrentPosition(
          processIncomingPosition,
          handleGeoError,
          {
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: 0,
          }
        );
      }
    }, 2000);
  };

  const handleCaptureSecondGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setGpsState((prev) => ({ ...prev, isScanning: true, errorMessage: '' }));

    navigator.geolocation.getCurrentPosition(
      processIncomingPosition,
      (err) => {
        setGpsState((prev) => ({
          ...prev,
          isScanning: false,
          errorMessage: formatGeolocationError(err),
        }));
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 0,
      }
    );
  };

  const handleRecoverSubmit = () => {
    const station = stations.find((s) => s.id === currentStationId);
    const activeLine =
      station && station.lineIds.includes(currentLineId)
        ? currentLineId
        : station?.primaryLine;

    runRecovery({
      currentStationId,
      destinationStationId,
      travelDirection,
      currentLineId: activeLine,
      language,
    });
  };

  const handleLanguageChange = async (nextLang) => {
    setLanguage(nextLang);
    if (!result) return;

    setIsExplaining(true);
    try {
      const explanationPayload = await requestRecoveryExplanation({
        currentStationId: result.currentStation.id,
        destinationStationId: result.destinationStation.id,
        travelDirection: result.travelDirection,
        currentLineId: result.currentLineId,
        language: nextLang,
      });
      setResult((prev) =>
        prev
          ? {
              ...prev,
              aiGuidance: explanationPayload.aiGuidance,
            }
          : prev
      );
    } catch (error) {
      setErrorMessage(error.message || 'Unable to update Gemini explanation language.');
    } finally {
      setIsExplaining(false);
    }
  };

  const handleSwapStations = () => {
    const nextCurrent = destinationStationId;
    const nextDest = currentStationId;
    setDestinationStationId(nextDest);
    handleManualCurrentStationChange(nextCurrent);
  };

  const handleApplyPreset = (preset) => {
    stopGpsWatchers();
    readingsRef.current = [];
    manuallyCorrectedRef.current = false;
    setGpsReadings([]);
    setGpsState({ isScanning: false, errorMessage: '', manuallyCorrected: false });

    setDestinationStationId(preset.destinationStationId);
    setCurrentStationId(preset.currentStationId);
    setCurrentLineId(preset.currentLineId || 'purple');
    setTravelDirection(preset.travelDirection);
    runRecovery({ ...preset, language });
  };

  return (
    <div className="msr-page">
      <div className="msr-container">
        {/* Top Feature Header */}
        <header className="msr-header">
          <div className="msr-brand-pill">
            <TrainFront size={15} />
            <span>MetroSaathi · Pune Metro Companion</span>
          </div>
          <h1 className="msr-title">Missed Stop Recovery</h1>
          <p className="msr-description">
            Missed your Pune Metro station or interchange? Select your destination and current
            station manually or via optional GPS to check your stop status, view platform
            instructions, and get Gemini AI guidance in English, Hindi, or Marathi.
          </p>
          <div className="msr-verified-note">
            <ShieldCheck size={14} />
            <span>
              Verified Pune Metro Corridors: Purple Line (14 stations) &amp; Aqua Line (16
              stations) · Civil Court Interchange
            </span>
          </div>
        </header>

        {/* Station Selector Form */}
        <StationSelectorForm
          lines={lines}
          stations={stations}
          sampleScenarios={sampleScenarios}
          destinationStationId={destinationStationId}
          currentStationId={currentStationId}
          currentLineId={currentLineId}
          travelDirection={travelDirection}
          onChangeDestination={setDestinationStationId}
          onChangeCurrent={handleManualCurrentStationChange}
          onChangeCurrentLine={setCurrentLineId}
          onChangeDirection={setTravelDirection}
          onSwapStations={handleSwapStations}
          onApplyPreset={handleApplyPreset}
          onSubmit={handleRecoverSubmit}
          isLoading={isLoading}
          gpsState={gpsState}
          gpsAnalysis={gpsAnalysis}
          onStartGps={handleStartGpsDetection}
          onCaptureSecondGps={handleCaptureSecondGps}
          onStopGps={stopGpsWatchers}
          onSelectGpsCandidate={handleManualCurrentStationChange}
        />

        {/* Error Alert */}
        {errorMessage && (
          <div className="msr-error-banner" role="alert">
            <AlertCircle size={18} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Prompt State before first recovery */}
        {!result && !isLoading && !errorMessage && (
          <div className="msr-empty-state">
            <div className="msr-empty-icon">
              <TrainFront size={26} />
            </div>
            <h3>Ready to check your journey</h3>
            <p>
              Choose your <strong>Destination Station</strong> and <strong>Current Station</strong>{' '}
              above (or detect via GPS), then click <strong>Recover My Journey</strong>.
            </p>
          </div>
        )}

        {/* Results Section: Status + Route Timeline + Gemini AI Assistant */}
        {result && (
          <div className="msr-results-stack">
            <RecoveryStatusBanner result={result} />

            <div className="msr-results-grid">
              <RouteTimeline result={result} />
              <GeminiAssistantCard
                aiGuidance={result.aiGuidance}
                language={language}
                onChangeLanguage={handleLanguageChange}
                isExplaining={isExplaining}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
