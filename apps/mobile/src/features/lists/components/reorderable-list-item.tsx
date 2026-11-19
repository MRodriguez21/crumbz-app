import { ArrowDown, ArrowUp, GripVertical, X } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/text';
import { placeMeta } from '@/features/places/components/place-row';
import { radius, space, touchTarget, useColors } from '@/theme';

import type { ListItemRow } from '../queries';

/** Approximate row height used to translate vertical drag distance into index steps. */
const DRAG_ROW_STEP = 64;

type Props = {
  item: ListItemRow;
  index: number;
  total: number;
  isRanked: boolean;
  first: boolean;
  onOpenPlace: (slug: string) => void;
  onMoveTo: (targetIndex: number) => void;
  onRemove: () => void;
};

/**
 * One item in a personal list. Supports both reordering methods approved for Phase 5:
 * 1. Drag-and-drop via the left grip handle (Gesture.Pan + Reanimated).
 * 2. Accessible one-tap "Subir" / "Bajar" controls on the right.
 */
export function ReorderableListItem({
  item,
  index,
  total,
  isRanked,
  first,
  onOpenPlace,
  onMoveTo,
  onRemove,
}: Props) {
  const c = useColors();
  const translateY = useSharedValue(0);
  const dragging = useSharedValue(false);

  const place = item.place;
  const name = place?.name ?? 'Lugar';
  const meta = place ? placeMeta(place.kind, place.service_modes, place.area?.name) : '';

  const finishDrag = (dy: number) => {
    const delta = Math.round(dy / DRAG_ROW_STEP);
    if (delta !== 0) {
      const target = Math.max(0, Math.min(total - 1, index + delta));
      if (target !== index) onMoveTo(target);
    }
  };

  const pan = Gesture.Pan()
    .activateAfterLongPress(120)
    .onStart(() => {
      dragging.value = true;
    })
    .onUpdate((e) => {
      translateY.value = e.translationY;
    })
    .onEnd((e) => {
      const dy = e.translationY;
      translateY.value = withTiming(0, { duration: 150 });
      dragging.value = false;
      runOnJS(finishDrag)(dy);
    })
    .onFinalize(() => {
      translateY.value = withTiming(0, { duration: 150 });
      dragging.value = false;
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    zIndex: dragging.value ? 10 : 0,
    backgroundColor: dragging.value ? c.surface : c.background,
  }));

  return (
    <Animated.View
      style={[
        styles.row,
        !first && { borderTopWidth: 1, borderTopColor: c.line },
        animatedStyle,
      ]}
    >
      <GestureDetector gesture={pan}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Arrastrar ${name}, posición ${index + 1} de ${total}`}
          style={styles.grip}
        >
          <GripVertical size={18} color={c.textMuted} strokeWidth={1.75} />
        </View>
      </GestureDetector>

      {isRanked ? (
        <Text variant="title" tabular style={styles.rank}>
          {`#${index + 1}`}
        </Text>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[isRanked ? `Puesto ${index + 1}` : null, name, meta]
          .filter(Boolean)
          .join(', ')}
        disabled={!place?.slug}
        onPress={() => place?.slug && onOpenPlace(place.slug)}
        android_ripple={{ color: c.pressed }}
        style={({ pressed }) => [styles.main, pressed && { backgroundColor: c.pressed }]}
      >
        <Text variant="bodyStrong" numberOfLines={1}>
          {name}
        </Text>
        {meta ? (
          <Text variant="label" tone="textMuted" numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        {item.note ? (
          <Text variant="bodySmall" tone="textMuted" numberOfLines={2}>
            {item.note}
          </Text>
        ) : null}
      </Pressable>

      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Subir ${name}`}
          accessibilityState={{ disabled: index === 0 }}
          disabled={index === 0}
          onPress={() => onMoveTo(index - 1)}
          style={({ pressed }) => [
            styles.controlBtn,
            index === 0 && styles.disabled,
            pressed && { backgroundColor: c.pressed },
          ]}
        >
          <ArrowUp size={18} color={c.text} strokeWidth={1.75} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Bajar ${name}`}
          accessibilityState={{ disabled: index === total - 1 }}
          disabled={index === total - 1}
          onPress={() => onMoveTo(index + 1)}
          style={({ pressed }) => [
            styles.controlBtn,
            index === total - 1 && styles.disabled,
            pressed && { backgroundColor: c.pressed },
          ]}
        >
          <ArrowDown size={18} color={c.text} strokeWidth={1.75} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Quitar ${name} de la lista`}
          onPress={onRemove}
          style={({ pressed }) => [styles.controlBtn, pressed && { backgroundColor: c.pressed }]}
        >
          <X size={18} color={c.textMuted} strokeWidth={1.75} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: touchTarget + space.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  grip: {
    width: 36,
    minHeight: touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rank: { minWidth: 32, marginRight: space.xs },
  main: {
    flex: 1,
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingVertical: space.sm,
    paddingHorizontal: space.xs,
    gap: space.xxs,
    borderRadius: radius.sm,
  },
  controls: { flexDirection: 'row', alignItems: 'center' },
  controlBtn: {
    width: 44,
    height: touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.28 },
});
