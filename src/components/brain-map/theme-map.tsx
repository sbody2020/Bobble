import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import type { ThemeBrainMap, ThemeMapTheme } from '@/src/features/mind-map/types';
import { useNightForeground } from '@/src/hooks/use-night-foreground';
import { FontFamily, Typography } from '@/src/theme/fonts';

const MAX_WIDTH = 360;
const HEIGHT = 280;
const CENTER_W = 112;
const CENTER_H = 72;
const NODE_W = 104;
const NODE_H = 68;

type Point = { x: number; y: number };

function centerOf(pos: Point, w: number, h: number) {
  return { x: pos.x + w / 2, y: pos.y + h / 2 };
}

type ThemeMapProps = {
  map: ThemeBrainMap;
  onPressTheme: (theme: ThemeMapTheme) => void;
};

export function ThemeMap({ map, onPressTheme }: ThemeMapProps) {
  const night = useNightForeground();
  const { width: screenWidth } = useWindowDimensions();
  const canvasWidth = Math.min(MAX_WIDTH, screenWidth - 32);
  const centerPos = { x: (canvasWidth - CENTER_W) / 2, y: (HEIGHT - CENTER_H) / 2 };
  const layout: Record<ThemeMapTheme['position'], Point> = {
    top: { x: (canvasWidth - NODE_W) / 2, y: 8 },
    left: { x: 4, y: centerPos.y + (CENTER_H - NODE_H) / 2 },
    right: { x: canvasWidth - NODE_W - 4, y: centerPos.y + (CENTER_H - NODE_H) / 2 },
    'bottom-left': { x: 16, y: HEIGHT - NODE_H - 12 },
    'bottom-right': { x: canvasWidth - NODE_W - 16, y: HEIGHT - NODE_H - 12 },
  };
  const center = centerOf(centerPos, CENTER_W, CENTER_H);
  const placed = map.themes.map((theme) => ({
    theme,
    pos: layout[theme.position] ?? layout.top,
  }));
  const byId = new Map(placed.map((item) => [item.theme.id, item]));

  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, night.text ? { color: night.text } : null]}>Your themes</Text>
      <View style={[styles.canvas, { width: canvasWidth, height: HEIGHT }]}>
        <Svg width={canvasWidth} height={HEIGHT} style={StyleSheet.absoluteFill}>
          {placed.map(({ theme, pos }) => {
            const tip = centerOf(pos, NODE_W, NODE_H);
            return (
              <Line
                key={`spoke-${theme.id}`}
                x1={center.x}
                y1={center.y}
                x2={tip.x}
                y2={tip.y}
                stroke={theme.lineColor}
                strokeWidth={2}
              />
            );
          })}
          {map.connections.map((connection) => {
            const from = byId.get(connection.fromThemeId);
            const to = byId.get(connection.toThemeId);
            if (!from || !to) return null;
            const a = centerOf(from.pos, NODE_W, NODE_H);
            const b = centerOf(to.pos, NODE_W, NODE_H);
            return (
              <Line
                key={`link-${connection.fromThemeId}-${connection.toThemeId}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#C4B5FD"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
            );
          })}
        </Svg>

        <View
          style={[
            styles.centerNode,
            { left: centerPos.x, top: centerPos.y, width: CENTER_W, height: CENTER_H },
          ]}
        >
          <Text style={styles.centerTitle}>You</Text>
        </View>

        {placed.map(({ theme, pos }) => (
          <Pressable
            key={theme.id}
            accessibilityRole="button"
            accessibilityLabel={`${theme.title}, ${theme.looping ? 'looping' : `${theme.openCount} open`}`}
            onPress={() => onPressTheme(theme)}
            style={[
              styles.themeNode,
              {
                left: pos.x,
                top: pos.y,
                width: NODE_W,
                height: NODE_H,
                backgroundColor: theme.backgroundColor,
              },
            ]}
          >
            <Text style={styles.themeTitle} numberOfLines={1}>
              {theme.title}
            </Text>
            <Text style={styles.themeMeta} numberOfLines={1}>
              {theme.looping ? 'Looping' : `${theme.openCount} open`}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    width: '100%',
  },
  label: {
    ...Typography.heading,
    fontFamily: FontFamily.bold,
    fontSize: 15,
    lineHeight: 20,
    color: '#111111',
    marginBottom: 4,
  },
  canvas: {
    position: 'relative',
  },
  centerNode: {
    position: 'absolute',
    borderRadius: 18,
    backgroundColor: '#C4B5FD',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  centerTitle: {
    ...Typography.heading,
    fontSize: 16,
    lineHeight: 20,
    color: '#4C1D95',
    textAlign: 'center',
  },
  themeNode: {
    position: 'absolute',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  themeTitle: {
    ...Typography.heading,
    fontSize: 13,
    lineHeight: 16,
    color: '#3B2F4A',
  },
  themeMeta: {
    ...Typography.body,
    fontSize: 11,
    lineHeight: 14,
    color: '#6B5B7A',
    marginTop: 2,
  },
});
