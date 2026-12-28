import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Chip, Screen } from '../../components/ui';
import { colors, radius, space, type as typography } from '../../theme/tokens';

const MAX_LENGTH = 2000;
const EXAMPLES = [
  'Remind me to spread the clothes in five minutes',
  'Remind me to take my pills tomorrow at 8pm',
  'My sister said the Python interview moved to Friday',
];

export default function TextCaptureScreen() {
  const params = useLocalSearchParams<{ text?: string }>();
  const initial = typeof params.text === 'string' ? params.text : '';
  const [text, setText] = useState(initial);
  const trimmed = text.trim();

  function review() {
    if (trimmed.length === 0) return;
    router.push({ pathname: '/confirm', params: { text: trimmed, source: 'text' } });
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={() => router.back()} style={styles.close}>
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Type an instruction</Text>
        <View style={styles.close} />
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Text style={styles.lead}>Write it the way you would say it. MEMORA will show what it understood before saving.</Text>

        <View style={styles.editor}>
          <TextInput
            accessibilityLabel="Instruction or note"
            multiline
            autoFocus={initial.length === 0}
            value={text}
            onChangeText={setText}
            maxLength={MAX_LENGTH}
            placeholder="Remind me to…"
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            textAlignVertical="top"
          />
          <Text style={styles.counter}>
            {text.length}/{MAX_LENGTH}
          </Text>
        </View>

        <Text style={styles.examplesLabel}>Examples</Text>
        <View style={styles.examples}>
          {EXAMPLES.map((example) => (
            <Chip key={example} label={example} onPress={() => setText(example)} />
          ))}
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Button label="Review" onPress={review} disabled={trimmed.length === 0} />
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
  content: {
    paddingTop: space.xl,
    gap: space.lg,
    paddingBottom: space.xl,
  },
  lead: {
    ...typography.body,
    color: colors.textMuted,
  },
  editor: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    minHeight: 180,
  },
  input: {
    color: colors.text,
    fontSize: 18,
    lineHeight: 26,
    minHeight: 140,
  },
  counter: {
    ...typography.caption,
    color: colors.textFaint,
    textAlign: 'right',
    marginTop: space.sm,
  },
  examplesLabel: {
    ...typography.label,
    color: colors.textFaint,
  },
  examples: {
    gap: space.sm,
    alignItems: 'flex-start',
  },
  footer: {
    paddingBottom: space.lg,
  },
});
