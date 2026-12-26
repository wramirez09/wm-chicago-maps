import {useRef} from 'react';
import {Animated, PanResponder} from 'react-native';

/** Pulled at least this far, a sheet goes the way it was pulled. */
const PULL = 50;

/** Lets a sheet be pulled down and up by its handle. */
export function usePull(onDown: (down: boolean) => void) {
  const pulled = useRef(new Animated.Value(0)).current;
  const onDownRef = useRef(onDown);
  onDownRef.current = onDown;
  const {panHandlers} = useRef(
    PanResponder.create({
      // A tap stays a tap; only a clear pull up or down is ours.
      onMoveShouldSetPanResponder: (_, {dx, dy}) => Math.abs(dy) > 6 && Math.abs(dy) > Math.abs(dx),
      onPanResponderMove: (_, {dy}) => pulled.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, {dy}) => {
        if (Math.abs(dy) > PULL) {
          onDownRef.current(dy > 0);
        }
        Animated.spring(pulled, {toValue: 0, useNativeDriver: true, bounciness: 0}).start();
      },
      onPanResponderTerminate: () => pulled.setValue(0),
    }),
  ).current;
  return {panHandlers, translateY: pulled};
}
