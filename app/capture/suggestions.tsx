import { Image } from 'expo-image';
import { Href, router } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { bobblesApi, tasksApi } from '@/src/api';
import {
  removeTaskFromCalendar,
  syncTaskToCalendar,
  syncTasksToCalendar,
} from '@/src/services/calendar-sync';
import { CaptureHeader } from '@/src/components/capture/capture-header';
import {
  GeneratedTaskRow,
  type GeneratedTaskUpdate,
} from '@/src/components/capture/generated-task-row';
import { RecordingPlaybackBar } from '@/src/components/capture/recording-playback-bar';
import { PrimaryButton } from '@/src/components/onboarding/primary-button';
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
  const [tasksGenerated, setTasksGenerated] = useState(() =>
    Boolean(useCaptureStore.getState().pendingBobbleSave?.tasksGenerated)
  );
  const [drafts, setDrafts] = useState<Record<string, GeneratedTaskUpdate>>({});
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const tasksRef = useRef(tasks);
  const draftsRef = useRef(drafts);
  const saveLockRef = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  const scrollFrameRef = useRef<View>(null);
  const scrollOffsetRef = useRef(0);
  const pinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowRefs = useRef<Record<string, View | null>>({});
  const focusedTaskIdRef = useRef<string | null>(null);

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  useEffect(() => {
    draftsRef.current = drafts;
  }, [drafts]);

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

  const persistTask = useCallback(
    async (id: string, values: GeneratedTaskUpdate) => {
      const trimmed = values.title.trim();
      if (!trimmed) {
        toast.error('Add a task title before saving', 'Title required');
        return false;
      }

      const current = tasksRef.current;
      const task = current.find((entry) => entry.id === id);
      if (!task?.persistedId) return false;

      const previous = current;
      const next = previous.map((entry) =>
        entry.id === id ? { ...entry, title: trimmed, dueAt: values.dueAt } : entry
      );
      tasksRef.current = next;
      setTasks(next);

      try {
        const updated = await tasksApi.updateTask(task.persistedId, {
          title: trimmed,
          dueAt: values.dueAt,
        });
        const calendarResult = await syncTaskToCalendar({
          ...updated,
          title: trimmed,
          dueAt: values.dueAt,
        });
        if (calendarResult.status === 'failed') {
          toast.error('Task updated, but calendar sync failed', 'Calendar sync');
        }
        syncTasksToStore(next);
        return true;
      } catch (error) {
        tasksRef.current = previous;
        setTasks(previous);
        const message = getApiErrorMessage(error, 'Could not update task');
        logApiError('capture update task failed', error);
        toast.error(message, 'Update failed');
        return false;
      }
    },
    [syncTasksToStore]
  );

  const pinTask = useCallback((id: string) => {
    if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
    pinTimerRef.current = setTimeout(() => {
      const row = rowRefs.current[id];
      const frame = scrollFrameRef.current;
      const scroll = scrollRef.current;
      if (!row || !frame || !scroll) return;

      frame.measureInWindow((_frameX, frameTop) => {
        row.measureInWindow((_rowX, rowTop) => {
          if (!Number.isFinite(frameTop) || !Number.isFinite(rowTop)) return;
          const nextY = scrollOffsetRef.current + rowTop - frameTop - 8;
          scroll.scrollTo({ y: Math.max(0, nextY), animated: true });
        });
      });
    }, 160);
  }, []);

  const focusTask = useCallback(
    (id: string) => {
      focusedTaskIdRef.current = id;
      pinTask(id);
    },
    [pinTask]
  );

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, (event) => {
      setKeyboardOpen(true);
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
    });
    const didShowSub = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardOpen(true);
      setKeyboardHeight(event.endCoordinates?.height ?? 0);
      const id = focusedTaskIdRef.current;
      if (id) pinTask(id);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardOpen(false);
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      didShowSub.remove();
      hideSub.remove();
      if (pinTimerRef.current) clearTimeout(pinTimerRef.current);
    };
  }, [pinTask]);

  const startEdit = useCallback(
    (task: SuggestionTask) => {
      const existing = draftsRef.current[task.id];
      const nextDraft = existing ?? { title: task.title, dueAt: task.dueAt ?? null };
      const nextDrafts = { ...draftsRef.current, [task.id]: nextDraft };
      draftsRef.current = nextDrafts;
      setDrafts(nextDrafts);
      focusTask(task.id);
    },
    [focusTask]
  );

  const changeDraft = useCallback((id: string, draft: GeneratedTaskUpdate) => {
    const nextDrafts = { ...draftsRef.current, [id]: draft };
    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
  }, []);

  const commitEdit = useCallback(
    async (id: string) => {
      const draft = draftsRef.current[id];
      if (!draft) return;
      const ok = await persistTask(id, draft);
      if (!ok) return;

      const nextDrafts = { ...draftsRef.current };
      delete nextDrafts[id];
      draftsRef.current = nextDrafts;
      setDrafts(nextDrafts);
      if (focusedTaskIdRef.current === id) {
        focusedTaskIdRef.current = null;
        Keyboard.dismiss();
      }
    },
    [persistTask]
  );

  const handleDeleteTask = useCallback(
    async (id: string) => {
      const task = tasks.find((entry) => entry.id === id);
      if (!task?.persistedId) return;

      const previous = tasks;
      const next = previous.filter((entry) => entry.id !== id);
      const removedDraft = draftsRef.current[id];
      tasksRef.current = next;
      setTasks(next);
      if (removedDraft) {
        const nextDrafts = { ...draftsRef.current };
        delete nextDrafts[id];
        draftsRef.current = nextDrafts;
        setDrafts(nextDrafts);
      }
      if (focusedTaskIdRef.current === id) focusedTaskIdRef.current = null;

      try {
        await tasksApi.deleteTask(task.persistedId);
        const calendarResult = await removeTaskFromCalendar(task.persistedId);
        if (calendarResult.status === 'failed') {
          toast.error('Task deleted, but its calendar event could not be removed', 'Calendar sync');
        }
        syncTasksToStore(next);
      } catch (error) {
        tasksRef.current = previous;
        setTasks(previous);
        if (removedDraft) {
          draftsRef.current = { ...draftsRef.current, [id]: removedDraft };
          setDrafts(draftsRef.current);
        }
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

  const handleSaveBobble = useCallback(async () => {
    if (!pendingSave?.createdBobbleId) {
      toast.error('Bobble was not created yet', 'Save failed');
      router.replace('/capture/processing' as Href);
      return;
    }
    if (saveLockRef.current) return;
    saveLockRef.current = true;
    try {
      const pending = Object.entries(draftsRef.current);
      for (const [id, draft] of pending) {
        const ok = await persistTask(id, draft);
        if (!ok) return;
      }
      draftsRef.current = {};
      setDrafts({});
      focusedTaskIdRef.current = null;
      Keyboard.dismiss();
      router.replace('/capture/saving' as Href);
    } finally {
      saveLockRef.current = false;
    }
  }, [pendingSave?.createdBobbleId, persistTask]);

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

  const editingActive = Object.keys(drafts).length > 0;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={0}>
        <CaptureHeader leftLabel="Discard" onLeftPress={handleDiscard} />

        <View ref={scrollFrameRef} style={styles.flex} collapsable={false}>
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            contentContainerStyle={[
              styles.scrollContent,
              editingActive && {
                paddingBottom: Math.max(keyboardHeight, 280),
              },
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="none"
            removeClippedSubviews={false}
            nestedScrollEnabled
            scrollEventThrottle={16}
            onScroll={(event) => {
              scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
            }}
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
                <RecordingPlaybackBar
                  uri={recordingUri}
                  durationSeconds={recordingDurationSeconds}
                />
              </View>
            ) : null}

            {hasSuggestions ? (
              <View style={styles.taskList}>
                {tasksGenerated
                  ? tasks.map((task) => (
                      <GeneratedTaskRow
                        key={task.id}
                        containerRef={(node) => {
                          rowRefs.current[task.id] = node;
                        }}
                        task={{
                          id: task.id,
                          title: task.title,
                          dueAt: task.dueAt ?? null,
                        }}
                        draft={drafts[task.id]}
                        onStartEdit={() => startEdit(task)}
                        onChangeDraft={(draft) => changeDraft(task.id, draft)}
                        onCommitEdit={() => {
                          void commitEdit(task.id);
                        }}
                        onInputFocus={() => focusTask(task.id)}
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
                        </Pressable>
                      );
                    })}
              </View>
            ) : null}
          </ScrollView>
        </View>

        <View
          style={[styles.actions, { paddingBottom: keyboardOpen ? 8 : Math.max(insets.bottom, 8) }]}
        >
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
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 24,
  },
  flex: {
    flex: 1,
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
