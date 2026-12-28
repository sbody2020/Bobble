import { Modal, Pressable, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { Href, router } from 'expo-router';

import { PrimaryButton } from '@/src/components/onboarding/primary-button';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { Typography } from '@/src/theme/fonts';

export type BrainMapLockReason = 'theme' | 'ask' | 'insight' | 'loop' | 'edit';

type ProLockSheetProps = {
  visible: boolean;
  reason: BrainMapLockReason;
  themeTitle?: string;
  onClose: () => void;
};

function copyFor(reason: BrainMapLockReason, themeTitle?: string) {
  if (reason === 'theme') {
    return {
      title: `Open ${themeTitle ?? 'this theme'} with Pro`,
      body: 'See the tasks, Bobbles, and next step behind this theme.',
    };
  }
  if (reason === 'ask') {
    return {
      title: 'Ask the map with Pro',
      body: 'Search your themes, Bobbles, and looping thoughts.',
    };
  }
  if (reason === 'insight') {
    return {
      title: 'See weekly insight with Pro',
      body: 'See what took most of the space this week.',
    };
  }
  if (reason === 'loop') {
    return {
      title: 'See looping thoughts with Pro',
      body: 'Open the thoughts that keep coming back.',
    };
  }
  return {
    title: 'Edit themes with Pro',
    body: 'Rename, merge, split, or move what Bobble grouped.',
  };
}

export function ProLockSheet({ visible, reason, themeTitle, onClose }: ProLockSheetProps) {
  const colors = useBobbleColors();
  const insets = useSafeAreaInsets();
  const copy = copyFor(reason, themeTitle);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 16) + 8 },
          ]}
          onPress={(event) => event.stopPropagation()}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            style={styles.close}
          >
            <X size={18} color={colors.textSecondary} strokeWidth={2.2} />
          </Pressable>
          <Text style={[styles.kicker, { color: colors.primary }]}>Bobble Pro</Text>
          <Text style={[styles.title, { color: colors.text }]}>{copy.title}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{copy.body}</Text>
          <PrimaryButton
            label="Upgrade to Pro"
            onPress={() => {
              onClose();
              router.push('/paywall' as Href);
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(23, 22, 75, 0.35)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 10,
  },
  close: {
    position: 'absolute',
    right: 16,
    top: 16,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  kicker: {
    ...Typography.caption,
    fontSize: 13,
    lineHeight: 18,
  },
  title: {
    ...Typography.heading,
    fontSize: 22,
    lineHeight: 28,
    paddingRight: 28,
  },
  body: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
});
