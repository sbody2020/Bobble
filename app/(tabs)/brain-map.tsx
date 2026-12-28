import { Image } from 'expo-image';
import { Href, router } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type {
  CustomDateRange,
  MindMapDateFilter,
} from '@/src/components/brain-map/date-range-filter';
import { DateRangeFilter } from '@/src/components/brain-map/date-range-filter';
import { PinchZoomMindMap } from '@/src/components/brain-map/pinch-zoom-mind-map';
import {
  ProLockSheet,
  type BrainMapLockReason,
} from '@/src/components/brain-map/pro-lock-sheet';
import { ThemeMap } from '@/src/components/brain-map/theme-map';
import { ScreenLoading } from '@/src/components/ui/screen-loading';
import type { DateRange } from '@/src/features/mind-map/build-theme-map';
import type { ThemeMapTheme } from '@/src/features/mind-map/types';
import { useThemeBrainMap } from '@/src/hooks/mind-map';
import { useBobbleColors } from '@/src/hooks/use-bobble-colors';
import { useNightForeground } from '@/src/hooks/use-night-foreground';
import { useIsPro } from '@/src/hooks/use-subscription';
import { useTabBarInsets } from '@/src/hooks/use-tab-bar-insets';
import { Typography } from '@/src/theme/fonts';

const MINDMAP_ICON = require('@/src/assets/images/tab-icons/mindmap-active.png');

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function dateBounds(filter: MindMapDateFilter, customRange: CustomDateRange): DateRange {
  const today = startOfDay(new Date());
  if (filter === 'week') {
    const start = new Date(today);
    start.setDate(today.getDate() - today.getDay());
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return { start, end };
  }
  if (filter === 'month') {
    return {
      start: new Date(today.getFullYear(), today.getMonth(), 1),
      end: new Date(today.getFullYear(), today.getMonth() + 1, 1),
    };
  }
  if (filter === 'custom' && customRange) {
    const end = new Date(customRange.end);
    end.setDate(end.getDate() + 1);
    return { start: customRange.start, end };
  }
  return null;
}

export default function BrainMapScreen() {
  const insets = useSafeAreaInsets();
  const colors = useBobbleColors();
  const night = useNightForeground();
  const [dateFilter, setDateFilter] = useState<MindMapDateFilter>('all');
  const [customRange, setCustomRange] = useState<CustomDateRange>(null);
  const [lock, setLock] = useState<{ reason: BrainMapLockReason; themeTitle?: string } | null>(
    null
  );
  const { height: tabBarHeight } = useTabBarInsets();
  const isPro = useIsPro();
  const range = useMemo(() => dateBounds(dateFilter, customRange), [customRange, dateFilter]);
  const { map, bobbles, tasks, isLoading, isRefetching, refetch } = useThemeBrainMap(range);
  const hasAnyContent = bobbles.some((bobble) => !bobble.archived) || tasks.length > 0;

  const changeDateFilter = (filter: MindMapDateFilter, nextRange?: CustomDateRange) => {
    setDateFilter(filter);
    if (nextRange !== undefined) setCustomRange(nextRange);
  };

  const requirePro = (reason: BrainMapLockReason, themeTitle?: string) => {
    if (isPro) return true;
    setLock({ reason, themeTitle });
    return false;
  };

  const openTheme = (theme: ThemeMapTheme) => {
    if (!requirePro('theme', theme.title)) return;
    router.push({ pathname: '/theme/[themeId]', params: { themeId: theme.id } } as Href);
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 8,
          paddingBottom: tabBarHeight + 8,
        },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: night.text ?? colors.text }]}>Brain Map</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ask the map"
          onPress={() => {
            if (!requirePro('ask')) return;
            router.push('/theme/ask' as Href);
          }}
          style={({ pressed }) => [
            styles.askButton,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && styles.pressed,
          ]}
        >
          <Text style={[styles.askButtonText, { color: colors.primary }]}>Ask</Text>
        </Pressable>
      </View>

      {isLoading ? (
        <ScreenLoading label="Loading your brain map…" />
      ) : !hasAnyContent ? (
        <View style={styles.empty}>
          <View style={[styles.iconWrap, { backgroundColor: colors.surface }]}>
            <Image source={MINDMAP_ICON} style={styles.icon} contentFit="contain" />
          </View>
          <Text style={[styles.title, { color: night.text ?? colors.text }]}>Your Brain Map</Text>
          <Text style={[styles.subtitle, { color: night.textSecondary ?? colors.textSecondary }]}>
            Capture a Bobble to grow your map. Related thoughts gather into themes you can open and
            act on.
          </Text>
        </View>
      ) : (
        <View style={styles.mapContent}>
          <DateRangeFilter
            value={dateFilter}
            customRange={customRange}
            onChange={changeDateFilter}
          />
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching && !isLoading}
                onRefresh={() => void refetch()}
                tintColor={colors.primary}
              />
            }
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                requirePro('insight');
              }}
              style={[styles.card, { backgroundColor: colors.surface }]}
            >
              <Text style={[styles.kicker, { color: colors.primary }]}>
                {isPro ? 'This week' : 'This week · Pro'}
              </Text>
              <Text
                style={[
                  styles.cardTitle,
                  { color: colors.text },
                  !isPro && styles.blurred,
                ]}
              >
                {isPro ? map.insight.title : 'Your weekly insight is ready.'}
              </Text>
              <Text style={[styles.cardSub, { color: colors.textSecondary }]}>
                {isPro ? map.insight.detail : 'Upgrade to see your weekly insight.'}
              </Text>
            </Pressable>

            {map.themes.length ? (
              <PinchZoomMindMap>
                <ThemeMap map={map} onPressTheme={openTheme} />
              </PinchZoomMindMap>
            ) : (
              <View style={styles.filteredEmpty}>
                <CalendarDays size={40} color={colors.primary} />
                <Text style={[styles.title, { color: night.text ?? colors.text }]}>
                  No bobbles here
                </Text>
                <Text
                  style={[styles.subtitle, { color: night.textSecondary ?? colors.textSecondary }]}
                >
                  Try another time period or choose different dates.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDateFilter('all')}
                  style={[styles.showAllButton, { backgroundColor: colors.primary }]}
                >
                  <Text style={styles.showAllText}>Show all bobbles</Text>
                </Pressable>
              </View>
            )}

            {map.extraThemes.length ? (
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <Text style={[styles.kicker, { color: colors.primary }]}>More themes</Text>
                {map.extraThemes.map((theme) => (
                  <Pressable
                    key={theme.id}
                    onPress={() => openTheme(theme)}
                    style={styles.row}
                  >
                    <Text style={[styles.rowTitle, { color: colors.text }]}>{theme.title}</Text>
                    <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                      {theme.looping ? 'Looping' : `${theme.openCount} open`}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {map.loops.length ? (
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <Text style={[styles.kicker, { color: colors.primary }]}>
                  {isPro ? 'Keeps coming back' : 'Keeps coming back · Pro'}
                </Text>
                {map.loops.map((loop) => (
                  <Pressable
                    key={loop.id}
                    onPress={() => {
                      if (!requirePro('loop')) return;
                      router.push({
                        pathname: '/theme/[themeId]',
                        params: { themeId: loop.themeId },
                      } as Href);
                    }}
                    style={styles.row}
                  >
                    <View style={styles.rowCopy}>
                      <Text style={[styles.rowTitle, { color: colors.text }]}>{loop.title}</Text>
                      <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                        Mentioned {loop.mentions} times
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </ScrollView>
        </View>
      )}

      <ProLockSheet
        visible={lock !== null}
        reason={lock?.reason ?? 'theme'}
        themeTitle={lock?.themeTitle}
        onClose={() => setLock(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitle: {
    ...Typography.heading,
    fontSize: 28,
    lineHeight: 36,
  },
  askButton: {
    minHeight: 38,
    justifyContent: 'center',
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
  },
  askButtonText: {
    ...Typography.button,
    fontSize: 14,
    lineHeight: 18,
  },
  scrollContent: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 24,
    gap: 12,
  },
  mapContent: {
    flex: 1,
  },
  card: {
    width: '100%',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 6,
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
  blurred: {
    opacity: 0.35,
  },
  row: {
    paddingVertical: 8,
    gap: 2,
  },
  rowCopy: {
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
  filteredEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 24,
  },
  showAllButton: {
    minHeight: 42,
    justifyContent: 'center',
    borderRadius: 21,
    marginTop: 4,
    paddingHorizontal: 18,
  },
  showAllText: {
    ...Typography.button,
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 17,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 40,
    paddingHorizontal: 8,
  },
  iconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: '#9F52F2',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
  },
  icon: {
    width: 44,
    height: 44,
  },
  title: {
    ...Typography.heading,
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 300,
  },
  pressed: {
    opacity: 0.72,
  },
});
