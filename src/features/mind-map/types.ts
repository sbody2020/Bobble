export type MindMapTaskNodePosition =
  | 'top'
  | 'left'
  | 'right'
  | 'bottom-left'
  | 'bottom-right';

export interface MindMapTaskNode {
  id: string;
  title: string;
  subtitle: string;
  sourceTaskId?: string;
  position: MindMapTaskNodePosition;
  backgroundColor?: string;
  lineColor?: string;
}

export interface MindMapCluster {
  _id: string;
  user: string;
  bobble?: string;
  sourceBobbleId: string;
  captureAt: string;
  centerTitle: string;
  bobbleTitleSnapshot: string;
  taskNodes: MindMapTaskNode[];
  createdAt: string;
  updatedAt: string;
}

export type ThemeMapPosition = MindMapTaskNodePosition;

export interface ThemeMapBobble {
  id: string;
  title: string;
  createdAt: string;
  durationSec: number;
}

export interface ThemeMapTask {
  id: string;
  title: string;
  notes?: string;
  dueAt?: string | null;
  done: boolean;
  bobbleId?: string;
}

export interface ThemeMapTheme {
  id: string;
  title: string;
  summary: string;
  nextStep: string;
  nextTaskId?: string;
  openCount: number;
  looping: boolean;
  bobbles: ThemeMapBobble[];
  tasks: ThemeMapTask[];
  connectedThemeIds: string[];
  position: ThemeMapPosition;
  backgroundColor: string;
  lineColor: string;
}

export interface ThemeMapLoop {
  id: string;
  title: string;
  mentions: number;
  themeId: string;
}

export interface ThemeMapInsight {
  title: string;
  detail: string;
}

export interface ThemeMapConnection {
  fromThemeId: string;
  toThemeId: string;
}

export interface ThemeBrainMap {
  themes: ThemeMapTheme[];
  extraThemes: ThemeMapTheme[];
  loops: ThemeMapLoop[];
  insight: ThemeMapInsight;
  connections: ThemeMapConnection[];
}

export interface ThemeMapOverrides {
  names: Record<string, string>;
  merges: Record<string, string>;
  itemThemes: Record<string, string>;
  customThemes: { id: string; title: string }[];
}

export const EMPTY_THEME_OVERRIDES: ThemeMapOverrides = {
  names: {},
  merges: {},
  itemThemes: {},
  customThemes: [],
};
