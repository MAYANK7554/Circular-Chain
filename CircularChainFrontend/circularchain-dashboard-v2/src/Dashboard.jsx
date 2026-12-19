import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Avatar,
  Box,
  Button,
  Card,
  Container,
  Flex,
  Grid,
  GridItem,
  Heading,
  HStack,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  Menu,
  MenuButton,
  MenuDivider,
  MenuGroup,
  MenuItem,
  MenuItemOption,
  MenuList,
  Portal,
  MenuOptionGroup,
  SimpleGrid,
  Spinner,
  Text,
  Tooltip,
  VStack,
  useBreakpointValue,
  useDisclosure,
  useToast,
} from '@chakra-ui/react';
import {
  FiChevronDown,
  FiCheckCircle,
  FiDownload,
  FiGrid,
  FiInbox,
  FiList,
  FiShield,
  FiTrendingDown,
  FiTrendingUp,
  FiFilter,
  FiLogOut,
  FiMenu,
  FiPackage,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiSettings,
  FiShare2,
  FiUser,
} from 'react-icons/fi';
import { signOut } from 'firebase/auth';
import { auth } from './firebaseconfig';
import { api, apiConfigured, getErrorMessage } from './lib/api';
import { FILTER_OPTIONS, SORT_OPTIONS } from './lib/constants';
import { formatMoney, passportUrl, sameEmail } from './lib/format';
import { chainStats, computeStats, filterAndSort, inquiryStats, scopeProducts } from './lib/products';
import { INQUIRY_COLUMNS, PRODUCT_COLUMNS, datedName, downloadFile, toCSV } from './lib/exporters';
import { loadPrefs, savePrefs } from './lib/prefs';
import { useApiConfig, useDashboardData } from './hooks/useDashboardData';
import { useThemeColors } from './hooks/useThemeColors';
import ProductCard from './components/ProductCard';
import ProductTable from './components/ProductTable';
import Sidebar from './components/Sidebar';
import NotificationsPopover from './components/NotificationsPopover';
import TransferModal from './components/modals/TransferModal';
import DeleteProductDialog from './components/modals/DeleteProductDialog';
import BuyingInquiryModal from './components/modals/BuyingInquiryModal';
import InquiryManagementModal from './components/modals/InquiryManagementModal';
import AddProductModal from './components/modals/AddProductModal';
import ProductDetailsModal from './components/modals/ProductDetailsModal';
import ProfileModal from './components/modals/ProfileModal';
import PreferencesModal from './components/modals/PreferencesModal';
import HelpModal from './components/modals/HelpModal';
import AnalyticsView from './views/AnalyticsView';
import PartnersView from './views/PartnersView';

const VIEW_TITLES = {
  dashboard: ['Dashboard', null],
  products: ['All Products', 'Manage all products in the system'],
  analytics: ['Analytics', 'Insights from your products and inquiries'],
  partners: ['Partners', 'People you trade and exchange products with'],
};

async function shareOrCopy({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
  return 'copied';
}

export default function Dashboard({ user }) {
  const toast = useToast();
  const colors = useThemeColors();
  const chainConfig = useApiConfig();

  // ------------------------------- preferences -------------------------------
  const [prefs, setPrefs] = useState(() => loadPrefs(user.uid));
  const [currentView, setCurrentView] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState(prefs.defaultFilter);
  const [sortBy, setSortBy] = useState(prefs.defaultSort);
  const [expandedHistory, setExpandedHistory] = useState({});
  const [busy, setBusy] = useState({});
  const [partnersRefresh, setPartnersRefresh] = useState(0);
  const listLayout = prefs.listLayout === 'cards' ? 'cards' : 'table';
  const setListLayout = (layout) => {
    const next = { ...prefs, listLayout: layout };
    setPrefs(next);
    savePrefs(user.uid, next);
  };
  const isWide = useBreakpointValue({ base: false, lg: true }, { ssr: false });

  const notify = useCallback(
    (status, title, description) =>
      toast({ status, title, description, duration: status === 'error' ? 5000 : 3000, isClosable: true }),
    [toast]
  );

  const onNewNotifications = useCallback(
    (fresh) => {
      if (!prefs.notificationToasts) return;
      const [first] = fresh;
      toast({
        status: 'info',
        title: fresh.length === 1 ? first.title : `${fresh.length} new notifications`,
        description: fresh.length === 1 ? first.message : undefined,
        duration: 5000,
        isClosable: true,
        position: 'top-right',
      });
    },
    [prefs.notificationToasts, toast]
  );

  const {
    products,
    inquiries,
    notifications,
    setNotifications,
    status,
    refresh,
    upsertProduct,
    removeProduct,
    upsertInquiry,
  } = useDashboardData(user, { autoRefresh: prefs.autoRefresh, onNewNotifications });

  // ------------------------------- disclosures -------------------------------
  const sidebar = useDisclosure();
  const transferModal = useDisclosure();
  const openTransferModal = transferModal.onOpen;
  const deleteDialog = useDisclosure();
  const openDeleteDialog = deleteDialog.onOpen;
  const inquiryModal = useDisclosure();
  const openInquiryModal = inquiryModal.onOpen;
  const inquiryManager = useDisclosure();
  const addModal = useDisclosure();
  const detailsModal = useDisclosure();
  const openDetailsModal = detailsModal.onOpen;
  const profileModal = useDisclosure();
  const prefsModal = useDisclosure();
  const helpModal = useDisclosure();

  const [transferTarget, setTransferTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [inquiryTarget, setInquiryTarget] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [inquiryTab, setInquiryTab] = useState('received');

  // ------------------------------- derived data ------------------------------
  const myProducts = useMemo(() => scopeProducts(products, 'dashboard', user.email), [products, user.email]);
  const listScope = currentView === 'products' ? products : myProducts;
  const stats = useMemo(() => computeStats(listScope), [listScope]);
  const myStats = useMemo(() => computeStats(myProducts), [myProducts]);
  const myInquiryStats = useMemo(() => inquiryStats(inquiries, user.email), [inquiries, user.email]);
  const productsToShow = useMemo(
    () => filterAndSort(listScope, { filterStatus, searchQuery, sortBy }),
    [listScope, filterStatus, searchQuery, sortBy]
  );
  const pendingInquiryProductIds = useMemo(
    () =>
      new Set(
        inquiries.filter((i) => i.status === 'pending' && sameEmail(i.buyerEmail, user.email)).map((i) => i.productId)
      ),
    [inquiries, user.email]
  );
  const pendingReceived = myInquiryStats.pendingReceived;
  const listChain = useMemo(() => chainStats(listScope), [listScope]);
  const offersByProduct = useMemo(() => {
    const map = new Map();
    for (const i of inquiries) {
      if (i.status !== 'pending' || !sameEmail(i.productOwner, user.email)) continue;
      if (!map.has(i.productId)) map.set(i.productId, []);
      map.get(i.productId).push(i);
    }
    return map;
  }, [inquiries, user.email]);
  const bestOffer = useMemo(() => {
    const prices = [...offersByProduct.values()].flat().map((i) => i.offerPrice).filter((v) => v !== null && v !== undefined);
    return prices.length ? Math.max(...prices) : null;
  }, [offersByProduct]);
  const detailsProduct = detailsId ? products.find((p) => p.id === detailsId) || null : null;
  const filtersActive = filterStatus !== 'all' || searchQuery.trim() !== '';

  // --------------------------------- actions ---------------------------------
  const handleSignOut = async () => {
    try {
      sidebar.onClose();
      profileModal.onClose();
      await signOut(auth);
      notify('info', 'Signed Out', 'Successfully signed out');
    } catch (error) {
      notify('error', 'Sign out failed', getErrorMessage(error));
    }
  };

  const handleViewChange = (view) => {
    setCurrentView(view);
    sidebar.onClose();
    if (view === 'partners') setPartnersRefresh((n) => n + 1);
  };

  const toggleHistory = useCallback((id) => setExpandedHistory((prev) => ({ ...prev, [id]: !prev[id] })), []);

  const handleUpdateStatus = useCallback(
    async (product, newStatus) => {
      setBusy((b) => ({ ...b, [product.id]: newStatus }));
      try {
        const res = await api.put(`/returns/${product.id}/status`, { newStatus });
        upsertProduct(res.data);
        notify('success', 'Status Updated', `Product marked as ${newStatus}`);
      } catch (error) {
        notify('error', 'Update Failed', getErrorMessage(error));
      } finally {
        setBusy((b) => ({ ...b, [product.id]: null }));
      }
    },
    [notify, upsertProduct]
  );

  const openTransfer = useCallback(
    (product) => {
      setTransferTarget(product);
      openTransferModal();
    },
    [openTransferModal]
  );

  const openDelete = useCallback(
    (product) => {
      setDeleteTarget(product);
      openDeleteDialog();
    },
    [openDeleteDialog]
  );

  const openInquiry = useCallback(
    (product) => {
      setInquiryTarget(product);
      openInquiryModal();
    },
    [openInquiryModal]
  );

  const openDetails = useCallback(
    (product) => {
      setDetailsId(product.id);
      openDetailsModal();
    },
    [openDetailsModal]
  );

  const handleTransfer = async (product, newOwnerEmail) => {
    try {
      const res = await api.post(`/returns/${product.id}/transfer`, { newOwnerEmail });
      upsertProduct(res.data);
      notify('success', 'Ownership Transferred', `${product.productID} transferred to ${newOwnerEmail}`);
      refresh();
      return true;
    } catch (error) {
      notify('error', 'Transfer Failed', getErrorMessage(error));
      return false;
    }
  };

  const handleDelete = async (product) => {
    try {
      await api.delete(`/returns/${product.id}`);
      removeProduct(product.id);
      if (detailsId === product.id) detailsModal.onClose();
      notify('success', 'Product Deleted', `${product.productID} has been deleted`);
      refresh();
      return true;
    } catch (error) {
      notify('error', 'Delete Failed', getErrorMessage(error));
      return false;
    }
  };

  const handleAddProduct = async (input) => {
    try {
      const res = await api.post('/returns', input);
      upsertProduct(res.data);
      if (currentView !== 'products') setCurrentView('dashboard');
      notify('success', 'Product Registered', `${res.data.productID} was added to your products`);
      return true;
    } catch (error) {
      notify('error', 'Could not add product', getErrorMessage(error));
      return false;
    }
  };

  const handleSendInquiry = async (product, payload) => {
    try {
      const res = await api.post('/buying-inquiries', payload);
      upsertInquiry(res.data);
      notify('success', 'Inquiry Sent Successfully! 📧', `Your buying inquiry for ${product.productID} was sent to the owner`);
      return true;
    } catch (error) {
      notify('error', 'Failed to Send Inquiry', getErrorMessage(error));
      return false;
    }
  };

  const handleRespond = async (inquiry, newStatus) => {
    try {
      const res = await api.put(`/buying-inquiries/${inquiry.id}`, { status: newStatus });
      upsertInquiry(res.data);
      notify('success', 'Response Sent', `Inquiry ${newStatus === 'accepted' ? 'accepted' : 'declined'} successfully.`);
      return true;
    } catch (error) {
      notify('error', 'Error', getErrorMessage(error, 'Failed to update inquiry status.'));
      return false;
    }
  };

  const handleRetryAnchor = async (product) => {
    try {
      const res = await api.post(`/returns/${product.id}/anchor`);
      upsertProduct(res.data);
      notify('info', 'Anchoring started', 'A new blockchain transaction was submitted.');
    } catch (error) {
      notify('error', 'Could not anchor', getErrorMessage(error));
    }
  };

  const handleShareProduct = async (product) => {
    try {
      const result = await shareOrCopy({
        title: `${product.productID} · CircularChain passport`,
        text: `Product passport for ${product.productID} (${product.currentStatus})`,
        url: passportUrl(product.id),
      });
      if (result === 'copied') notify('success', 'Link copied', 'The passport link is on your clipboard.');
    } catch (error) {
      notify('error', 'Could not share', getErrorMessage(error));
    }
  };

  const handleShareSummary = async () => {
    const s = computeStats(listScope);
    const scope = currentView === 'products' ? 'in the CircularChain network' : 'on CircularChain';
    const text =
      `I'm tracking ${s.totalProducts} product${s.totalProducts === 1 ? '' : 's'} ${scope}: ` +
      `${s.likeNew} like new, ${s.refurbished} for refurbishment, ${s.recycled} for recycling.`;
    try {
      const result = await shareOrCopy({ title: 'CircularChain', text, url: window.location.origin });
      if (result === 'copied') notify('success', 'Summary copied', 'A summary and link are on your clipboard.');
    } catch (error) {
      notify('error', 'Could not share', getErrorMessage(error));
    }
  };

  const handleExport = (kind) => {
    if (kind === 'inquiries') {
      if (!inquiries.length) return notify('info', 'Nothing to export', 'You have no buying inquiries yet.');
      const rows = inquiries.map((i) => ({ ...i, direction: sameEmail(i.buyerEmail, user.email) ? 'sent' : 'received' }));
      downloadFile(datedName('circularchain-inquiries', 'csv'), toCSV(rows, INQUIRY_COLUMNS), 'text/csv;charset=utf-8');
      return notify('success', 'Export ready', `${rows.length} inquiries exported`);
    }
    if (!productsToShow.length) return notify('info', 'Nothing to export', 'No products match the current view.');
    if (kind === 'json') {
      downloadFile(datedName('circularchain-products', 'json'), JSON.stringify(productsToShow, null, 2), 'application/json');
    } else {
      downloadFile(datedName('circularchain-products', 'csv'), toCSV(productsToShow, PRODUCT_COLUMNS), 'text/csv;charset=utf-8');
    }
    return notify('success', 'Export ready', `${productsToShow.length} products exported`);
  };

  const markRead = async (notification) => {
    if (notification.read) return;
    setNotifications((list) => list.map((n) => (n.id === notification.id ? { ...n, read: true } : n)));
    try {
      await api.post(`/notifications/${notification.id}/read`);
    } catch {
      /* will resync on next refresh */
    }
  };

  const handleOpenNotification = (notification) => {
    markRead(notification);
    if (notification.type === 'product_received') {
      const product = products.find((p) => p.id === notification.productId);
      if (product) openDetails(product);
      else notify('info', notification.title, 'That product is no longer available.');
      return;
    }
    if (notification.type?.startsWith('inquiry_')) {
      setInquiryTab(notification.type === 'inquiry_received' ? 'received' : 'sent');
      inquiryManager.onOpen();
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((list) => list.map((n) => ({ ...n, read: true })));
    try {
      await api.post('/notifications/read-all');
    } catch (error) {
      notify('error', 'Could not update notifications', getErrorMessage(error));
      refresh();
    }
  };

  const handleSavePrefs = (changes) => {
    const next = { ...prefs, ...changes };
    setPrefs(next);
    savePrefs(user.uid, next);
    setSortBy(next.defaultSort);
    setFilterStatus(next.defaultFilter);
    notify('success', 'Preferences saved');
  };

  const openInquiryManager = () => {
    sidebar.onClose();
    inquiryManager.onOpen();
  };

  const clearFilters = () => {
    setSearchQuery('');
    setFilterStatus('all');
  };

  // ---------------------------------- render ---------------------------------
  const [title, subtitle] = VIEW_TITLES[currentView];
  const showList = currentView === 'dashboard' || currentView === 'products';

  const growthHelp = () => {
    if (stats.weeklyGrowth !== null) {
      return (
        <>
          <Box as={stats.weeklyGrowth >= 0 ? FiTrendingUp : FiTrendingDown} display="inline" mr={1} color={stats.weeklyGrowth >= 0 ? 'green.500' : 'red.500'} />
          {Math.abs(stats.weeklyGrowth)}% this week
        </>
      );
    }
    if (stats.thisWeek > 0) {
      return (
        <>
          <Box as={FiTrendingUp} display="inline" mr={1} color="green.500" />
          {stats.thisWeek} new this week
        </>
      );
    }
    return 'No new products this week';
  };

  const percent = (n) => (stats.totalProducts > 0 ? `${Math.round((n / stats.totalProducts) * 100)}% of total` : '0% of total');
  const showTable = isWide && listLayout === 'table';

  const renderProducts = () => {
    if (status.loading && products.length === 0) {
      return (
        <VStack py={20} spacing={4}>
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text color="gray.500">Loading products…</Text>
          {status.slow && (
            <Text color="gray.500" fontSize="sm" textAlign="center" maxW="md">
              The server is waking up (free hosting sleeps when idle). This can take up to a minute.
            </Text>
          )}
        </VStack>
      );
    }
    if (productsToShow.length > 0 && showTable) {
      return (
        <ProductTable
          products={productsToShow}
          userEmail={user.email}
          colors={colors}
          busy={busy}
          selectedId={detailsModal.isOpen ? detailsId : null}
          pendingInquiryProductIds={pendingInquiryProductIds}
          offersByProduct={offersByProduct}
          onUpdateStatus={handleUpdateStatus}
          onTransfer={openTransfer}
          onDelete={openDelete}
          onInquire={openInquiry}
          onViewDetails={openDetails}
        />
      );
    }
    if (productsToShow.length > 0) {
      return (
        <Grid templateColumns="repeat(auto-fill, minmax(min(100%, 360px), 1fr))" gap={5}>
          {productsToShow.map((product) => (
            <GridItem key={product.id}>
              <ProductCard
                product={product}
                userEmail={user.email}
                colors={colors}
                historyExpanded={expandedHistory[product.id]}
                busyAction={busy[product.id]}
                hasPendingInquiry={pendingInquiryProductIds.has(product.id)}
                onToggleHistory={toggleHistory}
                onUpdateStatus={handleUpdateStatus}
                onTransfer={openTransfer}
                onDelete={openDelete}
                onInquire={openInquiry}
                onViewDetails={openDetails}
              />
            </GridItem>
          ))}
        </Grid>
      );
    }
    return (
      <Box textAlign="center" py={16} bg={colors.cardBg} borderRadius="xl" borderWidth="1px" borderColor={colors.borderColor}>
        <Box display="inline-grid" placeItems="center" w="56px" h="56px" borderRadius="14px" bg="blue.50" color="blue.500">
          <FiPackage size={26} />
        </Box>
        <Text mt={4} fontSize="lg" fontWeight={700}>
          {filtersActive
            ? 'No products found. Try adjusting your filters or adding a new product.'
            : currentView === 'dashboard'
              ? "You haven't registered any products yet."
              : 'No products have been registered yet.'}
        </Text>
        {/* New accounts land here with nothing of their own; point them at everyone's products. */}
        {!filtersActive && currentView === 'dashboard' && products.length > 0 && (
          <Text color="gray.500" mt={1}>
            {products.length === 1
              ? '1 product is registered by other businesses.'
              : `${products.length} products are registered by other businesses.`}
          </Text>
        )}
        <HStack justify="center" mt={5}>
          {filtersActive && (
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
          {!filtersActive && currentView === 'dashboard' && products.length > 0 && (
            <Button leftIcon={<FiPackage />} variant="outline" onClick={() => handleViewChange('products')}>
              View all products
            </Button>
          )}
          <Button leftIcon={<FiPlus />} colorScheme="blue" onClick={addModal.onOpen}>
            Add Product
          </Button>
        </HStack>
      </Box>
    );
  };

  const statCard = (label, value, help, icon, tone = 'blue') => (
    <Card bg={colors.cardBg} borderWidth="1px" borderColor={colors.borderColor} p={4.5} px={5} py={4}>
      <Flex justify="space-between" align="start">
        <Text fontSize="13px" fontWeight={500} color="gray.500">
          {label}
        </Text>
        <Box w="34px" h="34px" borderRadius="10px" display="grid" placeItems="center" bg={`${tone}.50`} color={`${tone}.${tone === 'green' ? 700 : 500}`}>
          {icon}
        </Box>
      </Flex>
      <Text fontSize="32px" fontWeight={800} letterSpacing="-0.02em" lineHeight={1.1}>
        {value}
      </Text>
      <Text fontSize="13px" color="gray.500" mt={1}>
        {help}
      </Text>
    </Card>
  );

  const mix = [
    { n: stats.likeNew, label: 'Like New', color: '#3FA34D' },
    { n: stats.refurbished, label: 'Refurbish', color: '#E58A00' },
    { n: stats.recycled, label: 'Recycle', color: '#C2412D' },
    { n: stats.pending, label: 'Pending', color: '#8E9AB0' },
  ];

  return (
    <Box minH="100vh" bg={colors.bgColor}>
      <Sidebar
        isOpen={sidebar.isOpen}
        onClose={sidebar.onClose}
        user={user}
        currentView={currentView}
        onNavigate={handleViewChange}
        productCount={products.length}
        pendingInquiries={pendingReceived}
        chainConfig={chainConfig}
        onOpenInquiries={openInquiryManager}
        onOpenPreferences={() => {
          sidebar.onClose();
          prefsModal.onOpen();
        }}
        onOpenHelp={() => {
          sidebar.onClose();
          helpModal.onOpen();
        }}
        onSignOut={handleSignOut}
      />

      <Box pl={{ base: 0, lg: '252px' }}>
        <Container maxW="7xl" py={{ base: 4, md: 7 }} px={{ base: 3, md: 8 }}>
          <VStack spacing={{ base: 5, md: 6 }} align="stretch">
            {/* Header */}
            <Flex justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={4}>
              <HStack spacing={4} minW={0}>
                <IconButton
                  icon={<FiMenu />}
                  onClick={sidebar.onOpen}
                  variant="outline"
                  size="lg"
                  aria-label="Open menu"
                  bg={colors.cardBg}
                  display={{ base: 'inline-flex', lg: 'none' }}
                />
                <VStack align="start" spacing={0} minW={0}>
                  <Heading as="h1" fontSize={{ base: '24px', md: '30px' }} fontWeight={800} letterSpacing="-0.02em" color={colors.headingColor}>
                    {title}
                  </Heading>
                  <Text color="gray.500" fontSize="sm" noOfLines={1}>
                    {subtitle || `Welcome back, ${user.displayName || user.email}!`}
                  </Text>
                </VStack>
              </HStack>

              <HStack spacing={3}>
                {showList && (
                  <Button leftIcon={<FiPlus />} colorScheme="blue" onClick={addModal.onOpen} display={{ base: 'none', md: 'inline-flex' }}>
                    Add Product
                  </Button>
                )}
                <NotificationsPopover
                  notifications={notifications}
                  colors={colors}
                  onOpenNotification={handleOpenNotification}
                  onMarkAllRead={handleMarkAllRead}
                />
                <Menu>
                  <MenuButton as={Button} variant="ghost" p={0} aria-label="Account menu" h="auto" minW="auto" borderRadius="full">
                    <Avatar size="md" name={user.displayName || user.email} src={user.photoURL} bg="linear-gradient(135deg,#2F6FED,#3FA34D)" color="white" />
                  </MenuButton>
                  <Portal>
                    <MenuList zIndex="popover">
                      <MenuItem icon={<FiUser />} onClick={profileModal.onOpen}>
                        Profile
                      </MenuItem>
                      <MenuItem icon={<FiSettings />} onClick={prefsModal.onOpen}>
                        Settings
                      </MenuItem>
                      <MenuItem icon={<FiLogOut />} onClick={handleSignOut}>
                        Sign Out
                      </MenuItem>
                    </MenuList>
                  </Portal>
                </Menu>
              </HStack>
            </Flex>

            {!apiConfigured && (
              <Alert status="error" borderRadius="md">
                <AlertIcon />
                <AlertDescription>
                  This deployment has no API URL configured. Set VITE_API_URL to the backend URL and redeploy.
                </AlertDescription>
              </Alert>
            )}

            {apiConfigured && status.error && (
              <Alert status="error" borderRadius="md" flexWrap="wrap" gap={2}>
                <AlertIcon />
                <AlertDescription flex={1}>{status.error}</AlertDescription>
                <Button size="sm" leftIcon={<FiRefreshCw />} onClick={refresh}>
                  Retry
                </Button>
              </Alert>
            )}

            {showList && (
              <>
                {/* Statistics */}
                <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={4}>
                  {statCard(currentView === 'products' ? 'All products' : 'Your products', stats.totalProducts, growthHelp(), <FiPackage size={18} />)}
                  {statCard('Like New', stats.likeNew, percent(stats.likeNew), <FiCheckCircle size={18} />, 'green')}
                  {statCard(
                    'Open offers',
                    pendingReceived,
                    pendingReceived === 0 ? 'No offers waiting' : bestOffer !== null ? `Best offer ${formatMoney(bestOffer)}` : 'Waiting for your reply',
                    <FiInbox size={18} />,
                    'violet'
                  )}
                  <Card bg="linear-gradient(150deg,#13213F,#1F3566)" color="white" borderWidth={0} px={5} py={4} position="relative" overflow="hidden">
                    <Box position="absolute" w="160px" h="160px" right="-50px" top="-50px" bg="green.500" opacity={0.6} filter="blur(50px)" borderRadius="full" />
                    <Flex justify="space-between" align="start" position="relative">
                      <Text fontSize="13px" fontWeight={500} color="#B9C4DB">
                        On-chain
                      </Text>
                      <Box w="34px" h="34px" borderRadius="10px" display="grid" placeItems="center" bg="whiteAlpha.200" color="#7FE08A">
                        <FiShield size={18} />
                      </Box>
                    </Flex>
                    <Text fontSize="32px" fontWeight={800} letterSpacing="-0.02em" lineHeight={1.1} position="relative">
                      {listChain.confirmed} of {stats.totalProducts}
                    </Text>
                    <Text fontSize="13px" color={listChain.failed ? '#FFB4A6' : '#7FE08A'} mt={1} position="relative">
                      {stats.totalProducts === 0
                        ? 'Nothing registered yet'
                        : listChain.failed
                          ? `${listChain.failed} failed to anchor`
                          : listChain.pending
                            ? `${listChain.pending} waiting for confirmation`
                            : listChain.offChain
                              ? `${listChain.offChain} stored off-chain`
                              : 'All passports confirmed'}
                    </Text>
                  </Card>
                </SimpleGrid>

                {stats.totalProducts > 0 && (
                  <Flex
                    bg={colors.cardBg}
                    borderWidth="1px"
                    borderColor={colors.borderColor}
                    borderRadius="xl"
                    boxShadow="card"
                    px={5}
                    py={3.5}
                    align={{ md: 'center' }}
                    gap={{ base: 3, md: 5 }}
                    direction={{ base: 'column', md: 'row' }}
                  >
                    <Text fontSize="sm" fontWeight={700} whiteSpace="nowrap">
                      Status mix
                    </Text>
                    <Flex flex={1} h="12px" borderRadius="6px" overflow="hidden" gap="3px" role="img" aria-label="Products by status">
                      {mix.filter((m) => m.n > 0).map((m) => (
                        <Box key={m.label} flex={m.n} bg={m.color} />
                      ))}
                    </Flex>
                    <HStack spacing={4} fontSize="13px" color="gray.500" flexWrap="wrap">
                      {mix.map((m) => (
                        <Text key={m.label} whiteSpace="nowrap">
                          <Text as="b" color={colors.headingColor}>
                            {m.n}
                          </Text>{' '}
                          {m.label}
                        </Text>
                      ))}
                    </HStack>
                  </Flex>
                )}

                {/* Filters and controls */}
                <Flex
                  bg={colors.cardBg}
                  borderWidth="1px"
                  borderColor={colors.borderColor}
                  borderRadius="xl"
                  boxShadow="card"
                  p={{ base: 3, md: 3.5 }}
                  direction={{ base: 'column', md: 'row' }}
                  gap={3}
                  align={{ base: 'stretch', md: 'center' }}
                  justify="space-between"
                >
                  <HStack spacing={2} flex={1} flexWrap="wrap" rowGap={2}>
                    <InputGroup maxW={{ base: '100%', md: '320px' }} flexBasis={{ base: '100%', sm: 'auto' }}>
                      <InputLeftElement pointerEvents="none" color="gray.400">
                        <FiSearch />
                      </InputLeftElement>
                      <Input
                        placeholder="Search by name, code or owner"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        bg={colors.subtleBg}
                        aria-label="Search products"
                      />
                    </InputGroup>

                    <Menu closeOnSelect>
                      <MenuButton as={Button} rightIcon={<FiChevronDown />} variant="outline" leftIcon={<FiFilter />}>
                        Filter
                      </MenuButton>
                      <Portal>
                        <MenuList zIndex="popover">
                          <MenuOptionGroup type="radio" value={filterStatus} onChange={setFilterStatus}>
                            {FILTER_OPTIONS.map((o) => (
                              <MenuItemOption key={o.value} value={o.value}>
                                {o.label}
                              </MenuItemOption>
                            ))}
                          </MenuOptionGroup>
                        </MenuList>
                      </Portal>
                    </Menu>

                    <Menu closeOnSelect>
                      <MenuButton as={Button} rightIcon={<FiChevronDown />} variant="outline">
                        Sort
                      </MenuButton>
                      <Portal>
                        <MenuList zIndex="popover">
                          <MenuOptionGroup type="radio" value={sortBy} onChange={setSortBy}>
                            {SORT_OPTIONS.map((o) => (
                              <MenuItemOption key={o.value} value={o.value}>
                                {o.label}
                              </MenuItemOption>
                            ))}
                          </MenuOptionGroup>
                        </MenuList>
                      </Portal>
                    </Menu>
                  </HStack>

                  <HStack spacing={2} justify={{ base: 'flex-end', md: 'initial' }}>
                    {isWide && (
                      <HStack spacing={0} borderWidth="1px" borderColor={colors.borderColor} borderRadius="10px" p="3px">
                        <Tooltip label="Table view">
                          <IconButton
                            size="sm"
                            icon={<FiList />}
                            aria-label="Table view"
                            aria-pressed={listLayout === 'table'}
                            variant={listLayout === 'table' ? 'solid' : 'ghost'}
                            colorScheme={listLayout === 'table' ? 'navy' : 'gray'}
                            onClick={() => setListLayout('table')}
                          />
                        </Tooltip>
                        <Tooltip label="Card view">
                          <IconButton
                            size="sm"
                            icon={<FiGrid />}
                            aria-label="Card view"
                            aria-pressed={listLayout === 'cards'}
                            variant={listLayout === 'cards' ? 'solid' : 'ghost'}
                            colorScheme={listLayout === 'cards' ? 'navy' : 'gray'}
                            onClick={() => setListLayout('cards')}
                          />
                        </Tooltip>
                      </HStack>
                    )}
                    <Menu>
                      <Tooltip label="Export Data">
                        <MenuButton as={IconButton} icon={<FiDownload />} variant="outline" aria-label="Export Data" />
                      </Tooltip>
                      <Portal>
                        <MenuList zIndex="popover">
                          <MenuGroup title={`Products (${productsToShow.length} shown)`}>
                            <MenuItem onClick={() => handleExport('csv')}>Download CSV</MenuItem>
                            <MenuItem onClick={() => handleExport('json')}>Download JSON</MenuItem>
                          </MenuGroup>
                          <MenuDivider />
                          <MenuGroup title="Buying inquiries">
                            <MenuItem onClick={() => handleExport('inquiries')}>Download CSV</MenuItem>
                          </MenuGroup>
                        </MenuList>
                      </Portal>
                    </Menu>
                    <Tooltip label="Share">
                      <IconButton icon={<FiShare2 />} variant="outline" aria-label="Share" onClick={handleShareSummary} />
                    </Tooltip>
                    <Button leftIcon={<FiPlus />} colorScheme="blue" onClick={addModal.onOpen} display={{ base: 'inline-flex', md: 'none' }}>
                      Add Product
                    </Button>
                  </HStack>
                </Flex>

                {renderProducts()}
              </>
            )}

            {currentView === 'analytics' && (
              <AnalyticsView
                products={products}
                myProducts={myProducts}
                inquiries={inquiries}
                userEmail={user.email}
                colors={colors}
                chainConfig={chainConfig}
              />
            )}

            {currentView === 'partners' && <PartnersView colors={colors} refreshKey={partnersRefresh} />}
          </VStack>
        </Container>
      </Box>

      {/* Modals (each rendered exactly once) */}
      <TransferModal
        isOpen={transferModal.isOpen}
        onClose={transferModal.onClose}
        product={transferTarget}
        userEmail={user.email}
        onSubmit={handleTransfer}
      />
      <DeleteProductDialog
        isOpen={deleteDialog.isOpen}
        onClose={deleteDialog.onClose}
        product={deleteTarget}
        onConfirm={handleDelete}
      />
      <BuyingInquiryModal
        isOpen={inquiryModal.isOpen}
        onClose={inquiryModal.onClose}
        product={inquiryTarget}
        user={user}
        colors={colors}
        onSubmit={handleSendInquiry}
      />
      <InquiryManagementModal
        isOpen={inquiryManager.isOpen}
        onClose={inquiryManager.onClose}
        inquiries={inquiries}
        userEmail={user.email}
        colors={colors}
        tab={inquiryTab}
        onTabChange={setInquiryTab}
        onRespond={handleRespond}
      />
      <AddProductModal isOpen={addModal.isOpen} onClose={addModal.onClose} onSubmit={handleAddProduct} />
      <ProductDetailsModal
        isOpen={detailsModal.isOpen && !!detailsProduct}
        onClose={detailsModal.onClose}
        product={detailsProduct}
        userEmail={user.email}
        colors={colors}
        chainConfig={chainConfig}
        onShare={handleShareProduct}
        onRetryAnchor={handleRetryAnchor}
        busyAction={detailsProduct ? busy[detailsProduct.id] : null}
        offers={detailsProduct ? offersByProduct.get(detailsProduct.id) : undefined}
        hasPendingInquiry={detailsProduct ? pendingInquiryProductIds.has(detailsProduct.id) : false}
        onUpdateStatus={handleUpdateStatus}
        onTransfer={openTransfer}
        onDelete={openDelete}
        onInquire={openInquiry}
        onRespond={handleRespond}
      />
      <ProfileModal
        isOpen={profileModal.isOpen}
        onClose={profileModal.onClose}
        user={user}
        colors={colors}
        stats={myStats}
        inquiryStats={myInquiryStats}
        onSignOut={handleSignOut}
      />
      <PreferencesModal isOpen={prefsModal.isOpen} onClose={prefsModal.onClose} prefs={prefs} onSave={handleSavePrefs} />
      <HelpModal isOpen={helpModal.isOpen} onClose={helpModal.onClose} colors={colors} />
    </Box>
  );
}
