import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { api, errorMessage } from '../../lib/api';
import { C, shadow, statusTone } from '../../lib/theme';
import { ProductTile, StatusPill } from '../../components/ui';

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

const formatDate = (value: string) =>
  new Date(value).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function chainLabel(chain?: Product['chain']) {
  switch (chain?.status) {
    case 'confirmed':
      return chain.tokenId != null ? `Passport #${chain.tokenId}` : 'On-chain';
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
    <SafeAreaView style={styles.container} edges={['top']}>
      <LinearGradient colors={['#D6E3FF', '#EEF3FB', '#DFF2E3']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} accessibilityLabel="Back" style={styles.roundButton}>
            <Ionicons name="chevron-back" size={22} color={C.navy} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Product</Text>
          <View style={{ width: 40 }} />
        </View>
        {product ? (
          <View style={styles.art}>
            <ProductTile product={product} size={88} />
          </View>
        ) : null}
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={C.blue} />
        </View>
      ) : error || !product ? (
        <View style={styles.center}>
          <Ionicons name="alert-circle-outline" size={40} color={C.text3} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        <ScrollView style={styles.sheet} contentContainerStyle={styles.content}>
          {product.name ? <Text style={styles.code}>{product.productID}</Text> : null}
          <Text style={styles.name}>{product.name || product.productID}</Text>
          <View style={styles.pills}>
            <StatusPill status={product.currentStatus} short={false} />
            <View style={[styles.chainPill, product.chain?.status === 'confirmed' && styles.chainPillOn]}>
              <Ionicons
                name={product.chain?.status === 'confirmed' ? 'shield-checkmark' : 'cloud-outline'}
                size={13}
                color={product.chain?.status === 'confirmed' ? C.blueDark : C.text2}
              />
              <Text style={[styles.chainText, product.chain?.status === 'confirmed' && { color: C.blueDark }]}>{chainLabel(product.chain)}</Text>
            </View>
          </View>

          <View style={styles.grid}>
            <Cell label="Owner" value={product.owner} />
            <Cell label="Registered" value={formatDate(product.createdAt)} />
            {product.source ? <Cell label="Source" value={product.source} /> : null}
            <Cell label="Events" value={String(product.history.length)} />
          </View>

          {product.notes ? (
            <View style={[styles.card, shadow]}>
              <Text style={styles.cellLabel}>Notes</Text>
              <Text style={styles.notes}>{product.notes}</Text>
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>Activity History</Text>
          <View style={[styles.card, shadow]}>
            {[...product.history].reverse().map((entry, index, all) => {
              const tone = statusTone(entry.status);
              return (
                <View key={entry.id || index} style={styles.historyRow}>
                  <View style={styles.rail}>
                    <View style={[styles.dot, { backgroundColor: tone.dot }]} />
                    {index < all.length - 1 ? <View style={styles.line} /> : null}
                  </View>
                  <View style={{ flex: 1, paddingBottom: index < all.length - 1 ? 16 : 0 }}>
                    <Text style={styles.historyStatus}>{entry.status}</Text>
                    <Text style={styles.historyTime}>{formatDate(entry.timestamp)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.cell, shadow]}>
      <Text style={styles.cellLabel}>{label}</Text>
      <Text style={styles.cellValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#D6E3FF' },
  header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roundButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  headerTitle: { fontSize: 16, fontWeight: '700', color: C.navy },
  art: { alignItems: 'center', marginTop: 18 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: C.canvas },
  errorText: { marginTop: 12, fontSize: 16, color: C.text3, textAlign: 'center' },
  sheet: { flex: 1, backgroundColor: C.canvas, marginTop: -24, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  content: { padding: 20, paddingTop: 22, paddingBottom: 40 },
  code: { fontSize: 12.5, color: C.text3, fontFamily: 'Courier' },
  name: { fontSize: 23, fontWeight: '800', color: C.text, marginTop: 3 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  chainPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: '#EEF1F6',
  },
  chainPillOn: { backgroundColor: C.blue50 },
  chainText: { fontSize: 12.5, fontWeight: '700', color: C.text2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  cell: { width: '48%', flexGrow: 1, backgroundColor: C.card, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  cellLabel: { fontSize: 12.5, color: C.text3 },
  cellValue: { fontSize: 15, fontWeight: '700', color: C.text, marginTop: 2 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 16, marginTop: 10 },
  notes: { marginTop: 4, color: C.text2, fontSize: 14, lineHeight: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: C.text, marginTop: 22 },
  historyRow: { flexDirection: 'row' },
  rail: { width: 22, alignItems: 'center', marginRight: 10 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#fff', marginTop: 2 },
  line: { width: 2, flex: 1, backgroundColor: C.line, marginTop: 2 },
  historyStatus: { fontSize: 15, fontWeight: '700', color: C.text },
  historyTime: { fontSize: 13, color: C.text3, marginTop: 2 },
});
