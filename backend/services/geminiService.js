import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

export const SUPPORTED_LANGUAGES = {
  en: { code: 'en', label: 'English', nativeName: 'English' },
  hi: { code: 'hi', label: 'Hindi', nativeName: 'हिन्दी' },
  mr: { code: 'mr', label: 'Marathi', nativeName: 'मराठी' },
};

export function normalizeLanguage(language) {
  const key = String(language || 'en').toLowerCase().trim();
  return SUPPORTED_LANGUAGES[key] ? key : 'en';
}

/**
 * Builds a concise description of the backend-calculated route to pass to Gemini
 * and to keep fallback instructions grounded strictly in verified station names.
 */
function buildRouteSummaryPayload(recoveryPlan) {
  const orderedStationNames = (recoveryPlan.timeline || []).map((node) => node.station.name);
  const currentLineName = recoveryPlan.recommendedLine?.name || recoveryPlan.currentLineId;
  const travelDirLabel =
    recoveryPlan.travelDirection === 'backward'
      ? `Backward (${recoveryPlan.recommendedLine?.terminals?.backward || 'start terminal'})`
      : `Forward (${recoveryPlan.recommendedLine?.terminals?.forward || 'end terminal'})`;

  return {
    destination: recoveryPlan.destinationStation.name,
    currentStation: recoveryPlan.currentStation.name,
    nextStation: recoveryPlan.nextStation ? recoveryPlan.nextStation.name : null,
    metroLineAndDirection: {
      currentLine: currentLineName,
      passengerTravelDirection: travelDirLabel,
      recommendedDirectionLabel: recoveryPlan.recommendedDirectionLabel,
    },
    calculatedReturnRoute: {
      status: recoveryPlan.status,
      hasMissedStop: recoveryPlan.hasMissedStop,
      stopsToRecover: recoveryPlan.stopsToRecover,
      oppositePlatformInstruction: recoveryPlan.oppositePlatformInstruction,
      legs: recoveryPlan.legs,
      orderedStations: orderedStationNames,
    },
  };
}

/**
 * Deterministic multilingual fallback guidance when GEMINI_API_KEY is missing
 * or if the Gemini API is temporarily unavailable.
 */
function buildFallbackGuidance(recoveryPlan, language, errorNotice = null) {
  const lang = normalizeLanguage(language);
  const {
    status,
    currentStation,
    destinationStation,
    nextStation,
    oppositePlatformInstruction,
    stopsToRecover,
    legs,
  } = recoveryPlan;

  const leg = legs[0];
  const leg2 = legs[1];

  const templates = {
    en: () => {
      if (status === 'ARRIVED') {
        return {
          greeting: `You have already reached ${destinationStation.name}.`,
          steps: [
            `Exit the train safely at ${currentStation.name}.`,
            'Follow the station exit signs toward the concourse and tap out at the gates.',
          ],
          commuterTip: 'Keep your ticket or metro card ready before approaching the exit gates.',
        };
      }
      if (status === 'APPROACHING') {
        return {
          greeting: `Good news — you have not missed ${destinationStation.name} yet.`,
          steps: [
            `Stay onboard your ${leg.lineName} train (${leg.directionLabel}).`,
            nextStation
              ? `Your next station is ${nextStation.name}, with ${stopsToRecover} ${stopsToRecover === 1 ? 'stop' : 'stops'} left to ${destinationStation.name}.`
              : `You have ${stopsToRecover} ${stopsToRecover === 1 ? 'stop' : 'stops'} left to ${destinationStation.name}.`,
            `Alight when the train arrives at ${destinationStation.name}.`,
          ],
          commuterTip: 'Watch the station display inside the coach for upcoming stops.',
        };
      }
      if (status === 'MISSED') {
        return {
          greeting: `Don't worry — you passed ${destinationStation.name} by ${stopsToRecover} ${stopsToRecover === 1 ? 'stop' : 'stops'}, and you can easily ride back.`,
          steps: [
            oppositePlatformInstruction,
            nextStation
              ? `Board ${leg.lineName} (${leg.directionLabel}). Your next station will be ${nextStation.name}.`
              : `Board ${leg.lineName} (${leg.directionLabel}).`,
            `Ride ${stopsToRecover} ${stopsToRecover === 1 ? 'stop' : 'stops'} back and exit at ${destinationStation.name}.`,
          ],
          commuterTip:
            'Stay inside the paid concourse while switching to the opposite-direction platform so you do not tap out early.',
        };
      }
      if (status === 'MISSED_INTERCHANGE') {
        return {
          greeting: `No worries — you passed ${leg.to} Interchange, and you can loop back in ${stopsToRecover} stops.`,
          steps: [
            oppositePlatformInstruction,
            nextStation
              ? `Ride ${leg.lineName} (${leg.directionLabel}) via ${nextStation.name} back to ${leg.to} (${leg.stops} ${leg.stops === 1 ? 'stop' : 'stops'}).`
              : `Ride ${leg.lineName} (${leg.directionLabel}) back to ${leg.to}.`,
            `Transfer at ${leg.to} to ${leg2.lineName} (${leg2.directionLabel}) for ${leg2.stops} ${leg2.stops === 1 ? 'stop' : 'stops'} to ${destinationStation.name}.`,
          ],
          commuterTip: 'Follow the interchange transfer signs inside Civil Court without exiting the ticket gates.',
        };
      }
      // INTERCHANGE_REQUIRED
      if (!leg2) {
        return {
          greeting: `Transfer lines at ${currentStation.name} to reach ${destinationStation.name}.`,
          steps: [
            `At ${currentStation.name}, move to the ${leg.lineName} platform (${leg.directionLabel}).`,
            nextStation
              ? `Board the train; your next station is ${nextStation.name}.`
              : `Board ${leg.lineName} (${leg.directionLabel}).`,
            `Ride ${leg.stops} ${leg.stops === 1 ? 'stop' : 'stops'} to ${destinationStation.name} and exit.`,
          ],
          commuterTip: 'Stay inside the paid interchange area when switching between Purple and Aqua lines.',
        };
      }
      return {
        greeting: `You are on track toward ${leg.to} Interchange for ${destinationStation.name}.`,
        steps: [
          nextStation
            ? `Stay on ${leg.lineName} (${leg.directionLabel}) past ${nextStation.name} to ${leg.to} (${leg.stops} ${leg.stops === 1 ? 'stop' : 'stops'}).`
            : `Stay on ${leg.lineName} (${leg.directionLabel}) to ${leg.to}.`,
          `Transfer at ${leg.to} to the ${leg2.lineName} platform (${leg2.directionLabel}).`,
          `Ride ${leg2.stops} ${leg2.stops === 1 ? 'stop' : 'stops'} to ${destinationStation.name}.`,
        ],
        commuterTip: 'Check the direction signboards at Civil Court before boarding the connecting line.',
      };
    },

    hi: () => {
      if (status === 'ARRIVED') {
        return {
          greeting: `आप पहले से ही अपने गंतव्य ${destinationStation.name} पर पहुँच चुके हैं।`,
          steps: [
            `${currentStation.name} स्टेशन पर सुरक्षित रूप से ट्रेन से उतरें।`,
            'बाहर निकलने के संकेतों का पालन करें और एग्ज़िट गेट से बाहर जाएं।',
          ],
          commuterTip: 'एग्ज़िट गेट के पास जाने से पहले अपना मेट्रो कार्ड या टिकट तैयार रखें।',
        };
      }
      if (status === 'APPROACHING') {
        return {
          greeting: `अच्छी खबर — आपका स्टेशन ${destinationStation.name} अभी छूटा नहीं है।`,
          steps: [
            `अपनी वर्तमान ${leg.lineName} ट्रेन (${leg.directionLabel}) में ही बने रहें।`,
            nextStation
              ? `अगला स्टेशन ${nextStation.name} है और ${destinationStation.name} तक ${stopsToRecover} स्टॉप बाकी हैं।`
              : `${destinationStation.name} तक ${stopsToRecover} स्टॉप बाकी हैं।`,
            `${destinationStation.name} आने पर उतर जाएं।`,
          ],
          commuterTip: 'आने वाले स्टेशनों की जानकारी के लिए कोच के अंदर लगे डिस्प्ले बोर्ड को देखें।',
        };
      }
      if (status === 'MISSED') {
        return {
          greeting: `चिंता न करें — आप ${destinationStation.name} से ${stopsToRecover} स्टॉप आगे निकल आए हैं और आसानी से वापस जा सकते हैं।`,
          steps: [
            `${currentStation.name} पर उतरें और पेड एरिया के अंदर रहते हुए विपरीत दिशा के प्लेटफॉर्म (${leg.lineName} · ${leg.directionLabel}) पर जाएं।`,
            nextStation
              ? `${leg.lineName} (${leg.directionLabel}) की ट्रेन लें। अगला स्टेशन ${nextStation.name} होगा।`
              : `${leg.lineName} (${leg.directionLabel}) की ट्रेन लें।`,
            `${stopsToRecover} स्टॉप वापस यात्रा करें और ${destinationStation.name} पर उतर जाएं।`,
          ],
          commuterTip: 'विपरीत प्लेटफॉर्म पर जाते समय टिकट गेट से बाहर न निकलें, पेड कॉनकोर्स के अंदर ही रहें।',
        };
      }
      if (status === 'MISSED_INTERCHANGE') {
        return {
          greeting: `चिंता न करें — आप ${leg.to} इंटरचेंज से आगे निकल आए हैं, लेकिन आसानी से वापस जाकर लाइन बदल सकते हैं।`,
          steps: [
            `${currentStation.name} पर उतरें और विपरीत प्लेटफॉर्म (${leg.lineName} · ${leg.directionLabel}) पर जाएं।`,
            nextStation
              ? `${nextStation.name} होते हुए ${leg.stops} स्टॉप वापस ${leg.to} इंटरचेंज तक जाएं।`
              : `${leg.stops} स्टॉप वापस ${leg.to} इंटरचेंज तक जाएं।`,
            `${leg.to} पर ${leg2.lineName} (${leg2.directionLabel}) के प्लेटफॉर्म पर बदलें और ${leg2.stops} स्टॉप बाद ${destinationStation.name} पर उतरें।`,
          ],
          commuterTip: 'Civil Court पर लाइन बदलते समय टिकट गेट से बाहर न जाएं।',
        };
      }
      if (!leg2) {
        return {
          greeting: `${destinationStation.name} पहुँचने के लिए ${currentStation.name} इंटरचेंज पर लाइन बदलें।`,
          steps: [
            `${currentStation.name} पर ${leg.lineName} प्लेटफॉर्म (${leg.directionLabel}) की ओर जाएं।`,
            nextStation
              ? `ट्रेन में चढ़ें; अगला स्टेशन ${nextStation.name} होगा।`
              : `${leg.lineName} (${leg.directionLabel}) की ट्रेन लें।`,
            `${leg.stops} स्टॉप यात्रा करके ${destinationStation.name} पर उतरें।`,
          ],
          commuterTip: 'लाइन बदलते समय स्टेशन के पेड इंटरचेंज कॉरिडोर के अंदर ही रहें।',
        };
      }
      return {
        greeting: `आप सही मार्ग पर हैं — ${destinationStation.name} के लिए ${leg.to} इंटरचेंज पर लाइन बदलें।`,
        steps: [
          nextStation
            ? `${leg.lineName} (${leg.directionLabel}) पर ${nextStation.name} होते हुए ${leg.stops} स्टॉप आगे ${leg.to} तक जाएं।`
            : `${leg.lineName} (${leg.directionLabel}) पर ${leg.to} तक जाएं।`,
          `${leg.to} पर उतरकर ${leg2.lineName} प्लेटफॉर्म (${leg2.directionLabel}) पर जाएं।`,
          `${leg2.stops} स्टॉप यात्रा करके ${destinationStation.name} पर उतरें।`,
        ],
        commuterTip: 'Civil Court पर दूसरी लाइन की ट्रेन पकड़ने से पहले दिशा बोर्ड ज़रूर देख लें।',
      };
    },

    mr: () => {
      if (status === 'ARRIVED') {
        return {
          greeting: `तुम्ही आधीच तुमच्या गंतव्यस्थानी (${destinationStation.name}) पोहोचला आहात.`,
          steps: [
            `${currentStation.name} स्थानकावर सुरक्षितपणे मेट्रोमधून उतरा.`,
            'बाहेर जाण्याच्या सूचनाफलकांनुसार कॉनकोर्सकडे जा आणि एक्झिट गेटमधून बाहेर पडा.',
          ],
          commuterTip: 'एक्झिट गेटकडे जाताना तुमचे मेट्रो कार्ड किंवा तिकीट हातात तयार ठेवा.',
        };
      }
      if (status === 'APPROACHING') {
        return {
          greeting: `चांगली बातमी — तुमचे ${destinationStation.name} स्थानक अजून सुटलेले नाही.`,
          steps: [
            `तुमच्या सध्याच्या ${leg.lineName} ट्रेनमध्येच (${leg.directionLabel}) थांबा.`,
            nextStation
              ? `पुढचे स्थानक ${nextStation.name} आहे आणि ${destinationStation.name} पर्यंत ${stopsToRecover} थांबे बाकी आहेत.`
              : `${destinationStation.name} पर्यंत ${stopsToRecover} थांबे बाकी आहेत.`,
            `${destinationStation.name} आल्यावर उतरा.`,
          ],
          commuterTip: 'पुढील स्थानकांची खात्री करण्यासाठी डब्यातील डिजिटल डिस्प्ले पहा.',
        };
      }
      if (status === 'MISSED') {
        return {
          greeting: `काळजी करू नका — तुम्ही ${destinationStation.name} च्या ${stopsToRecover} थांबे पुढे आला आहात आणि सहज परत जाऊ शकता.`,
          steps: [
            `${currentStation.name} येथे उतरा आणि पेड एरियाच्या आतच राहून विरुद्ध दिशेच्या प्लॅटफॉर्मवर (${leg.lineName} · ${leg.directionLabel}) जा.`,
            nextStation
              ? `${leg.lineName} (${leg.directionLabel}) ट्रेन पकडा. पुढचे स्थानक ${nextStation.name} असेल.`
              : `${leg.lineName} (${leg.directionLabel}) ट्रेन पकडा.`,
            `${stopsToRecover} थांबे परत प्रवास करून ${destinationStation.name} येथे उतरा.`,
          ],
          commuterTip: 'विरुद्ध प्लॅटफॉर्मवर जाताना तिकीट गेटमधून बाहेर पडू नका; पेड कॉनकोर्सच्या आतच राहा.',
        };
      }
      if (status === 'MISSED_INTERCHANGE') {
        return {
          greeting: `काळजी करू नका — तुम्ही ${leg.to} इंटरचेंजच्या पुढे आला आहात, पण सहज परत जाऊन मार्ग बदलू शकता.`,
          steps: [
            `${currentStation.name} येथे उतरा आणि विरुद्ध दिशेच्या प्लॅटफॉर्मवर (${leg.lineName} · ${leg.directionLabel}) जा.`,
            nextStation
              ? `${nextStation.name} मार्गे ${leg.stops} थांबे परत ${leg.to} इंटरचेंजपर्यंत प्रवास करा.`
              : `${leg.stops} थांबे परत ${leg.to} इंटरचेंजपर्यंत प्रवास करा.`,
            `${leg.to} येथे ${leg2.lineName} (${leg2.directionLabel}) प्लॅटफॉर्मवर जा आणि ${leg2.stops} थांब्यांनंतर ${destinationStation.name} येथे उतरा.`,
          ],
          commuterTip: 'Civil Court येथे मार्ग बदलताना तिकीट गेटच्या बाहेर न जाता इंटरचेंज दिशाफलक फॉलो करा.',
        };
      }
      if (!leg2) {
        return {
          greeting: `${destinationStation.name} ला जाण्यासाठी ${currentStation.name} इंटरचेंजवर मार्ग बदला.`,
          steps: [
            `${currentStation.name} येथे ${leg.lineName} प्लॅटफॉर्मकडे (${leg.directionLabel}) जा.`,
            nextStation
              ? `ट्रेनमध्ये बसा; पुढचे स्थानक ${nextStation.name} असेल.`
              : `${leg.lineName} (${leg.directionLabel}) ट्रेन पकडा.`,
            `${leg.stops} थांबे प्रवास करून ${destinationStation.name} येथे उतरा.`,
          ],
          commuterTip: 'Purple आणि Aqua मार्ग बदलताना पेड इंटरचेंज कॉरिडोरच्या आतच राहा.',
        };
      }
      return {
        greeting: `तुम्ही योग्य मार्गावर आहात — ${destinationStation.name} साठी ${leg.to} इंटरचेंजवर मार्ग बदला.`,
        steps: [
          nextStation
            ? `${leg.lineName} (${leg.directionLabel}) ने ${nextStation.name} मार्गे ${leg.stops} थांबे पुढे ${leg.to} पर्यंत जा.`
            : `${leg.lineName} (${leg.directionLabel}) ने ${leg.to} पर्यंत जा.`,
          `${leg.to} येथे उतरून ${leg2.lineName} प्लॅटफॉर्मकडे (${leg2.directionLabel}) जा.`,
          `${leg2.stops} थांबे प्रवास करून ${destinationStation.name} येथे उतरा.`,
        ],
        commuterTip: 'Civil Court येथे दुसरी ट्रेन पकडण्यापूर्वी प्लॅटफॉर्मवरील दिशाफलक तपासा.',
      };
    },
  };

  const content = templates[lang]();

  return {
    provider: 'smart-fallback',
    model: 'local-assistant',
    language: lang,
    isFallback: true,
    errorNotice,
    ...content,
  };
}

/**
 * Generates friendly, simple recovery instructions via the official @google/genai SDK
 * in English, Hindi, or Marathi, strictly grounded in the backend-calculated route.
 */
export async function generateRecoveryInstructions(recoveryPlan, language = 'en') {
  const lang = normalizeLanguage(language);
  const languageMeta = SUPPORTED_LANGUAGES[lang];
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return buildFallbackGuidance(
      recoveryPlan,
      lang,
      'GEMINI_API_KEY is not configured in backend/.env. Showing local fallback instructions.'
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const routePayload = buildRouteSummaryPayload(recoveryPlan);

  const prompt = `You are MetroSaathi AI, a friendly and reassuring Pune Metro commuter assistant.
Explain the passenger's recovery instructions in a simple, calm, and friendly manner in **${languageMeta.label} (${languageMeta.nativeName})**.

STRICT GROUNDING RULES:
1. Explain ONLY the route calculated by our backend below.
2. NEVER invent station names, train timings (minutes/schedules), platform numbers, or extra connections.
3. Use exact station names from the route data below (keep official station names recognizable even when writing in Hindi or Marathi).
4. Respond ONLY with valid JSON (no markdown fences) matching:
{
  "greeting": "One warm, simple sentence summarizing the situation in ${languageMeta.label}.",
  "steps": ["Simple step 1 in ${languageMeta.label}", "Simple step 2 in ${languageMeta.label}", "Simple step 3 in ${languageMeta.label}"],
  "commuterTip": "One helpful Pune Metro commuter tip in ${languageMeta.label} (such as staying inside the paid concourse when changing platforms)."
}

VERIFIED BACKEND ROUTE DATA:
- Passenger's Destination: ${routePayload.destination}
- Current Station: ${routePayload.currentStation}
- Next Station on Recovery/Current Path: ${routePayload.nextStation || 'None (already at destination)'}
- Metro Line & Direction: ${JSON.stringify(routePayload.metroLineAndDirection)}
- Calculated Return/Recovery Route: ${JSON.stringify(routePayload.calculatedReturnRoute)}`;

  try {
    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      return buildFallbackGuidance(
        recoveryPlan,
        lang,
        'Gemini returned an empty response. Showing local fallback instructions.'
      );
    }

    const parsed = JSON.parse(rawText);
    if (!parsed.greeting || !Array.isArray(parsed.steps) || parsed.steps.length === 0) {
      return buildFallbackGuidance(
        recoveryPlan,
        lang,
        'Gemini response format was unexpected. Showing local fallback instructions.'
      );
    }

    return {
      provider: 'gemini',
      model: DEFAULT_MODEL,
      language: lang,
      isFallback: false,
      errorNotice: null,
      greeting: String(parsed.greeting),
      steps: parsed.steps.map(String),
      commuterTip: parsed.commuterTip
        ? String(parsed.commuterTip)
        : buildFallbackGuidance(recoveryPlan, lang).commuterTip,
    };
  } catch (error) {
    console.warn('[GeminiService] Gemini API unavailable, using fallback:', error.message);
    return buildFallbackGuidance(
      recoveryPlan,
      lang,
      'Gemini AI is temporarily unavailable. Showing verified offline recovery instructions.'
    );
  }
}
