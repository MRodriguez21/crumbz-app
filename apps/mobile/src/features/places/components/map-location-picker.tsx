import { Camera, Map, type CameraRef, type MapRef } from '@maplibre/maplibre-react-native';
import { ArrowLeft, ChevronLeft, LocateFixed, MapPin } from 'lucide-react-native';
import { useRef, useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { radius, space, touchTarget, useColors } from '@/theme';

import { getCurrentLocation, type Coords } from '../location';

const STYLE_LIGHT = 'https://tiles.openfreemap.org/styles/positron';
const STYLE_DARK = 'https://tiles.openfreemap.org/styles/dark';
const OSM_COPYRIGHT = 'https://www.openstreetmap.org/copyright';
const CARACAS_CENTER = { lat: 10.49, lng: -66.87 };

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

/** Same bounding box enforced by `placeCreateSchema` and `create_place()`. */
function isInVenezuela(lat: number, lng: number) {
  return lat >= 0.5 && lat <= 12.6 && lng >= -73.5 && lng <= -59.5;
}

type Props = {
  visible: boolean;
  initial?: Coords | null;
  onCancel: () => void;
  onConfirm: (coords: Coords) => void;
};

/**
 * Full-screen MapLibre picker so users can pin a venue from anywhere without having to
 * stand physically inside it. Reuses OpenFreeMap vector tiles (no Google Maps billing).
 */
export function MapLocationPicker({ visible, initial, onCancel, onConfirm }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const dark = useColorScheme() === 'dark';
  const cameraRef = useRef<CameraRef>(null);
  const mapRef = useRef<MapRef>(null);

  const start = initial ?? CARACAS_CENTER;
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: start.lat,
    lng: start.lng,
  });
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string>();

  const valid = isInVenezuela(center.lat, center.lng);

  const centerOnMe = async () => {
    setLocating(true);
    setGpsError(undefined);
    const result = await getCurrentLocation();
    setLocating(false);
    if (result.ok) {
      const next = { lat: result.coords.lat, lng: result.coords.lng };
      setCenter(next);
      void cameraRef.current?.flyTo({ center: [next.lng, next.lat], zoom: 16, duration: 500 });
    } else {
      setGpsError(result.message);
    }
  };

  const confirm = async () => {
    // Read the exact center right on confirm in case momentum panning just settled.
    let picked = center;
    try {
      const latest = await mapRef.current?.getCenter();
      if (latest) picked = { lat: latest[1], lng: latest[0] };
    } catch {
      // Fall back to the last region-change center.
    }
    if (!isInVenezuela(picked.lat, picked.lng)) return;
    onConfirm({ lat: picked.lat, lng: picked.lng, accuracy: null });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
        <View style={[styles.appBar, { borderBottomColor: c.line }]}>
          <IconButton icon={BackIcon} accessibilityLabel="Cerrar mapa" onPress={onCancel} />
          <Text variant="title" accessibilityRole="header" style={styles.title}>
            Ubicación del local
          </Text>
          <IconButton
            icon={LocateFixed}
            accessibilityLabel="Centrar en mi ubicación actual"
            onPress={() => void centerOnMe()}
          />
        </View>

        <View style={styles.mapWrap}>
          <Map
            ref={mapRef}
            style={styles.map}
            mapStyle={dark ? STYLE_DARK : STYLE_LIGHT}
            logo={false}
            compass={false}
            touchRotate={false}
            touchPitch={false}
            attribution={false}
            onRegionDidChange={(e) => {
              const [lng, lat] = e.nativeEvent.center;
              setCenter({ lat, lng });
            }}
          >
            <Camera
              ref={cameraRef}
              initialViewState={{
                center: [start.lng, start.lat],
                zoom: initial ? 16 : 13,
              }}
            />
          </Map>

          {/* Fixed pin floating at the exact viewport center. */}
          <View pointerEvents="none" style={styles.centerPin}>
            <View style={styles.pinAnchor}>
              <MapPin size={32} color={c.text} fill={c.surfaceRaised} strokeWidth={2.2} />
            </View>
            <View style={[styles.dot, { backgroundColor: c.text }]} />
          </View>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Datos del mapa de OpenStreetMap"
            onPress={() => void Linking.openURL(OSM_COPYRIGHT)}
            style={[styles.attribution, { backgroundColor: c.background }]}
          >
            <Text variant="label" tone="textMuted">
              © OpenStreetMap
            </Text>
          </Pressable>
        </View>

        <View
          style={[
            styles.footer,
            {
              backgroundColor: c.background,
              borderTopColor: c.line,
              paddingBottom: Math.max(insets.bottom, space.md),
            },
          ]}
        >
          <View style={styles.meta}>
            <Text variant="bodySmall" tone={valid ? 'textMuted' : 'danger'}>
              {valid
                ? 'Mueve el mapa hasta dejar el punto justo sobre el local.'
                : 'El punto debe estar dentro de Venezuela.'}
            </Text>
            {gpsError ? (
              <Text variant="label" tone="danger">
                {gpsError}
              </Text>
            ) : (
              <Text variant="label" tone="textMuted" tabular>
                {`${center.lat.toFixed(4).replace('.', ',')} · ${center.lng.toFixed(4).replace('.', ',')}`}
              </Text>
            )}
          </View>

          <View style={styles.actions}>
            <Button
              label={locating ? 'Buscando ubicación…' : 'Usar esta ubicación'}
              variant="inverse"
              disabled={!valid || locating}
              onPress={() => void confirm()}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.xs,
    borderBottomWidth: 1,
  },
  title: { flex: 1 },
  mapWrap: { flex: 1, position: 'relative' },
  map: { flex: 1 },
  centerPin: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Shift the pin upward so its bottom tip lands directly on the center dot.
  pinAnchor: { transform: [{ translateY: -16 }] },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: -14,
  },
  attribution: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    minHeight: touchTarget,
    justifyContent: 'center',
    paddingHorizontal: space.sm,
    opacity: 0.85,
    borderTopLeftRadius: radius.sm,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    gap: space.md,
  },
  meta: { gap: space.xxs },
  actions: { flexDirection: 'row' },
});
