import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Card, CategoryTag, Chip, Field, Screen } from '../components/ui';
import { formatAge, formatDueLabel } from '../core/format';
import { searchMemories } from '../core/search';
import { useMemoryStore } from '../state/MemoryProvider';
import { colors, space, type as typography } from '../theme/tokens';

const EXAMPLES = ['What did I capture yesterday?', 'What was I supposed to do?', 'What did I promise?'];

export default function SearchScreen() {
  const { memories, actions } = useMemoryStore();
  const [query, setQuery] = useState('');
  const now = new Date();
  const outcome = searchMemories(query, { memories, actions }, now);

  const showNoMatch = query.trim().length > 0 && outcome.hits.length === 0;

  return (
    <Screen>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Search memories</Text>
        <View style={styles.back} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.textFaint} />
        <Field
          accessibilityLabel="Search your memories"
          placeholder="Ask about something you captured"
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          autoCorrect={false}
          style={styles.searchInput}
        />
      </View>

      <View style={styles.examples}>
        {EXAMPLES.map((example) => (
          <Chip key={example} label={example} onPress={() => setQuery(example)} />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.results} showsVerticalScrollIndicator={false}>
        <Text style={styles.description}>{outcome.description}</Text>

        {showNoMatch ? (
          <Text style={styles.noMatch}>
            No stored memory matches. MEMORA only returns what you have saved, so it will not guess.
          </Text>
        ) : null}

        {outcome.hits.map((hit) => (
          <Card key={hit.memory.id}>
            <View style={styles.hitTop}>
              <CategoryTag category={hit.memory.category} />
              <Text style={styles.age}>{formatAge(hit.memory.createdAt, now)}</Text>
            </View>
            <Text style={styles.hitText}>“{hit.memory.text}”</Text>
            {hit.action ? (
              <Text style={styles.hitAction}>
                {hit.action.title} · {hit.action.status === 'done' ? 'Done' : formatDueLabel(hit.action.dueAt, now)}
              </Text>
            ) : null}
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.lg,
    backgroundColor: colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
  },
  searchInput: {
    flex: 1,
    borderWidth: 0,
    backgroundColor: 'transparent',
    paddingHorizontal: 0,
    paddingVertical: space.md,
  },
  examples: {
    gap: space.sm,
    marginTop: space.md,
    alignItems: 'flex-start',
  },
  results: {
    gap: space.md,
    paddingTop: space.lg,
    paddingBottom: space.xxl,
  },
  description: {
    ...typography.caption,
    color: colors.textFaint,
  },
  noMatch: {
    ...typography.body,
    color: colors.textMuted,
  },
  hitTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  age: {
    ...typography.caption,
    color: colors.textFaint,
  },
  hitText: {
    ...typography.body,
    color: colors.text,
    marginTop: space.md,
  },
  hitAction: {
    ...typography.caption,
    color: colors.accentStrong,
    marginTop: space.sm,
  },
});
