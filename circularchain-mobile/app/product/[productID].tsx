import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { api, errorMessage } from '../../lib/api';

interface HistoryEntry {
  id?: string;
  status: string;
  timestamp: string;
  chain?: { status?: string };
}

interface Product {
  id: string;
  productID: string;
  name?: string;
  notes?: string;
  owner: string;
  currentStatus: string;
  createdAt: string;
  source?: string;
  history: HistoryEntry[];
  chain?: { status?: string; tokenId?: string | null; network?: string };
}

const STATUS_COLORS: Record<string, string> = {
  'Like New': '#10B981',
  'Needs Refurbishment': '#F59E0B',
  Recycle: '#EF4444',
  'Returned - Pending Inspection': '#3B82F6',
};
const statusColor = (status: string) => STATUS_COLORS[status] || '#8B5CF6';

const formatDate = (value: string) =>
  new Date(value).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function chainLabel(chain?: Product['chain']) {
  switch (chain?.status) {
    case 'confirmed':
      return `On-chain${chain.tokenId != null ? ` · passport #${chain.tokenId}` : ''}`;
    case 'pending':
      return 'Being recorded on-chain…';
    case 'failed':
      return 'On-chain recording failed';
    default:
      return 'Off-chain record';
  }
}

export default function ProductScreen() {
  const { productID } = useLocalSearchParams<{ productID: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      api
        .get('/returns', { params: { productID } })
        .then((res) => {
          if (!active) return;
          setProduct(res.data[0] || null);
          setError(res.data[0] ? null : `No product found with ID ${productID}.`);
        })
        .catch((err) => active && setError(errorMessage(err, 'Could not load this product.')))
        .finally(() => active && setLoading(false));
      return () => {
        active = false;
      };
    }, [productID])
  );

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#1F2937', '#374151']} style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back" style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {productID}
        </Text>
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#3B82F6" />
        </View>
      ) : error || !product ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color="#9CA3AF" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            {product.name ? <Text style={styles.name}>{product.name}</Text> : null}
            <View style={[styles.statusBadge, { backgroundColor: statusColor(product.currentStatus) }]}>
              <Text style={styles.statusText}>{product.currentStatus}</Text>
            </View>
            <Row label="Owner" value={product.owner} />
            <Row label="Registered" value={formatDate(product.createdAt)} />
            {product.source ? <Row label="Source" value={product.source} /> : null}
            <Row label="Blockchain" value={chainLabel(product.chain)} />
            {product.notes ? <Text style={styles.notes}>{product.notes}</Text> : null}
          </View>

          <Text style={styles.sectionTitle}>Activity History</Text>
          <View style={styles.card}>
            {product.history.map((entry, index) => (
              <View key={entry.id || index} style={[styles.historyRow, index > 0 && styles.historyDivider]}>
                <View style={[styles.dot, { backgroundColor: statusColor(entry.status) }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.historyStatus}>{entry.status}</Text>
                  <Text style={styles.historyTime}>{formatDate(entry.timestamp)}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 18 },
  backButton: { padding: 4, marginRight: 12 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: 'bold', color: '#fff' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorText: { marginTop: 12, fontSize: 16, color: '#6B7280', textAlign: 'center' },
  content: { padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 },
  name: { fontSize: 18, fontWeight: '600', color: '#111827', marginBottom: 10 },
  statusBadge: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 14 },
  statusText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  rowLabel: { color: '#6B7280', fontSize: 14 },
  rowValue: { color: '#111827', fontSize: 14, fontWeight: '500', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
  notes: { marginTop: 10, color: '#374151', fontSize: 14, lineHeight: 20 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', color: '#374151', marginBottom: 10 },
  historyRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  historyDivider: { borderTopWidth: 1, borderTopColor: '#F3F4F6' },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 12 },
  historyStatus: { fontSize: 15, fontWeight: '500', color: '#111827' },
  historyTime: { fontSize: 13, color: '#6B7280', marginTop: 2 },
});
