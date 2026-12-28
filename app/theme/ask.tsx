import { Href, router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProLockSheet } from '@/src/components/brain-map/pro-lock-sheet';
import { CaptureHeader } from '@/src/components/capture/capture-header';
import { searchThemeBrainMap } from '@/src/features/mind-map/build-theme-map';
import { useThemeBrainMap } from '@/src/hooks/mind-map';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { useIsPro } from '@/src/hooks/use-subscription';
import { Typography } from '@/src/theme/fonts';

export default function AskMapScreen() {
  const insets = useSafeAreaInsets();
  const colors = useBobbleColors();
  const isPro = useIsPro();
  const { map } = useThemeBrainMap();
  const [query, setQuery] = useState('');
  const results = useMemo(() => searchThemeBrainMap(map, query), [map, query]);
  const suggestions = map.loops.slice(0, 3).map((loop) => loop.title);

  if (!isPro) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
        <CaptureHeader title="Ask the map" onBack={() => router.back()} safeTop={false} />
        <ProLockSheet visible reason="ask" onClose={() => router.back()} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <CaptureHeader title="Ask the map" onBack={() => router.back()} safeTop={false} />
      <View style={[styles.searchCard, { backgroundColor: colors.surface }]}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Ask about a theme, Bobble, or task"
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, { color: colors.text }]}
          autoFocus
        />
      </View>
      {suggestions.length ? (
        <View style={styles.chips}>
          {suggestions.map((suggestion) => (
            <Pressable
              key={suggestion}
              onPress={() => setQuery(suggestion)}
              style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text style={[styles.chipText, { color: colors.primary }]}>{suggestion}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <ScrollView contentContainerStyle={styles.results} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.kicker, { color: colors.primary }]}>
            {query.trim() ? `Matches for ${query.trim()}` : 'Start typing to search your map'}
          </Text>
          {results.map((result) => (
            <Pressable
              key={result.id}
              onPress={() => {
                if (result.bobbleId) {
                  router.push({ pathname: '/bobble/[id]', params: { id: result.bobbleId } } as Href);
                  return;
                }
                if (result.themeId) {
                  router.push({
                    pathname: '/theme/[themeId]',
                    params: { themeId: result.themeId },
                  } as Href);
                }
              }}
              style={styles.row}
            >
              <Text style={[styles.rowTitle, { color: colors.text }]}>{result.title}</Text>
              <Text style={[styles.rowSub, { color: colors.textSecondary }]}>{result.subtitle}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 16,
    gap: 12,
  },
  searchCard: {
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  input: {
    ...Typography.input,
    fontSize: 16,
    lineHeight: 22,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    minHeight: 36,
    justifyContent: 'center',
  },
  chipText: {
    ...Typography.button,
    fontSize: 13,
    lineHeight: 18,
  },
  results: {
    paddingBottom: 24,
  },
  card: {
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  kicker: {
    ...Typography.caption,
    fontSize: 13,
    lineHeight: 18,
  },
  row: {
    paddingVertical: 8,
    gap: 2,
  },
  rowTitle: {
    ...Typography.heading,
    fontSize: 15,
    lineHeight: 20,
  },
  rowSub: {
    ...Typography.body,
    fontSize: 13,
    lineHeight: 18,
  },
});
