import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Notice, Screen } from '../../components/ui';
import { Waveform } from '../../components/Waveform';
import { isVoiceAvailable, startVoiceCapture, stopVoiceCapture } from '../../services/speech';
import { colors, radius, space, type as typography } from '../../theme/tokens';

type Status = 'idle' | 'listening' | 'stopped';

const EXAMPLE = 'Remind me to spread the clothes in five minutes';

export default function VoiceCaptureScreen() {
  const [status, setStatus] = useState<Status>('idle');
  const [transcript, setTranscript] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const voiceAvailable = isVoiceAvailable();

  useEffect(() => {
    return () => stopVoiceCapture();
  }, []);

  function openConfirmation(text: string) {
    const cleaned = text.trim();
    stopVoiceCapture();
    if (cleaned.length === 0) {
      setStatus('idle');
      setMessage('I did not catch that. Try again, or type it instead.');
      return;
    }
    router.replace({ pathname: '/confirm', params: { text: cleaned, source: 'voice' } });
  }

  async function startListening() {
    setMessage(null);
    setTranscript('');
    setStatus('listening');
    const started = await startVoiceCapture({
      onPartial: (text) => setTranscript(text),
      onFinal: (text) => {
        setTranscript(text);
        openConfirmation(text);
      },
      onError: (reason) => {
        setStatus('stopped');
        setMessage(reason);
      },
      onEnd: () => {
        setStatus((current) => (current === 'listening' ? 'stopped' : current));
      },
    });
    if (!started) setStatus('idle');
  }

  function toggle() {
    if (status === 'listening') {
      stopVoiceCapture();
      setStatus('stopped');
      if (transcript.trim().length > 0) openConfirmation(transcript);
      return;
    }
    void startListening();
  }

  const listening = status === 'listening';

  return (
    <Screen>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close voice capture" onPress={() => router.back()} style={styles.close}>
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Talk with MEMORA</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Type instead" onPress={() => router.replace('/capture/text')} style={styles.typeLink}>
          <Text style={styles.typeLinkText}>Type</Text>
        </Pressable>
      </View>

      <View style={styles.stage}>
        <Text style={styles.prompt}>
          {listening ? 'Listening…' : 'Tell MEMORA what to remember'}
        </Text>
        <Text style={styles.hint}>Speak naturally. Include a time if you want a reminder, for example “in five minutes”.</Text>

        <View style={styles.waveWrap}>
          <Waveform active={listening} />
        </View>

        <View style={styles.transcriptBox} accessibilityLiveRegion="polite">
          <Text style={[styles.transcript, !transcript && styles.transcriptPlaceholder]} numberOfLines={5}>
            {transcript || `e.g. “${EXAMPLE}”`}
          </Text>
        </View>

        {!voiceAvailable ? (
          <Notice tone="info">
            Voice needs the MEMORA development build on your Android device. Expo Go cannot use the speech engine. Typing works everywhere.
          </Notice>
        ) : null}
        {message ? <Notice tone="warning">{message}</Notice> : null}
      </View>

      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Stop listening' : 'Start listening'}
          accessibilityState={{ disabled: !voiceAvailable }}
          disabled={!voiceAvailable}
          onPress={toggle}
          style={({ pressed }) => [
            styles.orb,
            listening && styles.orbActive,
            !voiceAvailable && styles.orbDisabled,
            pressed && voiceAvailable && styles.orbPressed,
          ]}
        >
          <Ionicons name={listening ? 'stop' : 'mic'} size={34} color="#15110E" />
        </Pressable>
        <Text style={styles.orbLabel}>{listening ? 'Tap to finish' : 'Tap to speak'}</Text>
        <Button
          label="Type instead"
          variant="ghost"
          onPress={() => router.replace('/capture/text')}
          style={styles.typeButton}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.sm,
  },
  close: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  topTitle: {
    ...typography.heading,
    color: colors.text,
  },
  typeLink: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  typeLinkText: {
    color: colors.accentStrong,
    fontWeight: '600',
    fontSize: 15,
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    gap: space.lg,
  },
  prompt: {
    ...typography.display,
    color: colors.text,
    textAlign: 'center',
  },
  hint: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: space.md,
  },
  waveWrap: {
    marginVertical: space.lg,
  },
  transcriptBox: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    minHeight: 96,
    justifyContent: 'center',
  },
  transcript: {
    ...typography.heading,
    color: colors.text,
    textAlign: 'center',
  },
  transcriptPlaceholder: {
    color: colors.textFaint,
    fontWeight: '400',
  },
  controls: {
    alignItems: 'center',
    gap: space.sm,
    paddingBottom: space.lg,
  },
  orb: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOpacity: 0.7,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  orbActive: {
    backgroundColor: colors.accentStrong,
    shadowOpacity: 1,
    shadowRadius: 34,
  },
  orbDisabled: {
    backgroundColor: colors.surfaceRaised,
    shadowOpacity: 0,
  },
  orbPressed: {
    transform: [{ scale: 0.96 }],
  },
  orbLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  typeButton: {
    marginTop: space.sm,
  },
});
