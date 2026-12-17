import { FEEDBACK_STATUS_LABELS, FEEDBACK_TYPES, loc, tr, type FeedbackItem, type FeedbackStatus } from '@hdp/shared';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SegmentedTabs } from '@/components/SegmentedTabs';
import { dateTimeLabel } from '@/lib/dates';
import { getFeedbackList, setFeedbackStatus } from '@/lib/feedback';
import { colors, radius, space } from '@/theme/tokens';

type Filter = 'open' | 'done' | 'all';

/** Solo administradores: sugerencias que ha enviado la gente. */
export default function FeedbackInboxScreen() {
  const [items, setItems] = useState<FeedbackItem[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>('open');

  const load = useCallback(async () => {
    setError('');
    try {
      setItems((await getFeedbackList()).items);
    } catch (err) {
      setError(err instanceof Error ? err.message : tr('No se pudo cargar.', "Couldn't load."));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const change = async (item: FeedbackItem, status: FeedbackStatus) => {
    setItems((list) => list?.map((i) => (i.id === item.id ? { ...i, status } : i)) ?? null);
    try {
      await setFeedbackStatus(item.id, status);
    } catch (err) {
      Alert.alert(tr('No se pudo guardar', "Couldn't save"), err instanceof Error ? err.message : '');
      void load();
    }
  };

  const shown = (items ?? []).filter((i) => (filter === 'all' ? true : filter === 'done' ? i.status === 'done' : i.status !== 'done'));
  const newCount = (items ?? []).filter((i) => i.status === 'new').length;

  if (!items && !error) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.moss} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <SegmentedTabs
          options={[
            { value: 'open', label: newCount ? tr(`Pendientes · ${newCount}`, `To do · ${newCount}`) : tr('Pendientes', 'To do') },
            { value: 'done', label: tr('Hechas', 'Done') },
            { value: 'all', label: tr('Todas', 'All') },
          ]}
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
        />
      </View>
      {error ? (
        <View style={styles.padded}>
          <AppText color={colors.ember}>{error}</AppText>
          <Button label={tr('Reintentar', 'Retry')} variant="outline" onPress={load} />
        </View>
      ) : null}
      <FlatList
        data={shown}
        keyExtractor={(i) => i.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
        ListEmptyComponent={
          <AppText center color={colors.barkSoft}>
            {tr('No hay nada por aquí.', 'Nothing here.')}
          </AppText>
        }
        renderItem={({ item }) => <FeedbackCard item={item} onChange={change} />}
      />
    </View>
  );
}

function FeedbackCard({ item, onChange }: { item: FeedbackItem; onChange: (i: FeedbackItem, s: FeedbackStatus) => void }) {
  const kind = FEEDBACK_TYPES.find((t) => t.value === item.type);
  return (
    <Card>
      <View style={styles.row}>
        <AppText variant="label" color={colors.mossDeep} style={styles.flex}>
          {kind ? loc(kind) : item.type}
        </AppText>
        <View style={[styles.badge, item.status === 'new' && styles.badgeNew, item.status === 'done' && styles.badgeDone]}>
          <AppText variant="small" color={item.status === 'new' ? colors.vellum : colors.bark}>
            {FEEDBACK_STATUS_LABELS[item.status]}
          </AppText>
        </View>
      </View>
      <AppText selectable>{item.message}</AppText>
      <AppText variant="small" color={colors.barkSoft}>
        {[item.userName ?? tr('Cuenta borrada', 'Deleted account'), dateTimeLabel(item.createdAt), item.lang.toUpperCase(), item.appVersion, item.platform]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
      {item.email ? (
        <Pressable onPress={() => void Linking.openURL(`mailto:${item.email}?subject=${encodeURIComponent('Hospital de Plantas')}`)}>
          <AppText variant="small" color={colors.moss} style={styles.underline}>
            ✉ {item.email}
          </AppText>
        </Pressable>
      ) : null}
      <View style={styles.actions}>
        {item.status !== 'read' ? (
          <Button label={item.status === 'new' ? tr('Marcar leída', 'Mark read') : tr('Reabrir', 'Reopen')} variant="ghost" onPress={() => onChange(item, 'read')} />
        ) : null}
        {item.status !== 'done' ? <Button label={tr('Hecha ✓', 'Done ✓')} variant="outline" onPress={() => onChange(item, 'done')} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: space.lg, paddingTop: space.md },
  padded: { padding: space.lg, gap: space.sm },
  list: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm, flexWrap: 'wrap' },
  underline: { textDecorationLine: 'underline' },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.parchmentDeep },
  badgeNew: { backgroundColor: colors.moss },
  badgeDone: { backgroundColor: colors.fern },
});
