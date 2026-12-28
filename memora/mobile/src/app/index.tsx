import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Body, Card, CategoryTag, Chip, EmptyState, Notice, Screen, SectionLabel } from '../components/ui';
import { CATEGORIES, type Category } from '../core/types';
import { formatAge, formatDueLabel } from '../core/format';
import { useMemoryStore } from '../state/MemoryProvider';
import { colors, radius, space, type as typography } from '../theme/tokens';

type Filter = 'All' | 'Reminders' | Category;
const FILTERS: Filter[] = ['All', 'Reminders', ...CATEGORIES.filter((category) => category !== 'Note'), 'Note'];

export default function HomeScreen() {
  const { memories, actions } = useMemoryStore();
  const [filter, setFilter] = useState<Filter>('All');
  const now = new Date();

  const pending = actions.filter((action) => action.status === 'pending');
  const upcoming = pending
    .filter((action) => action.dueAt !== null && Date.parse(action.dueAt) >= now.getTime())
    .sort((a, b) => Date.parse(a.dueAt ?? '') - Date.parse(b.dueAt ?? ''));
  const overdue = pending.filter((action) => action.dueAt !== null && Date.parse(action.dueAt) < now.getTime());
  const nextReminder = upcoming[0] ?? null;

  const recents = useMemo(() => {
    return memories
      .filter((memory) => {
        if (filter === 'All') return true;
        if (filter === 'Reminders') return memory.actionId !== null;
        return memory.category === filter;
      })
      .slice(0, 6);
  }, [memories, filter]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandDot} />
            <Text style={styles.brandText}>MEMORA</Text>
          </View>
          <View style={styles.headerActions}>
            <IconButton name="search-outline" label="Search memories" onPress={() => router.push('/search')} />
            <IconButton name="time-outline" label="Memory history" onPress={() => router.push('/history')} />
            <IconButton name="settings-outline" label="Settings and privacy" onPress={() => router.push('/settings')} />
          </View>
        </View>

        <Text style={styles.greeting}>What can I help you remember?</Text>

        {overdue.length > 0 ? (
          <Notice tone="warning">
            {overdue.length === 1 ? '1 reminder is overdue.' : `${overdue.length} reminders are overdue.`} Open history to
            complete or move them.
          </Notice>
        ) : null}

        <View style={styles.heroRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Talk with MEMORA"
            onPress={() => router.push('/capture/voice')}
            style={({ pressed }) => [styles.heroCard, pressed && styles.pressed]}
          >
            <View style={styles.heroIcon}>
              <Ionicons name="mic" size={26} color="#15110E" />
            </View>
            <Text style={styles.heroTitle}>Talk{'\n'}With MEMORA</Text>
          </Pressable>

          <Card style={styles.nextCard}>
            <Text style={styles.nextLabel}>Next reminder</Text>
            {nextReminder ? (
              <>
                <Text style={styles.nextTitle} numberOfLines={3}>
                  {nextReminder.title}
                </Text>
                <Text style={styles.nextWhen}>{formatDueLabel(nextReminder.dueAt, now)}</Text>
              </>
            ) : (
              <Body muted>No upcoming reminders.</Body>
            )}
          </Card>
        </View>

        <Card style={styles.quickCard}>
          <QuickRow icon="create-outline" title="Type an instruction" subtitle="Write it down instead" onPress={() => router.push('/capture/text')} />
          <View style={styles.divider} />
          <QuickRow icon="search-outline" title="Search memories" subtitle="Only returns what you saved" onPress={() => router.push('/search')} />
          <View style={styles.divider} />
          <QuickRow icon="time-outline" title="Memory history" subtitle="Everything captured, newest first" onPress={() => router.push('/history')} />
        </Card>

        <SectionLabel>Recents</SectionLabel>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {FILTERS.map((item) => (
            <Chip key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />
          ))}
        </ScrollView>

        {recents.length === 0 ? (
          <EmptyState
            title="Nothing captured yet"
            body="Tap Talk With MEMORA or type an instruction. Try: Remind me to spread the clothes in five minutes."
          />
        ) : (
          <View style={styles.recentList}>
            {recents.map((memory) => {
              const action = actions.find((item) => item.id === memory.actionId) ?? null;
              return (
                <Pressable
                  key={memory.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Memory: ${memory.text}`}
                  onPress={() => router.push('/history')}
                  style={({ pressed }) => [styles.recentItem, pressed && styles.pressed]}
                >
                  <View style={styles.recentTop}>
                    <CategoryTag category={memory.category} />
                    <Text style={styles.recentAge}>{formatAge(memory.createdAt, now)}</Text>
                  </View>
                  <Text style={styles.recentText} numberOfLines={2}>
                    {action ? action.title : memory.text}
                  </Text>
                  {action ? (
                    <Text style={[styles.recentMeta, action.status === 'done' && styles.doneMeta]}>
                      {action.status === 'done' ? 'Done' : formatDueLabel(action.dueAt, now)}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function IconButton({ name, label, onPress }: { name: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.iconButton} hitSlop={8}>
      <Ionicons name={name} size={20} color={colors.textMuted} />
    </Pressable>
  );
}

function QuickRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.quickRow, pressed && styles.pressed]}>
      <View style={styles.quickIcon}>
        <Ionicons name={icon} size={18} color={colors.accentStrong} />
      </View>
      <View style={styles.quickText}>
        <Text style={styles.quickTitle}>{title}</Text>
        <Text style={styles.quickSubtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: space.xxl,
    gap: space.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: space.sm,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  brandDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
    shadowColor: colors.accent,
    shadowOpacity: 0.9,
    shadowRadius: 6,
  },
  brandText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: space.xs,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  greeting: {
    ...typography.display,
    color: colors.text,
    marginTop: space.md,
  },
  heroRow: {
    flexDirection: 'row',
    gap: space.md,
  },
  heroCard: {
    flex: 1,
    minHeight: 168,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    padding: space.lg,
    justifyContent: 'space-between',
    shadowColor: colors.accent,
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    color: '#15110E',
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
  },
  nextCard: {
    flex: 1,
    minHeight: 168,
    justifyContent: 'space-between',
  },
  nextLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  nextTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 22,
    marginTop: space.sm,
  },
  nextWhen: {
    ...typography.caption,
    color: colors.accentStrong,
    marginTop: space.md,
  },
  quickCard: {
    padding: space.xs,
  },
  quickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    flex: 1,
  },
  quickTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  quickSubtitle: {
    color: colors.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginHorizontal: space.md,
  },
  chips: {
    gap: space.sm,
    paddingRight: space.lg,
  },
  recentList: {
    gap: space.sm,
  },
  recentItem: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    gap: space.sm,
  },
  recentTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recentAge: {
    ...typography.caption,
    color: colors.textFaint,
  },
  recentText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 21,
  },
  recentMeta: {
    ...typography.caption,
    color: colors.accentStrong,
  },
  doneMeta: {
    color: colors.success,
  },
  pressed: {
    opacity: 0.85,
  },
});
