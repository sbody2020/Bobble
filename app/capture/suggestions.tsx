import { Image } from 'expo-image';
import { Href, router } from 'expo-router';
import { Check, Pencil } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bobblesApi, tasksApi } from '@/src/api';
import {
  removeTaskFromCalendar,
  syncTaskToCalendar,
  syncTasksToCalendar,
} from '@/src/services/calendar-sync';
import { CaptureHeader } from '@/src/components/capture/capture-header';
import { GeneratedTaskRow } from '@/src/components/capture/generated-task-row';
import { RecordingPlaybackBar } from '@/src/components/capture/recording-playback-bar';
import { PrimaryButton } from '@/src/components/onboarding/primary-button';
import { TaskFormSheet, TaskFormValues } from '@/src/components/tasks/task-form-sheet';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { useNightForeground } from '@/src/hooks/use-night-foreground';
import { useCaptureStore } from '@/src/store/capture-store';
import { getApiErrorMessage, logApiError } from '@/src/utils/api-error';
import { formatSuggestedDueLabel } from '@/src/utils/suggested-tasks';
import { toast } from '@/src/utils/toast';
import { Typography } from '@/src/theme/fonts';

const TASKS_MASCOT = require('@/src/assets/images/bobble-tasks-ready.png');
const CARD_TEXT = '#17164B';
const CARD_TEXT_SECONDARY = '#6B7280';

type SuggestionTask = {
  id: string;
  title: string;
  notes?: string;
  dueAt?: string | null;
  selected: boolean;
  /** Set after tasks are persisted via the API. */
  persistedId?: string;
};

export default function SuggestionsScreen() {
  const colors = useBobbleColors();
  const night = useNightForeground();
  const insets = useSafeAreaInsets();
  const pendingSave = useCaptureStore((state) => state.pendingBobbleSave);
  const recordingUri = useCaptureStore((state) => state.recordingUri);
  const recordingDurationSeconds = useCaptureStore((state) => state.recordingDurationSeconds);
  const clearRecording = useCaptureStore((state) => state.clearRecording);
  const textColor = night.text ?? colors.text;
  const secondaryColor = night.textSecondary ?? colors.textSecondary;

  const [tasks, setTasks] = useState<SuggestionTask[]>(() => {
    const pending = useCaptureStore.getState().pendingBobbleSave;
    if (pending?.tasksGenerated && pending.tasks.length > 0) {
      return pending.tasks.map((task, index) => ({
        id: task.id ?? `generated-${index}`,
        persistedId: task.id,
        title: task.title,
        dueAt: task.dueAt,
        selected: true,
      }));
    }

    const suggestions = pending?.suggestedTasks ?? [];
    return suggestions.map((task, index) => ({
      id: `suggestion-${index}`,
      title: task.title,
      dueAt: task.dueAt,
      selected: true,
    }));
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const generateInFlightRef = useRef(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [tasksGenerated, setTasksGenerated] = useState(() =>
    Boolean(useCaptureStore.getState().pendingBobbleSave?.tasksGenerated)
  );

  const editingTask = tasks.find((task) => task.id === editingId);
  // Memoized because the sheet resets its fields whenever `initial` changes.
  const editingValues = useMemo(
    () =>
      editingTask && {
        title: editingTask.title,
        notes: editingTask.notes,
        dueAt: editingTask.dueAt ?? null,
      },
    [editingTask]
  );

  const selectedCount = tasks.filter((task) => task.selected).length;
  const hasSuggestions = tasks.length > 0;
  const title = pendingSave?.title ?? 'Your Bobble';
  const summaryIntro =
    pendingSave?.summaryIntro?.trim() || 'Here is what I captured from your note.';
  const showSummaryCard = Boolean(title || summaryIntro);

  const syncTasksToStore = useCallback((nextTasks: SuggestionTask[]) => {
    const current = useCaptureStore.getState().pendingBobbleSave;
    if (!current) return;

    useCaptureStore.getState().setPendingBobbleSave({
      ...current,
      tasks: nextTasks
        .filter((task) => task.persistedId)
        .map((task) => ({
          id: task.persistedId,
          title: task.title.trim(),
          dueAt: task.dueAt ?? null,
        })),
    });
  }, []);

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((task) => (task.id === id ? { ...task, selected: !task.selected } : task))
    );
  }, []);

  const handleUpdateTask = useCallback(
    async (values: TaskFormValues) => {
      const task = tasks.find((entry) => entry.id === editingId);
      if (!task) return;

      // Suggestions aren't saved yet, so the edit is applied when they are generated.
      if (!task.persistedId) {
        setTasks(tasks.map((entry) => (entry.id === task.id ? { ...entry, ...values } : entry)));
        setEditingId(null);
        return;
      }

      setIsSavingEdit(true);
      try {
        const updated = await tasksApi.updateTask(task.persistedId, values);
        const next = tasks.map((entry) =>
          entry.id === task.id
            ? { ...entry, title: updated.title, notes: updated.notes, dueAt: updated.dueAt ?? null }
            : entry
        );
        setTasks(next);
        syncTasksToStore(next);
        setEditingId(null);

        const calendarResult = await syncTaskToCalendar(updated);
        if (calendarResult.status === 'failed') {
          toast.error('Task updated, but calendar sync failed', 'Calendar sync');
        }
      } catch (error) {
        const message = getApiErrorMessage(error, 'Could not update task');
        logApiError('capture update task failed', error);
        toast.error(message, 'Update failed');
      } finally {
        setIsSavingEdit(false);
      }
    },
    [editingId, syncTasksToStore, tasks]
  );

  const handleDeleteTask = useCallback(
    async (id: string) => {
      const task = tasks.find((entry) => entry.id === id);
      if (!task?.persistedId) return;

      const previous = tasks;
      const next = previous.filter((entry) => entry.id !== id);
      setTasks(next);

      try {
        await tasksApi.deleteTask(task.persistedId);
        const calendarResult = await removeTaskFromCalendar(task.persistedId);
        if (calendarResult.status === 'failed') {
          toast.error('Task deleted, but its calendar event could not be removed', 'Calendar sync');
        }
        syncTasksToStore(next);
      } catch (error) {
        setTasks(previous);
        const message = getApiErrorMessage(error, 'Could not delete task');
        logApiError('capture delete task failed', error);
        toast.error(message, 'Delete failed');
      }
    },
    [syncTasksToStore, tasks]
  );

  const handleDiscard = useCallback(() => {
    const pending = useCaptureStore.getState().pendingBobbleSave;
    if (pending?.createdBobbleId) {
      bobblesApi.deleteBobble(pending.createdBobbleId).catch((error) => {
        logApiError('capture discard cleanup failed', error);
      });
    }
    clearRecording();
    useCaptureStore.getState().clearPendingBobbleSave();
    router.replace('/(tabs)' as Href);
  }, [clearRecording]);

  const handleGenerateTasks = useCallback(async () => {
    const bobbleId = pendingSave?.createdBobbleId;
    if (!bobbleId || generateInFlightRef.current || isGenerating || tasksGenerated) return;

    const selected = tasks.filter((task) => task.selected && task.title.trim());
    if (selected.length === 0) {
      toast.error('Select at least one suggestion', 'No tasks selected');
      return;
    }

    generateInFlightRef.current = true;
    setIsGenerating(true);
    try {
      const created = await tasksApi.createTasksBulk({
        bobble: bobbleId,
        idempotencyKey: `capture-suggestions:${bobbleId}`,
        tasks: selected.map((task) => ({
          title: task.title.trim(),
          notes: task.notes,
          dueAt: task.dueAt ?? null,
        })),
      });
      const calendarResult = await syncTasksToCalendar(created);
      if (calendarResult.failed > 0) {
        toast.error(
          `${calendarResult.failed} task${calendarResult.failed === 1 ? '' : 's'} could not be added to your calendar`,
          'Calendar sync incomplete'
        );
      }

      const generatedTasks: SuggestionTask[] = created.map((task) => ({
        id: task._id,
        persistedId: task._id,
        title: task.title,
        dueAt: task.dueAt ?? null,
        selected: true,
      }));

      const current = useCaptureStore.getState().pendingBobbleSave;
      if (current) {
        useCaptureStore.getState().setPendingBobbleSave({
          ...current,
          tasks: generatedTasks.map((task) => ({
            id: task.persistedId,
            title: task.title,
            dueAt: task.dueAt ?? null,
          })),
          tasksGenerated: true,
        });
      }

      setTasks(generatedTasks);
      setTasksGenerated(true);
      toast.success(
        selected.length === 1 ? '1 task created' : `${selected.length} tasks created`,
        'Tasks ready'
      );
    } catch (error) {
      const message = getApiErrorMessage(error, 'Could not create tasks');
      logApiError('capture generate tasks failed', error);
      toast.error(message, 'Generate failed');
    } finally {
      generateInFlightRef.current = false;
      setIsGenerating(false);
    }
  }, [isGenerating, pendingSave?.createdBobbleId, tasks, tasksGenerated]);

  const handleSaveBobble = useCallback(() => {
    if (!pendingSave?.createdBobbleId) {
      toast.error('Bobble was not created yet', 'Save failed');
      router.replace('/capture/processing' as Href);
      return;
    }
    router.replace('/capture/saving' as Href);
  }, [pendingSave?.createdBobbleId]);

  // No bobble processed yet — send user back
  if (!pendingSave?.createdBobbleId) {
    return (
      <View
        style={[
          styles.root,
          {
            paddingTop: insets.top + 8,
            paddingBottom: insets.bottom + 8,
            justifyContent: 'center',
            gap: 16,
          },
        ]}
      >
        <Text style={[styles.title, { color: textColor }]}>Nothing to review yet</Text>
        <Text style={[styles.subtitle, { color: secondaryColor }]}>
          Process a recording first, then come back for task suggestions.
        </Text>
        <PrimaryButton label="Back" onPress={() => router.replace('/(tabs)' as Href)} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 8,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      <CaptureHeader leftLabel="Discard" onLeftPress={handleDiscard} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <Text style={[styles.title, { color: textColor }]}>
            {tasksGenerated
              ? 'Review your tasks'
              : hasSuggestions
                ? 'Suggestions from your Bobble'
                : 'Ready to save'}
          </Text>
          <Text style={[styles.subtitle, { color: secondaryColor }]}>
            {tasksGenerated
              ? 'Review and edit your tasks, then save the bobble to finish.'
              : hasSuggestions
                ? 'Pick which ones to turn into tasks, or skip and save the bobble.'
                : 'No task suggestions this time — you can still save your bobble.'}
          </Text>
        </View>

        <View style={styles.mascotWrap}>
          <Image source={TASKS_MASCOT} style={styles.mascot} contentFit="contain" />
        </View>

        {showSummaryCard ? (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle} numberOfLines={2}>
              {title}
            </Text>
            <Text style={styles.summaryIntro} numberOfLines={4}>
              {summaryIntro}
            </Text>
          </View>
        ) : null}

        {recordingUri ? (
          <View style={styles.playbackWrap}>
            <RecordingPlaybackBar uri={recordingUri} durationSeconds={recordingDurationSeconds} />
          </View>
        ) : null}

        {hasSuggestions ? (
          <View style={styles.taskList}>
            {tasksGenerated
              ? tasks.map((task) => (
                  <GeneratedTaskRow
                    key={task.id}
                    task={{
                      id: task.id,
                      title: task.title,
                      dueLabel: formatSuggestedDueLabel(task.dueAt),
                    }}
                    onEdit={setEditingId}
                    onDelete={handleDeleteTask}
                  />
                ))
              : tasks.map((task) => {
                  const checked = task.selected;
                  return (
                    <Pressable
                      key={task.id}
                      onPress={() => toggleTask(task.id)}
                      style={({ pressed }) => [styles.taskRow, pressed && styles.pressed]}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          {
                            borderColor: colors.primary,
                            backgroundColor: checked ? colors.primary : 'transparent',
                          },
                        ]}
                      >
                        {checked ? (
                          <Check size={14} color={colors.textOnPrimary} strokeWidth={3} />
                        ) : null}
                      </View>
                      <View style={styles.taskText}>
                        <Text style={styles.taskTitle} numberOfLines={3}>
                          {task.title}
                        </Text>
                        {formatSuggestedDueLabel(task.dueAt) ? (
                          <Text style={styles.taskDue} numberOfLines={1}>
                            {formatSuggestedDueLabel(task.dueAt)}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable
                        onPress={() => setEditingId(task.id)}
                        disabled={isGenerating}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${task.title}`}
                        style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
                      >
                        <Pencil size={18} color={CARD_TEXT_SECONDARY} strokeWidth={2} />
                      </Pressable>
                    </Pressable>
                  );
                })}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.actions}>
        {!tasksGenerated && hasSuggestions ? (
          <PrimaryButton
            label={
              selectedCount > 0
                ? `Generate ${selectedCount} Task${selectedCount === 1 ? '' : 's'}`
                : 'Generate Tasks'
            }
            style={styles.primaryAction}
            loading={isGenerating}
            disabled={isGenerating || selectedCount === 0}
            onPress={handleGenerateTasks}
          />
        ) : null}

        {tasksGenerated || !hasSuggestions ? (
          <PrimaryButton
            label="Save Bobble"
            style={styles.primaryAction}
            onPress={handleSaveBobble}
          />
        ) : (
          <Pressable
            onPress={handleSaveBobble}
            disabled={isGenerating}
            style={({ pressed }) => [styles.skipButton, pressed && styles.pressed]}
          >
            <Text style={[styles.skipLabel, { color: colors.primary }]}>Skip & Save Bobble</Text>
          </Pressable>
        )}
      </View>

      <TaskFormSheet
        visible={Boolean(editingTask)}
        mode="edit"
        initial={editingValues}
        submitting={isSavingEdit}
        onClose={() => {
          if (!isSavingEdit) setEditingId(null);
        }}
        onSubmit={handleUpdateTask}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 24,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 8,
    gap: 14,
  },
  hero: {
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 4,
  },
  title: {
    ...Typography.heading,
    fontSize: 26,
    lineHeight: 34,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.body,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
  },
  mascotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascot: {
    width: 220,
    height: 120,
    backgroundColor: 'transparent',
  },
  playbackWrap: {
    width: '100%',
  },
  summaryCard: {
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 4,
    backgroundColor: '#FFFFFF',
    shadowColor: '#9F52F2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  summaryTitle: {
    ...Typography.formLabel,
    fontSize: 18,
    lineHeight: 24,
    color: CARD_TEXT,
  },
  summaryIntro: {
    ...Typography.body,
    fontSize: 14,
    lineHeight: 20,
    color: CARD_TEXT_SECONDARY,
  },
  taskList: {
    gap: 10,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#9F52F2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskTitle: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 21,
    color: CARD_TEXT,
  },
  taskText: {
    flex: 1,
    gap: 2,
  },
  editButton: {
    padding: 8,
  },
  taskDue: {
    ...Typography.caption,
    fontSize: 13,
    color: CARD_TEXT_SECONDARY,
  },
  actions: {
    gap: 6,
    marginTop: 'auto',
    paddingTop: 20,
  },
  primaryAction: {
    width: '100%',
  },
  skipButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  skipLabel: {
    ...Typography.formLabel,
    fontSize: 16,
  },
  pressed: {
    opacity: 0.7,
  },
});
