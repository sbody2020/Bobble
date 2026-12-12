import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PrimaryButton } from '@/src/components/onboarding/primary-button';
import { parseTaskDueAt, TaskDueEditor } from '@/src/components/tasks/task-due-fields';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { Typography } from '@/src/theme/fonts';

export interface TaskFormValues {
  title: string;
  notes?: string;
  dueAt: string | null;
}

type TaskFormSheetProps = {
  visible: boolean;
  mode: 'create' | 'edit';
  initial?: Partial<TaskFormValues>;
  submitting?: boolean;
  onClose: () => void;
  onSubmit: (values: TaskFormValues) => void;
};

export function TaskFormSheet({
  visible,
  mode,
  initial,
  submitting = false,
  onClose,
  onSubmit,
}: TaskFormSheetProps) {
  const colors = useBobbleColors();
  const insets = useSafeAreaInsets();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueAt, setDueAt] = useState<Date | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(initial?.title ?? '');
    setNotes(initial?.notes ?? '');
    setDueAt(parseTaskDueAt(initial?.dueAt));
  }, [visible, initial]);

  const handleSubmit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    onSubmit({
      title: trimmed,
      notes: notes.trim() ? notes.trim() : undefined,
      dueAt: dueAt ? dueAt.toISOString() : null,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView style={styles.root} behavior="padding">
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />

        <TaskDueEditor value={dueAt} onChange={setDueAt} embedded>
          {(dueFields) => (
            <View
              style={[
                styles.sheet,
                { backgroundColor: colors.surface, paddingBottom: insets.bottom + 16 },
              ]}
            >
              <View style={styles.headerRow}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {mode === 'edit' ? 'Edit task' : 'New task'}
                </Text>
                <Pressable onPress={onClose} hitSlop={8}>
                  <X size={22} color={colors.textSecondary} strokeWidth={2} />
                </Pressable>
              </View>

              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.form}
              >
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="What do you need to do?"
                  placeholderTextColor={colors.textSecondary}
                  autoFocus={mode === 'create'}
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.borderLight,
                    },
                  ]}
                />

                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Notes (optional)"
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  style={[
                    styles.input,
                    styles.notesInput,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      backgroundColor: colors.borderLight,
                    },
                  ]}
                />

                {dueFields}
              </ScrollView>

              <PrimaryButton
                label={mode === 'edit' ? 'Save changes' : 'Add task'}
                onPress={handleSubmit}
                loading={submitting}
                disabled={!title.trim()}
                style={styles.submit}
              />
            </View>
          )}
        </TaskDueEditor>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    paddingHorizontal: 24,
    paddingTop: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    gap: 12,
    maxHeight: '85%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...Typography.heading,
    fontSize: 22,
    lineHeight: 28,
  },
  form: {
    gap: 12,
    paddingBottom: 4,
  },
  input: {
    ...Typography.body,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    lineHeight: 20,
  },
  notesInput: {
    minHeight: 72,
    textAlignVertical: 'top',
  },
  submit: {
    width: '100%',
    marginTop: 8,
  },
});
