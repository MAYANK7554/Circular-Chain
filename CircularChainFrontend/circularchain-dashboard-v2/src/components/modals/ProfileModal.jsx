import {
  Avatar,
  Badge,
  Box,
  Button,
  HStack,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiLogOut } from 'react-icons/fi';
import { formatDate } from '../../lib/format';

const PROVIDERS = { 'google.com': 'Google', password: 'Email & password' };

export default function ProfileModal({ isOpen, onClose, user, colors, stats, inquiryStats, onSignOut }) {
  if (!user) return null;
  const provider = user.providerData?.[0]?.providerId;
  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'lg' }}>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>Profile</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <VStack spacing={6} align="stretch">
            <VStack spacing={3} p={6} bg={colors.profileBg} borderRadius="lg">
              <Avatar size="xl" name={user.displayName || user.email} src={user.photoURL} border="4px solid" borderColor="white" shadow="xl" />
              <VStack spacing={1}>
                <Text fontWeight="bold" fontSize="lg">
                  {user.displayName || 'CircularChain user'}
                </Text>
                <Text fontSize="sm" color={colors.mutedText} wordBreak="break-all">
                  {user.email}
                </Text>
                <HStack>
                  <Badge colorScheme={user.emailVerified ? 'green' : 'orange'}>
                    {user.emailVerified ? 'Email verified' : 'Email not verified'}
                  </Badge>
                  <Badge>{PROVIDERS[provider] || provider || 'Unknown sign-in'}</Badge>
                </HStack>
              </VStack>
            </VStack>

            <SimpleGrid columns={{ base: 2, sm: 4 }} spacing={4}>
              <Stat>
                <StatLabel fontSize="xs">My products</StatLabel>
                <StatNumber>{stats.totalProducts}</StatNumber>
              </Stat>
              <Stat>
                <StatLabel fontSize="xs">Like New</StatLabel>
                <StatNumber color="green.500">{stats.likeNew}</StatNumber>
              </Stat>
              <Stat>
                <StatLabel fontSize="xs">Inquiries sent</StatLabel>
                <StatNumber>{inquiryStats.sent}</StatNumber>
              </Stat>
              <Stat>
                <StatLabel fontSize="xs">Inquiries received</StatLabel>
                <StatNumber>{inquiryStats.received}</StatNumber>
              </Stat>
            </SimpleGrid>

            <Box fontSize="sm">
              <HStack justify="space-between" py={1}>
                <Text color="gray.500">Member since</Text>
                <Text>{formatDate(user.metadata?.creationTime)}</Text>
              </HStack>
              <HStack justify="space-between" py={1}>
                <Text color="gray.500">Last sign-in</Text>
                <Text>{formatDate(user.metadata?.lastSignInTime)}</Text>
              </HStack>
            </Box>
          </VStack>
        </ModalBody>
        <ModalFooter>
          <Button leftIcon={<FiLogOut />} colorScheme="red" variant="ghost" onClick={onSignOut}>
            Sign Out
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
