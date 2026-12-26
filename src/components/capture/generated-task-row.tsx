import { Check, Pencil, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { Typography } from '@/src/theme/fonts';

export type GeneratedTask = {
  id: string;
  title: string;
  dueLabel?: string | null;
};

type GeneratedTaskRowProps = {
  task: GeneratedTask;
  /** Opens a full editor; without it the title is edited inline. */
  onEdit?: (id: string) => void;
  onUpdate?: (id: string, title: string) => void;
  onDelete: (id: string) => void;
};

export function GeneratedTaskRow({ task, onEdit, onUpdate, onDelete }: GeneratedTaskRowProps) {
  const colors = useBobbleColors();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);

  const commitEdit = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      onUpdate?.(task.id, trimmed);
    } else {
      setDraft(task.title);
    }
    setIsEditing(false);
  };

  return (
    <View style={[styles.row, { backgroundColor: colors.borderLight }]}>
      <View style={styles.content}>
        {isEditing ? (
          <TextInput
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={commitEdit}
            autoFocus
            returnKeyType="done"
            style={[
              styles.input,
              { color: colors.text, borderColor: colors.primary, backgroundColor: colors.surface },
            ]}
          />
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={3}>
              {task.title}
            </Text>
            {task.dueLabel ? (
              <Text style={[styles.dueLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                {task.dueLabel}
              </Text>
            ) : null}
          </>
        )}
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={
            isEditing
              ? commitEdit
              : () => {
                  if (onEdit) {
                    onEdit(task.id);
                    return;
                  }
                  setDraft(task.title);
                  setIsEditing(true);
                }
          }
          hitSlop={8}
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
  },
  content: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...Typography.body,
  },
  dueLabel: {
    ...Typography.caption,
    fontSize: 13,
  },
  input: {
    ...Typography.body,
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    padding: 8,
  },
  pressed: {
    opacity: 0.6,
  },
});
