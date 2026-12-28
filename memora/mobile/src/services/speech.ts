import type { ExpoSpeechRecognitionModule as SpeechModuleType } from 'expo-speech-recognition';

/**
 * Voice capture wrapper. The speech module is native, so it is loaded lazily and guarded:
 * in builds without it (such as Expo Go) the app falls back to typed capture instead of crashing.
 */
type SpeechModule = { ExpoSpeechRecognitionModule: typeof SpeechModuleType };

let loaded: SpeechModule | null | undefined;

function loadSpeech(): SpeechModule | null {
  if (loaded !== undefined) return loaded;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('expo-speech-recognition') as SpeechModule;
  } catch {
    loaded = null;
  }
  return loaded;
}

export function isVoiceAvailable(): boolean {
  return loadSpeech() !== null;
}

export interface VoiceCallbacks {
  onPartial: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (message: string) => void;
  onEnd: () => void;
}

type Subscription = { remove: () => void };
let subscriptions: Subscription[] = [];

function releaseSubscriptions(): void {
  for (const subscription of subscriptions) subscription.remove();
  subscriptions = [];
}

export const VOICE_UNAVAILABLE_MESSAGE =
  'Voice needs the MEMORA development build. You can type your instruction instead.';

export async function startVoiceCapture(callbacks: VoiceCallbacks): Promise<boolean> {
  const speech = loadSpeech();
  if (!speech) {
    callbacks.onError(VOICE_UNAVAILABLE_MESSAGE);
    return false;
  }
  const module = speech.ExpoSpeechRecognitionModule;

  try {
    const permission = await module.requestPermissionsAsync();
    if (!permission.granted) {
      callbacks.onError('Microphone access is off. Allow it in Android settings, or type instead.');
      return false;
    }
  } catch {
    callbacks.onError('Could not check microphone permission. You can type instead.');
    return false;
  }

  releaseSubscriptions();
  subscriptions = [
    module.addListener('result', (event) => {
      const transcript = event.results[0]?.transcript ?? '';
      if (event.isFinal) {
        callbacks.onFinal(transcript.trim());
      } else {
        callbacks.onPartial(transcript);
      }
    }),
    module.addListener('error', (event) => {
      releaseSubscriptions();
      callbacks.onError(`Voice capture stopped (${event.error}). You can type instead.`);
    }),
    module.addListener('end', () => {
      releaseSubscriptions();
      callbacks.onEnd();
    }),
  ];

  try {
    module.start({ lang: 'en-US', interimResults: true, continuous: false });
    return true;
  } catch {
    releaseSubscriptions();
    callbacks.onError('The microphone could not start. You can type instead.');
    return false;
  }
}

export function stopVoiceCapture(): void {
  const speech = loadSpeech();
  if (speech) {
    try {
      speech.ExpoSpeechRecognitionModule.stop();
    } catch {
      // Already stopped.
    }
  }
  releaseSubscriptions();
}
