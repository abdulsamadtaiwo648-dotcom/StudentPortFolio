import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, CategoryTag, Chip, EmptyState, Screen } from '../components/ui';
import { formatAge, formatDueLabel } from '../core/format';
import { SNOOZE_MINUTES } from '../services/reminders';
import { useMemoryStore } from '../state/MemoryProvider';
import { colors, space, type as typography } from '../theme/tokens';

type Filter = 'All' | 'Pending' | 'Done';

export default function HistoryScreen() {
  const { memories, actions, completeReminder, snoozeReminder, deleteEntry } = useMemoryStore();
  const [filter, setFilter] = useState<Filter>('All');
  const now = new Date();

  const rows = memories
    .map((memory) => ({ memory, action: actions.find((item) => item.id === memory.actionId) ?? null }))
    .filter(({ action }) => {
      if (filter === 'All') return true;
      if (!action) return false;
      return filter === 'Pending' ? action.status === 'pending' : action.status === 'done';
    });

  function confirmDelete(memoryId: string, text: string) {
    Alert.alert('Delete this memory?', text, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteEntry(memoryId) },
    ]);
  }

  return (
    <Screen>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>History</Text>
        <View style={styles.back} />
      </View>

      <View style={styles.filters}>
        {(['All', 'Pending', 'Done'] as Filter[]).map((item) => (
          <Chip key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {rows.length === 0 ? (
          <EmptyState
            title={memories.length === 0 ? 'Your memory is empty' : 'Nothing in this view'}
            body={memories.length === 0 ? 'Captured instructions and notes appear here.' : 'Change the filter to see other items.'}
          />
        ) : null}

        {rows.map(({ memory, action }) => (
          <Card key={memory.id} accent={action?.status === 'pending' && action.dueAt !== null && Date.parse(action.dueAt) < now.getTime()}>
            <View style={styles.rowTop}>
              <CategoryTag category={memory.category} />
              <Text style={styles.age}>{formatAge(memory.createdAt, now)}</Text>
            </View>

            <Text style={styles.original}>“{memory.text}”</Text>

            {action ? (
              <View style={styles.actionBox}>
                <Text style={[styles.actionTitle, action.status === 'done' && styles.actionDone]}>{action.title}</Text>
                <Text style={[styles.actionWhen, action.status === 'done' && styles.actionDone]}>
                  {action.status === 'done' ? 'Done' : formatDueLabel(action.dueAt, now)}
                </Text>
                {action.hazard ? (
                  <Text style={styles.hazard}>MEMORA reminds you only. Keep direct supervision.</Text>
                ) : null}
                {action.status === 'pending' ? (
                  <View style={styles.actions}>
                    <Button label="Done" onPress={() => completeReminder(action.id)} style={styles.smallButton} />
                    <Button
                      label={`Snooze ${SNOOZE_MINUTES} min`}
                      variant="secondary"
                      onPress={() => snoozeReminder(action.id, SNOOZE_MINUTES)}
                      style={styles.smallButton}
                    />
                  </View>
                ) : null}
              </View>
            ) : null}

            <Pressable accessibilityRole="button" accessibilityLabel="Delete memory" onPress={() => confirmDelete(memory.id, memory.text)} style={styles.deleteRow}>
              <Text style={styles.deleteText}>Delete</Text>
            </Pressable>
          </Card>
        ))}
      </ScrollView>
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
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  filters: {
    flexDirection: 'row',
    gap: space.sm,
    marginVertical: space.lg,
  },
  list: {
    gap: space.md,
    paddingBottom: space.xxl,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  age: {
    ...typography.caption,
    color: colors.textFaint,
  },
  original: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: space.md,
  },
  actionBox: {
    marginTop: space.md,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: space.xs,
  },
  actionTitle: {
    ...typography.heading,
    color: colors.text,
  },
  actionWhen: {
    ...typography.caption,
    color: colors.accentStrong,
  },
  actionDone: {
    color: colors.textFaint,
    textDecorationLine: 'line-through',
  },
  hazard: {
    ...typography.caption,
    color: colors.warning,
    marginTop: space.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: space.sm,
    marginTop: space.md,
  },
  smallButton: {
    minHeight: 42,
    paddingHorizontal: space.lg,
    flexGrow: 1,
  },
  deleteRow: {
    alignSelf: 'flex-end',
    marginTop: space.md,
    paddingVertical: space.xs,
  },
  deleteText: {
    color: colors.textFaint,
    fontSize: 13,
  },
});
