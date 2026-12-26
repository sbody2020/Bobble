import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

export const WalkthroughContext = createContext<Map<string, View> | null>(null);

export function WalkthroughTarget({
  id,
  children,
  ...props
}: ViewProps & { id: string; children: ReactNode }) {
  const targets = useContext(WalkthroughContext);
  const ref = useRef<View>(null);
  useEffect(() => {
    const view = ref.current;
    if (view) targets?.set(id, view);
    return () => {
      if (targets?.get(id) === view) targets.delete(id);
    };
  }, [id, targets]);
  return (
    <View {...props} ref={ref} collapsable={false}>
      {children}
    </View>
  );
}
