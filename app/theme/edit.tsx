import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProLockSheet } from '@/src/components/brain-map/pro-lock-sheet';
import { CaptureHeader } from '@/src/components/capture/capture-header';
import { PrimaryButton } from '@/src/components/onboarding/primary-button';
import { findTheme } from '@/src/features/mind-map/build-theme-map';
import { bobbleItemKey, taskItemKey } from '@/src/features/mind-map/theme-overrides';
import { useSaveThemeOverrides, useThemeBrainMap } from '@/src/hooks/mind-map';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { useIsPro } from '@/src/hooks/use-subscription';
import { Typography } from '@/src/theme/fonts';
import { toast } from '@/src/utils/toast';

export default function EditThemeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useBobbleColors();
  const isPro = useIsPro();
  const { themeId } = useLocalSearchParams<{ themeId: string }>();
  const { map, overrides } = useThemeBrainMap();
  const saveOverrides = useSaveThemeOverrides();
  const theme = themeId ? findTheme(map, themeId) : null;
  const otherThemes = useMemo(
    () => [...map.themes, ...map.extraThemes].filter((item) => item.id !== themeId),
    [map.extraThemes, map.themes, themeId]
  );
  const [name, setName] = useState(theme?.title ?? '');

  useEffect(() => {
    if (theme?.title) setName(theme.title);
  }, [theme?.title]);
  const splitCandidate = theme?.bobbles[0] ?? null;
  const moveCandidate = theme?.tasks.find((task) => !task.done) ?? theme?.tasks[0] ?? null;
  const mergeTarget = otherThemes[0] ?? null;

  if (!isPro) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
        <CaptureHeader title="Edit theme" onBack={() => router.back()} safeTop={false} />
        <ProLockSheet visible reason="edit" onClose={() => router.back()} />
      </View>
    );
  }

  if (!theme) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
        <CaptureHeader title="Edit theme" onBack={() => router.back()} safeTop={false} />
      </View>
    );
  }

  const save = (next = overrides, nextName = name) => {
    const trimmed = nextName.trim() || theme.title;
    saveOverrides.mutate(
      {
        ...next,
        names: { ...next.names, [theme.id]: trimmed },
      },
      {
        onSuccess: () => {
          toast.success('Theme saved');
          router.back();
        },
        onError: () => toast.error('Could not save theme'),
      }
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <CaptureHeader title="Edit theme" onBack={() => router.back()} safeTop={false} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Theme name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            style={[styles.input, { color: colors.text }]}
          />
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {mergeTarget ? (
            <Pressable
              onPress={() =>
                save({
                  ...overrides,
                  merges: { ...overrides.merges, [mergeTarget.id]: theme.id },
                })
              }
              style={styles.row}
            >
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Merge {mergeTarget.title} into {theme.title}
              </Text>
            </Pressable>
          ) : null}
          {splitCandidate ? (
            <Pressable
              onPress={() => {
                const newId = `split-${splitCandidate.id}`;
                save({
                  ...overrides,
                  customThemes: [
                    ...overrides.customThemes.filter((item) => item.id !== newId),
                    { id: newId, title: splitCandidate.title },
                  ],
                  itemThemes: {
                    ...overrides.itemThemes,
                    [bobbleItemKey(splitCandidate.id)]: newId,
                  },
                  names: { ...overrides.names, [newId]: splitCandidate.title },
                });
              }}
              style={styles.row}
            >
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Split {splitCandidate.title} into its own theme
              </Text>
            </Pressable>
          ) : null}
          {moveCandidate && mergeTarget ? (
            <Pressable
              onPress={() =>
                save({
                  ...overrides,
                  itemThemes: {
                    ...overrides.itemThemes,
                    [taskItemKey(moveCandidate.id)]: mergeTarget.id,
                  },
                })
              }
              style={styles.row}
            >
              <Text style={[styles.rowTitle, { color: colors.text }]}>
                Move {moveCandidate.title} to {mergeTarget.title}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Text style={[styles.note, { color: colors.textSecondary }]}>
          Bobble grouped these. You can correct it.
        </Text>
        <PrimaryButton
          label="Save theme"
          onPress={() => save()}
          loading={saveOverrides.isPending}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 16,
  },
  content: {
    gap: 12,
    paddingBottom: 24,
  },
  card: {
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  label: {
    ...Typography.caption,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    ...Typography.input,
    fontSize: 16,
    lineHeight: 22,
  },
  row: {
    paddingVertical: 10,
  },
  rowTitle: {
    ...Typography.heading,
    fontSize: 15,
    lineHeight: 20,
  },
  note: {
    ...Typography.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
