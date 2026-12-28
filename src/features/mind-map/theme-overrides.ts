import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  EMPTY_THEME_OVERRIDES,
  type ThemeMapOverrides,
} from '@/src/features/mind-map/types';

function storageKey(userId: string) {
  return `bobble.brain-map.overrides.${userId}`;
}

function asRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string'
    )
  );
}

export async function loadThemeOverrides(userId: string): Promise<ThemeMapOverrides> {
  try {
    const raw = await AsyncStorage.getItem(storageKey(userId));
    if (!raw) return EMPTY_THEME_OVERRIDES;
    const parsed = JSON.parse(raw) as Partial<ThemeMapOverrides>;
    return {
      names: asRecord(parsed.names),
      merges: asRecord(parsed.merges),
      itemThemes: asRecord(parsed.itemThemes),
      customThemes: Array.isArray(parsed.customThemes)
        ? parsed.customThemes.filter(
            (theme): theme is { id: string; title: string } =>
              Boolean(theme && typeof theme.id === 'string' && typeof theme.title === 'string')
          )
        : [],
    };
  } catch {
    return EMPTY_THEME_OVERRIDES;
  }
}

export async function saveThemeOverrides(userId: string, overrides: ThemeMapOverrides) {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(overrides));
}

export function bobbleItemKey(id: string) {
  return `bobble:${id}`;
}

export function taskItemKey(id: string) {
  return `task:${id}`;
}
