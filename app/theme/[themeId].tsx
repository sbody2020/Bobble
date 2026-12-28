import { Href, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProLockSheet } from '@/src/components/brain-map/pro-lock-sheet';
import { CaptureHeader } from '@/src/components/capture/capture-header';
import { PrimaryButton } from '@/src/components/onboarding/primary-button';
import { TaskFormSheet, type TaskFormValues } from '@/src/components/tasks/task-form-sheet';
import { ScreenLoading } from '@/src/components/ui/screen-loading';
import { formatBobbleDateLabel } from '@/src/features/bobbles/format';
import { findTheme } from '@/src/features/mind-map/build-theme-map';
import { useThemeBrainMap } from '@/src/hooks/mind-map';
import { useTasks, useUpdateTask } from '@/src/hooks/tasks';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { useNightForeground } from '@/src/hooks/use-night-foreground';
import { useIsPro } from '@/src/hooks/use-subscription';
import { Typography } from '@/src/theme/fonts';

function dueLabel(dueAt?: string | null) {
  if (!dueAt) return 'No date';
  const date = new Date(dueAt);
  if (Number.isNaN(date.getTime())) return 'No date';
  return `${date.toLocaleDateString(undefined, { weekday: 'short' })} · ${date.toLocaleTimeString(
    [],
    { hour: 'numeric', minute: '2-digit' }
  )}`;
}

export default function ThemeScreen() {
  const insets = useSafeAreaInsets();
  const colors = useBobbleColors();
  const night = useNightForeground();
  const isPro = useIsPro();
  const { themeId } = useLocalSearchParams<{ themeId: string }>();
  const { map, isLoading } = useThemeBrainMap();
  const { data: tasks = [] } = useTasks('all');
  const updateTask = useUpdateTask();
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const theme = themeId ? findTheme(map, themeId) : null;
  const editingTask = useMemo(
    () => tasks.find((task) => task._id === editingTaskId) ?? null,
    [editingTaskId, tasks]
  );

  const openTask = (taskId?: string) => {
    if (!taskId) return;
    setEditingTaskId(taskId);
  };

  const handleSaveTask = (values: TaskFormValues) => {
    if (!editingTaskId) return;
    updateTask.mutate(
      { id: editingTaskId, body: values },
      { onSuccess: () => setEditingTaskId(null) }
    );
  };

  if (!isPro) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <CaptureHeader title="Brain Map" onBack={() => router.back()} safeTop={false} />
        <ProLockSheet
          visible
          reason="theme"
          themeTitle={theme?.title}
          onClose={() => router.back()}
        />
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
        <ScreenLoading label="Opening theme…" />
      </View>
    );
  }

  if (!theme) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        <CaptureHeader title="Theme" onBack={() => router.back()} safeTop={false} />
        <Text style={[styles.empty, { color: night.textSecondary ?? colors.textSecondary }]}>
          This theme is no longer on your map.
        </Text>
      </View>
    );
  }

  const openTasks = theme.tasks.filter((task) => !task.done);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.headerRow}>
        <View style={styles.headerGrow}>
          <CaptureHeader title={theme.title} onBack={() => router.back()} safeTop={false} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit theme"
          onPress={() =>
            router.push({ pathname: '/theme/edit', params: { themeId: theme.id } } as Href)
          }
          style={({ pressed }) => [
            styles.editButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.editText, { color: colors.primary }]}>Edit</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.kicker, { color: colors.primary }]}>Theme</Text>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{theme.summary}</Text>
          <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
            {theme.openCount} open {theme.openCount === 1 ? 'task' : 'tasks'} from {theme.bobbles.length}{' '}
            {theme.bobbles.length === 1 ? 'Bobble' : 'Bobbles'}.
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.kicker, { color: colors.primary }]}>Next step</Text>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{theme.nextStep}</Text>
          {theme.nextTaskId ? (
            <PrimaryButton label="Open task" onPress={() => openTask(theme.nextTaskId)} />
          ) : null}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.kicker, { color: colors.primary }]}>Open tasks</Text>
          {openTasks.length ? (
            openTasks.map((task) => (
              <Pressable key={task.id} onPress={() => openTask(task.id)} style={styles.row}>
                <View style={[styles.check, { borderColor: colors.primary }]} />
                <View style={styles.rowCopy}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>{task.title}</Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    {dueLabel(task.dueAt)}
                  </Text>
                </View>
              </Pressable>
            ))
          ) : (
            <Text style={[styles.cardSub, { color: colors.textSecondary }]}>No open tasks here.</Text>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text style={[styles.kicker, { color: colors.primary }]}>Connected Bobbles</Text>
          {theme.bobbles.length ? (
            theme.bobbles.map((bobble) => (
              <Pressable
                key={bobble.id}
                onPress={() =>
                  router.push({ pathname: '/bobble/[id]', params: { id: bobble.id } } as Href)
                }
                style={styles.row}
              >
                <View style={styles.rowCopy}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>{bobble.title}</Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    {formatBobbleDateLabel(bobble.createdAt)} ·{' '}
                    {Math.max(1, Math.round(bobble.durationSec / 60) || 1)} min
                  </Text>
                </View>
              </Pressable>
            ))
          ) : (
            <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
              No Bobbles in this theme yet.
            </Text>
          )}
        </View>

        {theme.connectedThemeIds.length ? (
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            <Text style={[styles.kicker, { color: colors.primary }]}>Also connected</Text>
            {theme.connectedThemeIds.map((connectedId) => {
              const connected = findTheme(map, connectedId);
              if (!connected) return null;
              return (
                <Pressable
                  key={connected.id}
                  onPress={() =>
                    router.push({
                      pathname: '/theme/[themeId]',
                      params: { themeId: connected.id },
                    } as Href)
                  }
                  style={styles.row}
                >
                  <Text style={[styles.rowTitle, { color: colors.text }]}>{connected.title}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      <TaskFormSheet
        visible={editingTask !== null}
        mode="edit"
        initial={
          editingTask
            ? {
                title: editingTask.title,
                notes: editingTask.notes,
                dueAt: editingTask.dueAt ?? null,
              }
            : undefined
        }
        submitting={updateTask.isPending}
        onClose={() => setEditingTaskId(null)}
        onSubmit={handleSaveTask}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerGrow: {
    flex: 1,
  },
  editButton: {
    minHeight: 38,
    justifyContent: 'center',
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  editText: {
    ...Typography.button,
    fontSize: 14,
    lineHeight: 18,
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
  kicker: {
    ...Typography.caption,
    fontSize: 13,
    lineHeight: 18,
  },
  cardTitle: {
    ...Typography.heading,
    fontSize: 18,
    lineHeight: 24,
  },
  cardSub: {
    ...Typography.body,
    fontSize: 14,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  check: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
  },
  rowCopy: {
    flex: 1,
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
  empty: {
    ...Typography.body,
    textAlign: 'center',
    marginTop: 40,
  },
  pressed: {
    opacity: 0.72,
  },
});
