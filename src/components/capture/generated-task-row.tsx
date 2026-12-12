import { Check, Pencil, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { parseTaskDueAt, TaskDueEditor } from '@/src/components/tasks/task-due-fields';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { Typography } from '@/src/theme/fonts';
import { formatSuggestedDueLabel } from '@/src/utils/suggested-tasks';

export type GeneratedTask = {
  id: string;
  title: string;
  /** ISO due date. `null` clears it; omit to fall back to `dueLabel`. */
  dueAt?: string | null;
  dueLabel?: string | null;
};

export type GeneratedTaskUpdate = {
  title: string;
  dueAt: string | null;
};

type GeneratedTaskRowProps = {
  task: GeneratedTask;
  onUpdate?: (id: string, values: GeneratedTaskUpdate) => void | Promise<void>;
  onDelete: (id: string) => void;
  /**
   * Controlled edit session. When `onStartEdit` is set, the parent owns whether
   * this row is editing so a scroll/remount cannot drop the editor while the
   * keyboard is still focused.
   */
  draft?: GeneratedTaskUpdate | null;
  onStartEdit?: () => void;
  onChangeDraft?: (draft: GeneratedTaskUpdate) => void;
  onCommitEdit?: () => void;
  onInputFocus?: () => void;
  containerRef?: (node: View | null) => void;
};

function visibleDueLabel(task: GeneratedTask): string | null {
  if (Object.prototype.hasOwnProperty.call(task, 'dueAt')) {
    return formatSuggestedDueLabel(task.dueAt);
  }
  return task.dueLabel ?? null;
}

export function GeneratedTaskRow({
  task,
  onUpdate,
  onDelete,
  draft,
  onStartEdit,
  onChangeDraft,
  onCommitEdit,
  onInputFocus,
  containerRef,
}: GeneratedTaskRowProps) {
  const colors = useBobbleColors();
  const controlled = onStartEdit !== undefined;
  const [internalEditing, setInternalEditing] = useState(false);
  const [internalDraft, setInternalDraft] = useState<GeneratedTaskUpdate>({
    title: task.title,
    dueAt: task.dueAt ?? null,
  });
  const inputRef = useRef<TextInput>(null);
  const [inputMinHeight, setInputMinHeight] = useState(48);
  const contentHeight = useRef(0);

  const isEditing = controlled ? draft != null : internalEditing;
  const currentDraft = (controlled ? draft : internalDraft) ?? {
    title: task.title,
    dueAt: task.dueAt ?? null,
  };
  const dueDate = useMemo(() => parseTaskDueAt(currentDraft.dueAt), [currentDraft.dueAt]);
  const dueLabel = visibleDueLabel(task);

  const inputColors = useMemo(
    () => ({
      color: colors.text,
      borderColor: colors.primary,
      backgroundColor: colors.borderLight,
    }),
    [colors.borderLight, colors.primary, colors.text]
  );

  useEffect(() => {
    if (!isEditing) return;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
    return () => clearTimeout(timer);
  }, [isEditing]);

  const beginEdit = () => {
    if (onStartEdit) {
      onStartEdit();
      return;
    }
    setInternalDraft({ title: task.title, dueAt: task.dueAt ?? null });
    setInternalEditing(true);
  };

  const changeDraft = (next: GeneratedTaskUpdate) => {
    if (onChangeDraft) {
      onChangeDraft(next);
      return;
    }
    setInternalDraft(next);
  };

  const commitEdit = () => {
    if (controlled) {
      onCommitEdit?.();
      return;
    }

    const trimmed = currentDraft.title.trim();
    if (!trimmed) {
      setInternalDraft({ title: task.title, dueAt: task.dueAt ?? null });
      setInternalEditing(false);
      return;
    }

    if (onCommitEdit) {
      onCommitEdit();
      return;
    }

    if (!onUpdate) {
      setInternalEditing(false);
      return;
    }

    void Promise.resolve(onUpdate(task.id, { title: trimmed, dueAt: currentDraft.dueAt })).finally(
      () => {
        setInternalEditing(false);
      }
    );
  };

  const handleContentSizeChange = (height: number) => {
    const next = Math.ceil(height);
    if (next < 1 || Math.abs(contentHeight.current - next) < 1) return;
    contentHeight.current = next;
    setInputMinHeight(Math.max(48, next));
  };

  return (
    <View
      ref={containerRef}
      collapsable={false}
      style={[
        styles.row,
        isEditing ? styles.rowEditing : null,
        { backgroundColor: colors.surface },
      ]}
    >
      <View style={styles.content} collapsable={false}>
        {isEditing ? (
          <TaskDueEditor
            value={dueDate}
            onChange={(next) =>
              changeDraft({
                title: currentDraft.title,
                dueAt: next ? next.toISOString() : null,
              })
            }
            direction="column"
          >
            {(dueFields) => (
              <View style={styles.editor} collapsable={false}>
                <TextInput
                  ref={inputRef}
                  value={currentDraft.title}
                  onChangeText={(title) => changeDraft({ title, dueAt: currentDraft.dueAt })}
                  onFocus={onInputFocus}
                  onSubmitEditing={commitEdit}
                  onContentSizeChange={(event) =>
                    handleContentSizeChange(event.nativeEvent.contentSize.height)
                  }
                  placeholder="Task name"
                  placeholderTextColor={colors.textSecondary}
                  cursorColor={colors.primary}
                  selectionColor={colors.primaryLight}
                  underlineColorAndroid="transparent"
                  multiline
                  scrollEnabled={false}
                  blurOnSubmit
                  submitBehavior="blurAndSubmit"
                  returnKeyType="done"
                  textAlignVertical="top"
                  accessibilityLabel="Task name"
                  style={[styles.input, inputColors, { minHeight: inputMinHeight }]}
                />
                {dueFields}
              </View>
            )}
          </TaskDueEditor>
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]}>{task.title}</Text>
            {dueLabel ? (
              <Text style={[styles.dueLabel, { color: colors.textSecondary }]}>{dueLabel}</Text>
            ) : null}
          </>
        )}
      </View>

      <View style={[styles.actions, isEditing && styles.actionsEditing]}>
        <Pressable
          onPress={isEditing ? commitEdit : beginEdit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isEditing ? 'Save task edits' : 'Edit task'}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          {isEditing ? (
            <Check size={18} color={colors.primary} strokeWidth={2.5} />
          ) : (
            <Pencil size={18} color={colors.textSecondary} strokeWidth={2} />
          )}
        </Pressable>
        <Pressable
          onPress={() => onDelete(task.id)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Delete task"
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Trash2 size={18} color={colors.textSecondary} strokeWidth={2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 8,
    gap: 8,
    shadowColor: '#9F52F2',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
  },
  rowEditing: {
    alignItems: 'flex-start',
  },
  content: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  editor: {
    width: '100%',
    gap: 10,
  },
  title: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 21,
  },
  dueLabel: {
    ...Typography.caption,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 21,
    width: '100%',
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    ...Platform.select({
      android: { includeFontPadding: false },
      default: {},
    }),
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionsEditing: {
    paddingTop: 4,
  },
  iconButton: {
    padding: 8,
  },
  pressed: {
    opacity: 0.6,
  },
});
