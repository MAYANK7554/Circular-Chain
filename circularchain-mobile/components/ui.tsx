import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, productIcon, shortStatus, statusTone } from '../lib/theme';

export function StatusPill({ status, short = true }: { status?: string; short?: boolean }) {
  const t = statusTone(status);
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      <View style={[styles.dot, { backgroundColor: t.dot }]} />
      <Text style={[styles.pillText, { color: t.fg }]}>{short ? shortStatus(status) : status}</Text>
    </View>
  );
}

export function ProductTile({ product, size = 42 }: { product: { name?: string | null; productID?: string; currentStatus?: string }; size?: number }) {
  const t = statusTone(product.currentStatus);
  const grey = t.dot === '#8E9AB0';
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: grey ? C.blue50 : t.bg }]}>
      <Ionicons name={productIcon(product) as any} size={size * 0.5} color={grey ? C.blue : t.fg} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  pillText: { fontSize: 12.5, fontWeight: '700' },
  tile: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
