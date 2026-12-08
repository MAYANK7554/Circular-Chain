import {
  Avatar,
  Badge,
  Box,
  Button,
  Circle,
  Divider,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerHeader,
  DrawerOverlay,
  FormControl,
  FormLabel,
  HStack,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  Switch,
  Text,
  VStack,
  useColorMode,
} from '@chakra-ui/react';
import {
  FiBarChart,
  FiHelpCircle,
  FiHome,
  FiInbox,
  FiLogOut,
  FiMoon,
  FiPackage,
  FiSettings,
  FiSun,
  FiUsers,
} from 'react-icons/fi';

export default function Sidebar({
  isOpen,
  onClose,
  user,
  colors,
  currentView,
  onNavigate,
  productCount,
  pendingInquiries,
  stats,
  onOpenInquiries,
  onOpenPreferences,
  onOpenHelp,
  onSignOut,
}) {
  const { colorMode, toggleColorMode } = useColorMode();
  const navButton = (view, icon, label, badge) => (
    <Button
      leftIcon={icon}
      variant={currentView === view ? 'solid' : 'ghost'}
      justifyContent="flex-start"
      size="lg"
      onClick={() => onNavigate(view)}
      colorScheme="blue"
      _hover={currentView === view ? undefined : { bg: colors.hoverBg }}
      aria-current={currentView === view ? 'page' : undefined}
    >
      {badge === undefined ? (
        label
      ) : (
        <HStack justify="space-between" w="100%">
          <Text>{label}</Text>
          {badge}
        </HStack>
      )}
    </Button>
  );

  return (
    <Drawer isOpen={isOpen} placement="left" onClose={onClose} size="sm">
      <DrawerOverlay />
      <DrawerContent>
        <DrawerCloseButton />
        <DrawerHeader borderBottomWidth="1px">
          <HStack spacing={3}>
            <Circle size="40px" bg="blue.500" color="white">
              <FiPackage />
            </Circle>
            <VStack align="start" spacing={0}>
              <Text fontSize="lg" fontWeight="bold">
                CircularChain
              </Text>
              <Text fontSize="xs" color="gray.500">
                v2.1
              </Text>
            </VStack>
          </HStack>
        </DrawerHeader>

        <DrawerBody p={0}>
          <VStack spacing={0} align="stretch">
            <Box p={6} bg={colors.profileBg}>
              <VStack spacing={4}>
                <Avatar
                  size="xl"
                  name={user?.displayName || user?.email}
                  src={user?.photoURL}
                  border="4px solid"
                  borderColor="white"
                  shadow="xl"
                />
                <VStack spacing={1}>
                  <Text fontWeight="bold" fontSize="lg">
                    {user?.displayName}
                  </Text>
                  <Text fontSize="sm" color={colors.mutedText} wordBreak="break-all" textAlign="center">
                    {user?.email}
                  </Text>
                  <Badge colorScheme="green" variant="solid" fontSize="xs">
                    Active User
                  </Badge>
                </VStack>
              </VStack>
            </Box>

            <VStack spacing={1} p={4} align="stretch">
              <Text fontSize="xs" fontWeight="bold" color="gray.400" mb={2} px={3}>
                NAVIGATION
              </Text>
              {navButton('dashboard', <FiHome />, 'Dashboard')}
              {navButton(
                'products',
                <FiPackage />,
                'Products',
                <Badge colorScheme="gray" variant="solid" fontSize="xs">
                  {productCount}
                </Badge>
              )}
              <Button
                leftIcon={<FiInbox />}
                variant="ghost"
                justifyContent="flex-start"
                size="lg"
                onClick={onOpenInquiries}
                colorScheme="blue"
                _hover={{ bg: colors.hoverBg }}
              >
                <HStack justify="space-between" w="100%">
                  <Text>Buying Inquiries</Text>
                  <Badge colorScheme="green" variant="solid" fontSize="xs">
                    {pendingInquiries}
                  </Badge>
                </HStack>
              </Button>
              {navButton('analytics', <FiBarChart />, 'Analytics')}
              {navButton('partners', <FiUsers />, 'Partners')}
            </VStack>

            <Divider />

            <VStack p={4} spacing={3}>
              <Text fontSize="xs" fontWeight="bold" color="gray.400" mb={1}>
                QUICK STATS
              </Text>
              <SimpleGrid columns={2} spacing={3} w="100%">
                <Stat size="sm">
                  <StatLabel fontSize="xs">Total</StatLabel>
                  <StatNumber fontSize="lg">{stats.totalProducts}</StatNumber>
                </Stat>
                <Stat size="sm">
                  <StatLabel fontSize="xs">Like New</StatLabel>
                  <StatNumber fontSize="lg" color="green.500">
                    {stats.likeNew}
                  </StatNumber>
                </Stat>
                <Stat size="sm">
                  <StatLabel fontSize="xs">Refurbish</StatLabel>
                  <StatNumber fontSize="lg" color="yellow.500">
                    {stats.refurbished}
                  </StatNumber>
                </Stat>
                <Stat size="sm">
                  <StatLabel fontSize="xs">Recycle</StatLabel>
                  <StatNumber fontSize="lg" color="red.500">
                    {stats.recycled}
                  </StatNumber>
                </Stat>
              </SimpleGrid>
            </VStack>

            <Divider />

            <VStack spacing={1} p={4} align="stretch">
              <Text fontSize="xs" fontWeight="bold" color="gray.400" mb={2}>
                SETTINGS
              </Text>
              <FormControl display="flex" alignItems="center" justifyContent="space-between">
                <HStack>
                  <Box color={colorMode === 'dark' ? 'yellow.400' : 'gray.500'}>
                    {colorMode === 'dark' ? <FiMoon /> : <FiSun />}
                  </Box>
                  <FormLabel htmlFor="dark-mode" mb="0" fontSize="sm">
                    Dark Mode
                  </FormLabel>
                </HStack>
                <Switch id="dark-mode" colorScheme="blue" isChecked={colorMode === 'dark'} onChange={toggleColorMode} />
              </FormControl>
              <Button
                leftIcon={<FiSettings />}
                variant="ghost"
                justifyContent="flex-start"
                size="sm"
                _hover={{ bg: colors.hoverBg }}
                onClick={onOpenPreferences}
              >
                Preferences
              </Button>
              <Button
                leftIcon={<FiHelpCircle />}
                variant="ghost"
                justifyContent="flex-start"
                size="sm"
                _hover={{ bg: colors.hoverBg }}
                onClick={onOpenHelp}
              >
                Help & Support
              </Button>
            </VStack>

            <Divider />

            <Box p={4}>
              <Button
                leftIcon={<FiLogOut />}
                colorScheme="red"
                variant="ghost"
                justifyContent="flex-start"
                size="lg"
                onClick={onSignOut}
                w="100%"
              >
                Sign Out
              </Button>
            </Box>
          </VStack>
        </DrawerBody>
      </DrawerContent>
    </Drawer>
  );
}
