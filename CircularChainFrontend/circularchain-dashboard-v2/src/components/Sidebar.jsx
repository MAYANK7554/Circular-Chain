import {
  Avatar,
  Box,
  Button,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerOverlay,
  Flex,
  HStack,
  Switch,
  Text,
  VStack,
  useColorMode,
} from '@chakra-ui/react';
import { FiBarChart2, FiHelpCircle, FiHome, FiInbox, FiLogOut, FiMoon, FiPackage, FiSettings, FiUsers } from 'react-icons/fi';
import { Logo } from './Brand';

const MUTED = '#B9C4DB';

function NavItem({ icon, label, active, count, countTone = 'muted', onClick }) {
  return (
    <Button
      onClick={onClick}
      variant="unstyled"
      display="flex"
      justifyContent="flex-start"
      alignItems="center"
      gap={3}
      h="42px"
      px={3}
      borderRadius="10px"
      fontSize="14.5px"
      fontWeight={active ? 700 : 600}
      color={active ? 'white' : MUTED}
      bg={active ? 'whiteAlpha.200' : 'transparent'}
      _hover={{ bg: active ? 'whiteAlpha.200' : 'whiteAlpha.100', color: 'white' }}
      aria-current={active ? 'page' : undefined}
      w="100%"
    >
      <Box as={icon} boxSize="19px" flexShrink={0} />
      <Text as="span">{label}</Text>
      {count !== undefined && (
        <Text
          as="span"
          ml="auto"
          fontSize="12px"
          fontWeight={800}
          borderRadius="full"
          px={2}
          py="1px"
          bg={countTone === 'green' && count > 0 ? 'green.500' : 'whiteAlpha.200'}
          color="white"
        >
          {count}
        </Text>
      )}
    </Button>
  );
}

function SidebarContent({
  user,
  currentView,
  onNavigate,
  productCount,
  pendingInquiries,
  chainConfig,
  onOpenInquiries,
  onOpenPreferences,
  onOpenHelp,
  onSignOut,
}) {
  const { colorMode, toggleColorMode } = useColorMode();
  const chain = chainConfig?.blockchain;
  const contract = chain?.contractAddress;

  return (
    <Flex direction="column" h="100%" px={3.5} py={5} position="relative" overflow="hidden">
      <Box position="absolute" w="260px" h="260px" left="-120px" bottom="-80px" bg="green.500" opacity={0.35} filter="blur(70px)" borderRadius="full" pointerEvents="none" />
      <Box px={2.5} pb={6} position="relative">
        <Logo color="white" />
      </Box>
      <VStack as="nav" spacing={1} align="stretch" position="relative" aria-label="Main">
        <NavItem icon={FiHome} label="Dashboard" active={currentView === 'dashboard'} onClick={() => onNavigate('dashboard')} />
        <NavItem icon={FiPackage} label="Products" count={productCount} active={currentView === 'products'} onClick={() => onNavigate('products')} />
        <NavItem icon={FiInbox} label="Buying inquiries" count={pendingInquiries} countTone="green" onClick={onOpenInquiries} />
        <NavItem icon={FiBarChart2} label="Analytics" active={currentView === 'analytics'} onClick={() => onNavigate('analytics')} />
        <NavItem icon={FiUsers} label="Partners" active={currentView === 'partners'} onClick={() => onNavigate('partners')} />
      </VStack>

      <VStack spacing={1} align="stretch" mt={6} position="relative">
        <NavItem icon={FiSettings} label="Preferences" onClick={onOpenPreferences} />
        <NavItem icon={FiHelpCircle} label="Help" onClick={onOpenHelp} />
        <HStack h="42px" px={3} spacing={3} color={MUTED} fontSize="14.5px" fontWeight={600}>
          <Box as={FiMoon} boxSize="19px" />
          <Text as="label" htmlFor="dark-mode" flex={1} cursor="pointer">
            Dark mode
          </Text>
          <Switch id="dark-mode" colorScheme="green" isChecked={colorMode === 'dark'} onChange={toggleColorMode} />
        </HStack>
      </VStack>

      <Box mt="auto" position="relative" pt={6}>
        <Box borderRadius="14px" bg="whiteAlpha.100" border="1px solid" borderColor="whiteAlpha.200" p={3.5}>
          <HStack fontSize="13px" fontWeight={700} color="white" spacing={2}>
            <Box w="8px" h="8px" borderRadius="full" bg={chain?.enabled ? '#5BD16B' : '#8E9AB0'} boxShadow={chain?.enabled ? '0 0 0 4px rgba(91,209,107,.2)' : 'none'} />
            <Text>{chain?.enabled ? `${chain.network || 'Blockchain'} connected` : 'Blockchain off'}</Text>
          </HStack>
          {contract && (
            <Text mt={1.5} fontFamily="mono" fontSize="11.5px" color={MUTED}>
              {contract.slice(0, 6)}…{contract.slice(-5)}
            </Text>
          )}
        </Box>
        <HStack pt={4} px={1.5} spacing={2.5}>
          <Avatar size="sm" name={user?.displayName || user?.email} src={user?.photoURL} bg="linear-gradient(135deg,#2F6FED,#3FA34D)" color="white" />
          <Box minW={0} flex={1}>
            <Text fontSize="14px" fontWeight={700} color="white" noOfLines={1}>
              {user?.displayName || 'Your account'}
            </Text>
            <Text fontSize="12px" color={MUTED} noOfLines={1}>
              {user?.email}
            </Text>
          </Box>
        </HStack>
        <Box mt={2}>
          <NavItem icon={FiLogOut} label="Sign out" onClick={onSignOut} />
        </Box>
      </Box>
    </Flex>
  );
}

const NAVY_BG = 'linear-gradient(180deg,#13213F,#182B52)';

/** Fixed navy sidebar on large screens; the same content in a drawer below that. */
export default function Sidebar({ isOpen, onClose, ...props }) {
  return (
    <>
      <Box
        as="aside"
        display={{ base: 'none', lg: 'block' }}
        position="fixed"
        insetY={0}
        left={0}
        w="252px"
        bg={NAVY_BG}
        zIndex="sticky"
        overflowY="auto"
      >
        <SidebarContent {...props} />
      </Box>
      <Drawer isOpen={isOpen} placement="left" onClose={onClose}>
        <DrawerOverlay />
        <DrawerContent bg={NAVY_BG} maxW="280px">
          <DrawerCloseButton color="white" />
          <DrawerBody p={0}>
            <SidebarContent {...props} />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
}
