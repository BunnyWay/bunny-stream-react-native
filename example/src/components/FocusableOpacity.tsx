import type { PressableProps, StyleProp, ViewStyle } from 'react-native';

import * as React from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { colors } from '../theme/colors';

type FocusableOpacityProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  /** Opacity while pressed, like `TouchableOpacity`. Default: 0.2. */
  activeOpacity?: number;
  children?: React.ReactNode;
};

/**
 * Pressable that fades while pressed (like `TouchableOpacity`) and draws a
 * focus outline while it has focus. On Android TV the D-pad moves focus
 * between pressables, and without a visible outline it is impossible to tell
 * which one Enter would press. The outline does not affect layout, so phones
 * and tablets look unchanged.
 *
 * Built on `Pressable` because React Native's `TouchableOpacity` does not
 * forward `onFocus` / `onBlur`.
 */
export function FocusableOpacity({
  style,
  activeOpacity = 0.2,
  onFocus,
  onBlur,
  children,
  ...props
}: FocusableOpacityProps) {
  const [focused, setFocused] = React.useState(false);
  return (
    <Pressable
      {...props}
      style={({ pressed }) => [
        style,
        pressed && { opacity: activeOpacity },
        focused && focusStyles.outline,
      ]}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
    >
      {children}
    </Pressable>
  );
}

const focusStyles = StyleSheet.create({
  outline: {
    outlineColor: colors.onSurface,
    outlineStyle: 'solid',
    outlineWidth: 3,
    outlineOffset: 2,
  },
});
