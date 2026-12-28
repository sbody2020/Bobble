import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { mindMapApi } from '@/src/api';
import {
  buildThemeBrainMap,
  type DateRange,
} from '@/src/features/mind-map/build-theme-map';
import {
  loadThemeOverrides,
  saveThemeOverrides,
} from '@/src/features/mind-map/theme-overrides';
import {
  EMPTY_THEME_OVERRIDES,
  type ThemeMapOverrides,
} from '@/src/features/mind-map/types';
import { useAllBobbles } from '@/src/hooks/bobbles';
import { useTasks } from '@/src/hooks/tasks';
import { useIsPro } from '@/src/hooks/use-subscription';
import { queryKeys } from '@/src/services/query-keys';
import { useAppStore } from '@/src/store/app-store';

export function useMindMapClusters(enabled = true) {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isPro = useIsPro();

  return useQuery({
    queryKey: queryKeys.mindMap.list,
    queryFn: () => mindMapApi.listMindMapClusters(),
    enabled: enabled && isAuthenticated && isPro,
    staleTime: 30_000,
  });
}

export function useInvalidateMindMap() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: queryKeys.mindMap.all });
  };
}

function useThemeOverrides() {
  const userId = useAppStore((s) => s.user?._id ?? (s.isGuest ? 'guest' : 'anon'));
  return useQuery({
    queryKey: queryKeys.mindMap.overrides(userId),
    queryFn: () => loadThemeOverrides(userId),
    staleTime: 30_000,
  });
}

export function useThemeBrainMap(range: DateRange = null) {
  const bobblesQuery = useAllBobbles();
  const tasksQuery = useTasks('all');
  const overridesQuery = useThemeOverrides();

  const map = useMemo(
    () =>
      buildThemeBrainMap({
        bobbles: bobblesQuery.data ?? [],
        tasks: tasksQuery.data ?? [],
        overrides: overridesQuery.data ?? EMPTY_THEME_OVERRIDES,
        range,
      }),
    [bobblesQuery.data, overridesQuery.data, range, tasksQuery.data]
  );

  const refetch = async () => {
    await Promise.all([bobblesQuery.refetch(), tasksQuery.refetch(), overridesQuery.refetch()]);
  };

  return {
    map,
    bobbles: bobblesQuery.data ?? [],
    tasks: tasksQuery.data ?? [],
    overrides: overridesQuery.data ?? EMPTY_THEME_OVERRIDES,
    isLoading: bobblesQuery.isLoading || tasksQuery.isLoading || overridesQuery.isLoading,
    isRefetching: bobblesQuery.isRefetching || tasksQuery.isRefetching,
    isError: bobblesQuery.isError || tasksQuery.isError,
    refetch,
  };
}

export function useSaveThemeOverrides() {
  const qc = useQueryClient();
  const userId = useAppStore((s) => s.user?._id ?? (s.isGuest ? 'guest' : 'anon'));

  return useMutation({
    mutationFn: async (overrides: ThemeMapOverrides) => {
      await saveThemeOverrides(userId, overrides);
      return overrides;
    },
    onSuccess: (overrides) => {
      qc.setQueryData(queryKeys.mindMap.overrides(userId), overrides);
    },
  });
}
