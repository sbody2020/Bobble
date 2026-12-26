import { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { WalkthroughCard } from './walkthrough-card';
import type { SpotlightBounds } from './walkthrough-steps';

type Props = React.ComponentProps<typeof WalkthroughCard> & { bounds: SpotlightBounds | null };

const SHADE_COLOR = 'rgba(15, 10, 30, 0.68)';
const SPOTLIGHT_RADIUS = 24;

/** Full-screen rectangle with a rounded-rectangle hole (even-odd fill). */
function spotlightPath(
  width: number,
  height: number,
  x: number,
  y: number,
  right: number,
  end: number
): string {
  const r = Math.max(0, Math.min(SPOTLIGHT_RADIUS, (right - x) / 2, (end - y) / 2));
  return [
    `M0 0H${width}V${height}H0Z`,
    `M${x + r} ${y}H${right - r}A${r} ${r} 0 0 1 ${right} ${y + r}`,
    `V${end - r}A${r} ${r} 0 0 1 ${right - r} ${end}`,
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${end - r}`,
    `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`,
  ].join('');
}

export function WalkthroughOverlay({ bounds, ...props }: Props) {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [cardHeight, setCardHeight] = useState(0);
  const top = insets.top + 12;
  const bottom = size.height - insets.bottom - 12;
  const x = Math.max(0, (bounds?.x ?? 0) - 6);
  const y = Math.max(0, (bounds?.y ?? 0) - 6);
  const right = Math.min(size.width, (bounds?.x ?? 0) + (bounds?.width ?? 0) + 6);
  const end = Math.min(size.height, (bounds?.y ?? 0) + (bounds?.height ?? 0) + 6);
  const below = bottom - end - 12;
  const above = y - top - 12;
  const placeBelow = below >= cardHeight || below >= above;
  const available = bounds ? Math.max(0, placeBelow ? below : above) : bottom - top;
  const cardTop = bounds ? (placeBelow ? end + 12 : Math.max(top, y - cardHeight - 12)) : top;
  const shade = { position: 'absolute' as const, backgroundColor: SHADE_COLOR };
  // Transparent blockers keep taps outside the spotlight from reaching the screen;
  // the visible shade (with rounded cutout) is drawn by the Svg below.
  const blocker = { position: 'absolute' as const };
  return (
    <View style={{ flex: 1 }} onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}>
      {bounds ? (
        <>
          {size.width > 0 && (
            <Svg
              pointerEvents="none"
              width={size.width}
              height={size.height}
              style={{ position: 'absolute', top: 0, left: 0 }}
            >
              <Path
                d={spotlightPath(size.width, size.height, x, y, right, end)}
                fill={SHADE_COLOR}
                fillRule="evenodd"
              />
            </Svg>
          )}
          <View style={[blocker, { top: 0, left: 0, right: 0, height: y }]} />
          <View style={[blocker, { top: y, left: 0, width: x, height: end - y }]} />
          <View style={[blocker, { top: y, left: right, right: 0, height: end - y }]} />
          <View style={[blocker, { top: end, left: 0, right: 0, bottom: 0 }]} />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: right - x,
              height: end - y,
              borderWidth: 3,
              borderColor: '#C9AEFF',
              borderRadius: SPOTLIGHT_RADIUS,
            }}
          />
        </>
      ) : (
        <View style={[shade, { top: 0, bottom: 0, left: 0, right: 0 }]} />
      )}
      <ScrollView
        style={{ position: 'absolute', top: cardTop, left: 16, right: 16, maxHeight: available }}
        onContentSizeChange={(_, height) => setCardHeight(height)}
      >
        <WalkthroughCard {...props} />
      </ScrollView>
    </View>
  );
}
