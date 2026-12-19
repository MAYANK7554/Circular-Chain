import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../lib/api';
import { showAlert } from '../../lib/alert';
import { C, shadow } from '../../lib/theme';
import { ProductTile, StatusPill } from '../../components/ui';


interface Product {
  id: string;
  productID: string;
  name?: string | null;
  currentStatus: string;
  owner: string;
  createdAt: string;
  history: {
    status: string;
    timestamp: string;
    actor: string;
  }[];
}

interface Stats {
  totalProducts: number;
  myProducts: number;
  likeNew: number;
  refurbished: number;
  recycled: number;
  weeklyGrowth: number;
}

function calculateStats(products: Product[], email?: string | null): Stats {
  const total = products.length;
  const myProducts = products.filter(p => p.owner?.toLowerCase() === email?.toLowerCase()).length;
  const likeNew = products.filter(p => p.currentStatus === 'Like New').length;
  const refurbished = products.filter(p => p.currentStatus === 'Needs Refurbishment').length;
  const recycled = products.filter(p => p.currentStatus === 'Recycle').length;
  
  return {
    totalProducts: total,
    myProducts,
    likeNew,
    refurbished,
    recycled,
    // Real figure: products registered in the last 7 days.
    weeklyGrowth: products.filter(p => Date.now() - new Date(p.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000).length,
  };
}

export default function HomeScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalProducts: 0,
    myProducts: 0,
    likeNew: 0,
    refurbished: 0,
    recycled: 0,
    weeklyGrowth: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { user, signOut } = useAuth();
  const router = useRouter();

  const fetchProducts = useCallback(async () => {
    // The tabs can mount for a moment before the redirect to sign-in.
    if (!user?.email) return;
    try {
      const response = await api.get('/returns');
      setProducts(response.data);
      setStats(calculateStats(response.data, user?.email));
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [user?.email]);

  // Reload whenever Home is shown, e.g. after registering a product on the Scanner tab.
  useFocusEffect(
    useCallback(() => {
      fetchProducts();
    }, [fetchProducts])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchProducts();
  };

  const confirmSignOut = () =>
    showAlert('Sign out', 'Do you want to sign out of CircularChain?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);

  const recentProducts = products
    .filter(p => p.owner?.toLowerCase() === user?.email?.toLowerCase())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const initials = (user?.displayName || user?.email || 'U')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <StatusBar barStyle="dark-content" />
        <Image source={require('../../assets/logo.png')} style={{ width: 56, height: 56 }} />
        <ActivityIndicator size="large" color={C.blue} style={{ marginTop: 18 }} />
        <Text style={styles.loadingText}>Loading your returns desk…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={C.navy} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.blue]} tintColor="#fff" />}
      >
        <LinearGradient colors={[C.navy, C.navy3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.glow} />
          <SafeAreaView edges={['top']}>
            <View style={styles.topRow}>
              <View style={styles.brand}>
                <Image source={require('../../assets/logo-white.png')} style={styles.logo} />
                <Text style={styles.brandText}>CircularChain</Text>
              </View>
              <View style={styles.topRight}>
                <LinearGradient colors={[C.blue, C.green]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </LinearGradient>
                <TouchableOpacity onPress={confirmSignOut} accessibilityLabel="Sign out" style={styles.iconButton}>
                  <Ionicons name="log-out-outline" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.kicker} numberOfLines={1}>
              {user?.displayName || user?.email}
            </Text>
            <Text style={styles.title}>Returns desk</Text>

            <View style={styles.heroStats}>
              <View style={styles.heroStat}>
                <Text style={styles.heroValue}>{stats.totalProducts}</Text>
                <Text style={styles.heroLabel}>All products</Text>
              </View>
              <View style={styles.heroStat}>
                <Text style={styles.heroValue}>{stats.myProducts}</Text>
                <Text style={styles.heroLabel}>Your products</Text>
              </View>
            </View>

            <TouchableOpacity activeOpacity={0.85} onPress={() => router.push('/(tabs)/scanner')} accessibilityRole="button">
              <LinearGradient colors={['#46B455', '#36923F']} style={styles.scanButton}>
                <Ionicons name="scan-outline" size={20} color="#fff" />
                <Text style={styles.scanText}>Scan a product</Text>
              </LinearGradient>
            </TouchableOpacity>
          </SafeAreaView>
        </LinearGradient>

        <View style={styles.body}>
          <View style={[styles.mix, shadow]}>
            {[
              { n: stats.likeNew, label: 'Like New', color: C.green },
              { n: stats.refurbished, label: 'Refurbish', color: '#E58A00' },
              { n: stats.recycled, label: 'Recycle', color: C.red },
            ].map((m, i) => (
              <View key={m.label} style={[styles.mixItem, i > 0 && styles.mixDivider]}>
                <Text style={[styles.mixValue, { color: m.color }]}>{m.n}</Text>
                <Text style={styles.mixLabel}>{m.label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Recent</Text>
            <Text style={styles.sectionHint}>Your latest returns</Text>
          </View>

          {recentProducts.length === 0 ? (
            <View style={[styles.empty, shadow]}>
              <View style={styles.emptyIcon}>
                <Ionicons name="cube-outline" size={26} color={C.blue} />
              </View>
              <Text style={styles.emptyTitle}>No recent products found.</Text>
              <Text style={styles.emptyText}>Scan a product&apos;s QR sticker to register your first return.</Text>
            </View>
          ) : (
            recentProducts.map(product => (
              <TouchableOpacity
                key={product.id}
                style={[styles.row, shadow]}
                activeOpacity={0.8}
                onPress={() => router.push(`/product/${product.productID}`)}
              >
                <ProductTile product={product} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {product.name || product.productID}
                  </Text>
                  {product.name ? (
                    <Text style={styles.rowCode} numberOfLines={1}>
                      {product.productID}
                    </Text>
                  ) : null}
                </View>
                <StatusPill status={product.currentStatus} />
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const MONO = 'Courier';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.canvas },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.canvas },
  loadingText: { color: C.text3, marginTop: 12, fontSize: 15 },
  hero: {
    paddingHorizontal: 20,
    paddingBottom: 26,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    right: -90,
    top: -60,
    backgroundColor: C.green,
    opacity: 0.22,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12 },
  brand: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 28, height: 28, marginRight: 8 },
  brandText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  topRight: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 12.5, fontWeight: '800' },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginLeft: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  kicker: { marginTop: 22, color: C.muted, fontSize: 14 },
  title: { color: '#fff', fontSize: 27, fontWeight: '800', marginTop: 2 },
  heroStats: { flexDirection: 'row', marginTop: 16, gap: 10 },
  heroStat: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  heroValue: { color: '#fff', fontSize: 26, fontWeight: '800' },
  heroLabel: { color: C.muted, fontSize: 12.5, marginTop: 2 },
  scanButton: {
    marginTop: 14,
    height: 54,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  scanText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  body: { paddingHorizontal: 20, paddingTop: 18 },
  mix: { flexDirection: 'row', backgroundColor: C.card, borderRadius: 16, paddingVertical: 14 },
  mixItem: { flex: 1, alignItems: 'center' },
  mixDivider: { borderLeftWidth: 1, borderLeftColor: C.line },
  mixValue: { fontSize: 22, fontWeight: '800' },
  mixLabel: { color: C.text3, fontSize: 12.5, marginTop: 2 },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: C.text },
  sectionHint: { fontSize: 13, color: C.text3 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
  },
  rowText: { flex: 1, marginHorizontal: 12 },
  rowTitle: { fontSize: 15, fontWeight: '700', color: C.text },
  rowCode: { fontSize: 12, color: C.text3, marginTop: 2, fontFamily: MONO },
  empty: { backgroundColor: C.card, borderRadius: 16, padding: 22, alignItems: 'center' },
  emptyIcon: { width: 52, height: 52, borderRadius: 14, backgroundColor: C.blue50, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { marginTop: 12, fontSize: 15, fontWeight: '700', color: C.text },
  emptyText: { marginTop: 4, fontSize: 13.5, color: C.text3, textAlign: 'center' },
});
