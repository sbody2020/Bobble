import { Pressable, Text, View } from 'react-native';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { Typography } from '@/src/theme/fonts';
import { WALKTHROUGH_STEPS } from './walkthrough-steps';

export function WalkthroughCard({
  step,
  onNext,
  onBack,
  onClose,
  onCalendar,
}: {
  step: number;
  onNext: () => void;
  onBack: () => void;
  onClose: () => void;
  onCalendar: () => void;
}) {
  const colors = useBobbleColors();
  const last = step === WALKTHROUGH_STEPS.length - 1;
  return (
    <View
      style={{ backgroundColor: colors.surface, borderRadius: 20, padding: 18, gap: 10 }}
      accessibilityViewIsModal
    >
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={{ ...Typography.button, color: colors.text, flex: 1 }}
        >
          {WALKTHROUGH_STEPS[step].title}
        </Text>
        <Text
          accessibilityLabel={`Step ${step + 1} of ${WALKTHROUGH_STEPS.length}`}
          style={{ ...Typography.caption, fontSize: 13, color: colors.textSecondary }}
        >
          {step + 1}/{WALKTHROUGH_STEPS.length}
        </Text>
      </View>
      <Text
        style={{ ...Typography.body, fontSize: 15, lineHeight: 21, color: colors.textSecondary }}
      >
        {WALKTHROUGH_STEPS[step].description}
      </Text>
      {last && (
        <Pressable accessibilityRole="button" onPress={onCalendar} style={{ paddingVertical: 10 }}>
          <Text style={{ ...Typography.button, color: colors.primary }}>Open Calendar Sync</Text>
        </Pressable>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip walkthrough"
          onPress={onClose}
          style={{ paddingVertical: 12 }}
        >
          <Text style={{ ...Typography.button, color: colors.textSecondary }}>Skip</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {step > 0 && (
            <Pressable accessibilityRole="button" onPress={onBack} style={{ padding: 12 }}>
              <Text style={{ ...Typography.button, color: colors.primary }}>Back</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={onNext}
            style={{
              backgroundColor: colors.primary,
              borderRadius: 20,
              paddingHorizontal: 18,
              paddingVertical: 12,
            }}
          >
            <Text style={{ ...Typography.button, color: '#FFFFFF' }}>{last ? 'Done' : 'Next'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
