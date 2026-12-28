import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Chip, CategoryTag, Field, Notice, Screen, SectionLabel } from '../components/ui';
import { formatDueLabel, localTimeToIso } from '../core/format';
import { interpretInstruction } from '../core/interpret';
import { CATEGORIES, type Category } from '../core/types';
import { useMemoryStore } from '../state/MemoryProvider';
import { colors, radius, space, type as typography } from '../theme/tokens';

function minutesFromNow(minutes: number, now: Date): string {
  return new Date(now.getTime() + minutes * 60_000).toISOString();
}

function tomorrowAt(hour: number, now: Date): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hour, 0).toISOString();
}

export default function ConfirmScreen() {
  const params = useLocalSearchParams<{ text?: string; source?: string }>();
  const text = typeof params.text === 'string' ? params.text : '';
  const source = params.source === 'voice' ? 'voice' : 'text';
  const { saveCapture } = useMemoryStore();

  const [now] = useState(() => new Date());
  const interpretation = useMemo(() => interpretInstruction(text, now), [text, now]);

  const [action, setAction] = useState(interpretation.action);
  const [category, setCategory] = useState<Category>(interpretation.category);
  const [dueAt, setDueAt] = useState<string | null>(interpretation.dueAt);
  const [manualTime, setManualTime] = useState('');
  const [manualDay, setManualDay] = useState<0 | 1>(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isReminder = interpretation.isReminder;
  const canSaveWithTime = isReminder && dueAt !== null;
  const hasTime = dueAt !== null;

  function applyManualTime() {
    const iso = localTimeToIso(manualDay, manualTime, now);
    if (!iso) {
      setError('Use 24-hour time such as 14:30.');
      return;
    }
    setError(null);
    setDueAt(iso);
  }

  async function save() {
    setError(null);
    setSaving(true);
    const result = await saveCapture({
      interpretation,
      source,
      confirmedAction: isReminder ? action : '',
      confirmedDueAt: isReminder ? dueAt : null,
      confirmedCategory: category,
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    router.replace('/');
  }

  if (text.trim().length === 0) {
    return (
      <Screen>
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.close}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </Pressable>
        </View>
        <Notice tone="warning">Nothing was captured. Go back and try again.</Notice>
      </Screen>
    );
  }

  const saveLabel = !isReminder ? 'Save note' : canSaveWithTime ? 'Save reminder' : 'Save without a time';

  return (
    <Screen>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.close}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Confirm</Text>
        <View style={styles.close} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.lead}>Check what MEMORA understood. Nothing is saved until you confirm.</Text>

        <Card>
          <Text style={styles.cardLabel}>{source === 'voice' ? 'You said' : 'You wrote'}</Text>
          <Text style={styles.original}>“{interpretation.originalText}”</Text>
        </Card>

        {isReminder ? (
          <>
            <SectionLabel>Action</SectionLabel>
            <Field
              accessibilityLabel="Action"
              value={action}
              onChangeText={setAction}
              placeholder="What needs doing?"
              maxLength={200}
              multiline
            />

            <SectionLabel>When</SectionLabel>
            <Card>
              <View style={styles.whenRow}>
                <Ionicons name="alarm-outline" size={20} color={colors.accentStrong} />
                <Text style={[styles.whenText, !hasTime && styles.whenMissing]}>{formatDueLabel(dueAt, now)}</Text>
                {hasTime ? (
                  <Pressable accessibilityRole="button" accessibilityLabel="Clear time" onPress={() => setDueAt(null)}>
                    <Text style={styles.clear}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.presets}>
                <Chip label="+5 min" onPress={() => setDueAt(minutesFromNow(5, now))} />
                <Chip label="+15 min" onPress={() => setDueAt(minutesFromNow(15, now))} />
                <Chip label="+1 hour" onPress={() => setDueAt(minutesFromNow(60, now))} />
                <Chip label="Tomorrow 9:00 AM" onPress={() => setDueAt(tomorrowAt(9, now))} />
              </View>

              <View style={styles.manual}>
                <View style={styles.manualInput}>
                  <Field
                    accessibilityLabel="Time in 24-hour format"
                    placeholder="HH:MM"
                    value={manualTime}
                    onChangeText={setManualTime}
                    keyboardType="numbers-and-punctuation"
                    maxLength={5}
                  />
                </View>
                <View style={styles.dayToggle}>
                  <Chip label="Today" selected={manualDay === 0} onPress={() => setManualDay(0)} />
                  <Chip label="Tomorrow" selected={manualDay === 1} onPress={() => setManualDay(1)} />
                </View>
                <Button label="Set" variant="secondary" onPress={applyManualTime} disabled={manualTime.trim().length === 0} style={styles.setButton} />
              </View>
            </Card>
          </>
        ) : (
          <Card>
            <Text style={styles.cardLabel}>Saved as a note</Text>
            <Text style={styles.noteHint}>No reminder will be scheduled for this.</Text>
          </Card>
        )}

        <SectionLabel>Category</SectionLabel>
        <View style={styles.categories}>
          {CATEGORIES.map((item) => (
            <Pressable key={item} accessibilityRole="button" accessibilityLabel={`Category ${item}`} onPress={() => setCategory(item)}>
              <View style={[styles.categoryOption, category === item && styles.categoryOptionSelected]}>
                <CategoryTag category={item} />
              </View>
            </Pressable>
          ))}
        </View>

        {interpretation.entities.length > 0 ? (
          <>
            <SectionLabel>Key details</SectionLabel>
            <View style={styles.entities}>
              {interpretation.entities.map((entity) => (
                <View key={entity} style={styles.entity}>
                  <Text style={styles.entityText}>{entity}</Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        {interpretation.notes.map((note) => (
          <Notice key={note} tone={note.startsWith('Safety') ? 'warning' : 'info'}>
            {note}
          </Notice>
        ))}

        {error ? <Notice tone="danger">{error}</Notice> : null}
      </ScrollView>

      <View style={styles.footer}>
        <Button label={saveLabel} onPress={save} disabled={saving || (isReminder && action.trim().length === 0)} />
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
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
    paddingTop: space.lg,
    paddingBottom: space.xl,
    gap: space.md,
  },
  lead: {
    ...typography.body,
    color: colors.textMuted,
  },
  cardLabel: {
    ...typography.label,
    color: colors.textFaint,
  },
  original: {
    ...typography.heading,
    color: colors.text,
    marginTop: space.sm,
  },
  whenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  whenText: {
    flex: 1,
    ...typography.heading,
    color: colors.text,
  },
  whenMissing: {
    color: colors.warning,
  },
  clear: {
    color: colors.textMuted,
    fontSize: 14,
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    marginTop: space.lg,
  },
  manual: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    gap: space.sm,
    marginTop: space.lg,
  },
  manualInput: {
    width: 110,
  },
  dayToggle: {
    flexDirection: 'row',
    gap: space.sm,
  },
  setButton: {
    minHeight: 44,
    paddingHorizontal: space.lg,
  },
  noteHint: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: space.sm,
  },
  categories: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  categoryOption: {
    borderRadius: radius.pill,
    padding: 2,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  categoryOptionSelected: {
    borderColor: colors.accent,
  },
  entities: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  entity: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
  },
  entityText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  footer: {
    gap: space.sm,
    paddingBottom: space.lg,
    paddingTop: space.sm,
  },
});
