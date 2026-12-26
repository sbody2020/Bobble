import { HomeHeader } from '@/src/components/home/home-header';
import { QuickActionTile } from '@/src/components/home/quick-action-tile';
import { TodayFocusCard } from '@/src/components/home/today-focus-card';
import { TodayProgressCard } from '@/src/components/home/today-progress-card';
import { BobbleMascot, type HomeVariant } from '@/src/components/onboarding/bobble-mascot';
import { PrimaryButton } from '@/src/components/onboarding/primary-button';
import { HomeWalkthrough } from '@/src/components/walkthrough/home-walkthrough';
import { WalkthroughTarget } from '@/src/components/walkthrough/walkthrough-context';
import { FREE_BOBBLE_LIMIT } from '@/src/config/subscription';
import { isOpenOrRecentlyDone } from '@/src/features/tasks/adapter';
import { useProfile } from '@/src/hooks/profile';
import { useTasks, useToggleTask } from '@/src/hooks/tasks';
import { useIsPro } from '@/src/hooks/use-subscription';
import { useTabBarInsets } from '@/src/hooks/use-tab-bar-insets';
import { useAppStore } from '@/src/store/app-store';
import { CaptureKind, useCaptureStore } from '@/src/store/capture-store';
import { resolveAvatarUrl } from '@/src/utils/avatar-url';
import { getDayPeriod, getGreeting } from '@/src/utils/day-period';
import { androidSafeTop } from '@/src/utils/safe-padding';
import { toast } from '@/src/utils/toast';
import { Href, router } from 'expo-router';
import { Mic } from 'lucide-react-native';
import { useMemo } from 'react';
import { Dimensions, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function getProgressSubtitle(completed: number, total: number) {
  if (total === 0) return 'Your day is just beginning, record your first Bobble.';
  if (completed === 0) return 'Start with one small task, Bobble will organize the rest.';
  if (completed >= total) return 'Congratulations! you completed all your tasks.';
  return 'Nice progress — keep the momentum going.';
}

/** Large dashboard Bobble: morning coffee, afternoon task list, evening cloud. */
function getHomeMascotVariant(): HomeVariant {
  switch (getDayPeriod()) {
    case 'morning':
      return 'default';
    case 'afternoon':
      return 'nerdy';
    case 'evening':
      return 'complete';
  }
}

const TODAY_ROW_HEIGHT = Math.round(Dimensions.get('window').height * 0.24);

const QUICK_ACTIONS = [
  {
    id: 'idea',
    label: 'Idea',
    icon: require('@/src/assets/images/quick-action-idea.png'),
  },
  {
    id: 'task',
    label: 'Task',
    icon: require('@/src/assets/images/quick-action-task.png'),
  },
  {
    id: 'brain-dump',
    label: 'Brain Dump',
    icon: require('@/src/assets/images/quick-action-brain-dump.png'),
  },
  {
    id: 'reflection',
    label: 'Reflection',
    icon: require('@/src/assets/images/quick-action-reflection.png'),
  },
] as const satisfies readonly {
  id: CaptureKind;
  label: string;
  icon: number;
}[];

function HomeCaptureActions({ onCapture }: { onCapture: (kind: CaptureKind) => void }) {
  return (
    <>
      <WalkthroughTarget id="start" style={styles.section}>
        <PrimaryButton
          label="Start a Bobble"
          onPress={() => onCapture('bobble')}
          icon={Mic}
          showChevron={false}
          style={styles.primaryButton}
        />
      </WalkthroughTarget>

      <WalkthroughTarget id="quick-actions" style={styles.quickActions}>
        {QUICK_ACTIONS.map((action) => (
          <QuickActionTile
            key={action.id}
            label={action.label}
            icon={action.icon}
            iconSize={action.id === 'task' ? 34 : undefined}
            onPress={() => onCapture(action.id)}
          />
        ))}
      </WalkthroughTarget>
    </>
  );
}

function HomeMascot({ bottomInset }: { bottomInset: number }) {
  return (
    <View style={styles.mascotWrap}>
      <BobbleMascot
        variant="home"
        homeVariant={getHomeMascotVariant()}
        size={Math.round(
          Dimensions.get('window').width *
            (Platform.OS === 'android' ? (bottomInset === 0 ? 1.05 : 0.98) : 0.95)
        )}
      />
    </View>
  );
}

function HomeTodayCards({
  tasks,
  completed,
  total,
  onToggle,
}: {
  tasks: React.ComponentProps<typeof TodayFocusCard>['tasks'];
  completed: number;
  total: number;
  onToggle: (id: string) => void;
}) {
  return (
    <WalkthroughTarget id="today" style={[styles.todayRow, { height: TODAY_ROW_HEIGHT }]}>
      <TodayFocusCard tasks={tasks} onToggle={onToggle} emptyMessage="No tasks due today." />
      <TodayProgressCard
        completed={completed}
        total={total}
        subtitle={getProgressSubtitle(completed, total)}
      />
    </WalkthroughTarget>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { height: tabBarHeight } = useTabBarInsets();
  const setCaptureKind = useCaptureStore((state) => state.setCaptureKind);
  const clearRecording = useCaptureStore((state) => state.clearRecording);
  const storeUser = useAppStore((s) => s.user);
  const avatarPreviewUri = useAppStore((s) => s.avatarPreviewUri);
  const isPro = useIsPro();
  const { data: profile } = useProfile();
  const displayName =
    profile?.user.name?.split(' ')[0] ?? storeUser?.name?.split(' ')[0] ?? 'there';
  const avatarUrl =
    avatarPreviewUri ?? resolveAvatarUrl(profile?.user.avatarUrl, storeUser?.avatarUrl);
  const { data: todayTasks = [] } = useTasks('today');
  const toggleTask = useToggleTask();

  const focusTasks = useMemo(
    () =>
      todayTasks
        .filter(isOpenOrRecentlyDone)
        // Open tasks stay on top of the small card.
        .sort((a, b) => Number(a.done) - Number(b.done))
        .map((task) => ({
          id: task._id,
          title: task.title,
          done: task.done,
        })),
    [todayTasks]
  );
  const completedCount = todayTasks.filter((task) => task.done).length;
  const totalCount = todayTasks.length;

  const startCapture = (kind: CaptureKind = 'bobble') => {
    const bobbleCount = profile?.stats.bobbles ?? storeUser?.gamification?.bobbles ?? 0;
    if (!isPro && bobbleCount >= FREE_BOBBLE_LIMIT) {
      toast.error(
        `Free plan allows up to ${FREE_BOBBLE_LIMIT} Bobbles. Upgrade to Bobble Pro for unlimited captures.`
      );
      router.push('/paywall' as Href);
      return;
    }
    setCaptureKind(kind);
    clearRecording();
    router.push('/capture/record' as Href);
  };

  return (
    <HomeWalkthrough>
      <View
        style={[
          styles.root,
          { paddingTop: androidSafeTop(insets.top) + (Platform.OS === 'android' ? 0 : -10) },
        ]}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: tabBarHeight + 24 }]}
          showsVerticalScrollIndicator={false}
          scrollEnabled={false}
        >
          <View style={styles.headerSection}>
            <HomeHeader
              greeting={getGreeting()}
              name={displayName}
              avatarUrl={avatarUrl}
              onProfilePress={() => router.push('/(tabs)/profile' as Href)}
            />
          </View>

          <HomeMascot bottomInset={insets.bottom} />

          <HomeCaptureActions onCapture={startCapture} />

          <HomeTodayCards
            tasks={focusTasks}
            completed={completedCount}
            total={totalCount}
            onToggle={(id) => toggleTask.mutate(id)}
          />
        </ScrollView>
      </View>
    </HomeWalkthrough>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 10,
  },
  headerSection: {
    width: '95%',
    alignSelf: 'center',
  },
  mascotWrap: {
    alignItems: 'center',
    marginBottom: 5,
  },
  section: {
    width: '95%',
    alignSelf: 'center',
    marginBottom: 10,
  },
  primaryButton: {
    width: '100%',
  },
  quickActions: {
    flexDirection: 'row',
    gap: 10,
    width: '95%',
    alignSelf: 'center',
    marginBottom: 10,
  },
  todayRow: {
    flexDirection: 'row',
    gap: 10,
    width: '95%',
    alignSelf: 'center',
    marginBottom: 24,
  },
});
