import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useSession } from '@/features/auth/auth-provider';
import { PersonRow } from '@/features/social/components/person-row';
import {
  useFollowList,
  usePublicProfile,
  useToggleFollow,
  type PersonSummary,
} from '@/features/social/queries';
import { space, touchTarget, useColors } from '@/theme';

const BackIcon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

/** Followers / Following tabs for any profile. */
export default function UserFollowsScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { session } = useSession();
  const { username, tab: initialTab, userId: paramUserId } = useLocalSearchParams<{
    username: string;
    tab?: 'followers' | 'following';
    userId?: string;
  }>();
  const [tab, setTab] = useState<'followers' | 'following'>(
    initialTab === 'following' ? 'following' : 'followers',
  );

  // Resolve userId from params or public profile lookup when opened via deep link.
  const { data: pub } = usePublicProfile(paramUserId ? undefined : username);
  const resolvedUserId = paramUserId ?? pub?.profile.id;
  const { data: people, isPending, isError, refetch } = useFollowList(resolvedUserId, tab);
  const toggleFollow = useToggleFollow();
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/user/${username}`));

  const handleToggle = (p: PersonSummary) => {
    toggleFollow.mutate({
      targetUserId: p.id,
      targetUsername: p.username,
      currentlyFollowing: p.is_following,
    });
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.background, paddingTop: insets.top }]}>
      <View style={styles.appBar}>
        <IconButton icon={BackIcon} accessibilityLabel="Volver" onPress={back} />
      </View>

      <Text variant="headline" accessibilityRole="header" style={styles.heading}>
        {`@${username}`}
      </Text>

      <View
        accessibilityRole="tablist"
        style={[styles.tabs, { borderTopColor: c.line, borderBottomColor: c.line }]}
      >
        <TabCell
          label="Seguidores"
          active={tab === 'followers'}
          onPress={() => setTab('followers')}
        />
        <TabCell
          label="Siguiendo"
          active={tab === 'following'}
          divided
          onPress={() => setTab('following')}
        />
      </View>

      <FlatList
        data={people ?? []}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          isPending ? (
            <View style={styles.center}>
              <ActivityIndicator color={c.textMuted} />
            </View>
          ) : isError ? (
            <Pressable accessibilityRole="button" onPress={() => refetch()} style={styles.empty}>
              <Text variant="bodySmall" tone="danger">
                No pudimos cargar la lista. Toca para reintentar.
              </Text>
            </Pressable>
          ) : (
            <View style={styles.empty}>
              <Text variant="bodySmall" tone="textMuted">
                {tab === 'followers'
                  ? 'Todavía no tiene seguidores.'
                  : 'Todavía no sigue a nadie.'}
              </Text>
            </View>
          )
        }
        renderItem={({ item, index }) => (
          <PersonRow
            person={item}
            isMe={item.id === session?.user.id}
            first={index === 0}
            busy={toggleFollow.isPending}
            onOpen={(u) => router.push(`/user/${u}`)}
            onToggleFollow={handleToggle}
          />
        )}
      />
    </View>
  );
}

function TabCell({
  label,
  active,
  divided,
  onPress,
}: {
  label: string;
  active: boolean;
  divided?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      android_ripple={{ color: c.pressed }}
      style={({ pressed }) => [
        styles.tab,
        divided && { borderLeftWidth: 1, borderLeftColor: c.line },
        { borderBottomColor: active ? c.text : 'transparent' },
        pressed && { backgroundColor: c.pressed },
      ]}
    >
      <Text variant={active ? 'bodyStrong' : 'body'} tone={active ? 'text' : 'textMuted'}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.xs,
  },
  heading: { paddingHorizontal: space.lg, paddingBottom: space.md },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1 },
  tab: {
    flex: 1,
    minHeight: touchTarget + space.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
  },
  list: { paddingHorizontal: space.lg, paddingBottom: space.xl },
  center: { paddingVertical: space.xl, alignItems: 'center' },
  empty: { paddingVertical: space.lg },
});
