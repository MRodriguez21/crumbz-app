import { whatsappLink } from '@crumbz/shared';
import { AtSign, MessageCircle, Plus } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { track } from '@/lib/analytics';
import { space, useColors } from '@/theme';

type Props = {
  whatsapp?: string | null;
  instagram?: string | null;
  analytics?: { placeId: string; cityId?: number | null; areaId?: number | null };
  onPublish: () => void;
};

/**
 * Fixed bottom actions, two equal pills. WhatsApp is the only filled (proof-colored) action;
 * without it, Instagram takes the contact slot in ink, so delivery-only places keep their
 * order channel at hand.
 */
export function PlaceActionBar({ whatsapp, instagram, analytics, onPublish }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const ctx = analytics
    ? { place_id: analytics.placeId, city_id: analytics.cityId, area_id: analytics.areaId }
    : {};

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: c.background,
          borderTopColor: c.line,
          paddingBottom: Math.max(insets.bottom, space.md),
        },
      ]}
    >
      {whatsapp ? (
        <Button
          label="WhatsApp"
          icon={MessageCircle}
          variant="proof"
          onPress={() => {
            track('whatsapp_clicked', ctx);
            void Linking.openURL(whatsappLink(whatsapp));
          }}
        />
      ) : instagram ? (
        <Button
          label="Instagram"
          icon={AtSign}
          variant="outline"
          onPress={() => {
            track('instagram_clicked', ctx);
            void Linking.openURL(`https://instagram.com/${instagram}`);
          }}
        />
      ) : null}
      <Button label="Publicar visita" icon={Plus} variant="outline" onPress={onPublish} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: 1,
  },
});
