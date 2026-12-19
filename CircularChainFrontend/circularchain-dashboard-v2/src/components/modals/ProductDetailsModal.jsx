import { useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Circle,
  Divider,
  Flex,
  Heading,
  HStack,
  Link,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerOverlay,
  SimpleGrid,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiCheckCircle, FiCopy, FiDollarSign, FiExternalLink, FiRefreshCw, FiShare2, FiTrash2, FiUserPlus } from 'react-icons/fi';
import { formatDate, formatMoney, getStatusColor, passportUrl, sameEmail } from '../../lib/format';
import { SELLABLE_STATUSES, STATUS } from '../../lib/constants';
import { DeviceArt, StatusBadge } from '../Brand';
import { ChainStatusBadge, TxLink } from '../ChainInfo';

const SOURCE_LABELS = { manual: 'Entered manually', qr: 'Scanned QR code (web)', mobile: 'Mobile app scan' };

function Field({ label, children }) {
  return (
    <Box minW={0}>
      <Text fontSize="13px" color="gray.500" fontWeight={500}>
        {label}
      </Text>
      <Box fontSize="sm" wordBreak="break-all">
        {children}
      </Box>
    </Box>
  );
}

function OfferCard({ inquiry, onRespond }) {
  const [busy, setBusy] = useState(null);
  const respond = async (status) => {
    setBusy(status);
    await onRespond(inquiry, status);
    setBusy(null);
  };
  const price = formatMoney(inquiry.offerPrice);
  const initials = (inquiry.buyerName || inquiry.buyerEmail || '?')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <Box borderRadius="14px" borderWidth="1px" borderColor="violet.100" bg="linear-gradient(160deg, rgba(109,91,208,.07), rgba(109,91,208,0))" p={4}>
      <HStack spacing={2.5} align="center">
        <Circle size="34px" bg="violet.500" color="white" fontSize="12px" fontWeight={800}>
          {initials}
        </Circle>
        <Box flex={1} minW={0}>
          <Text fontWeight={800} fontSize="sm" noOfLines={1}>
            {inquiry.buyerName}
          </Text>
          <Text fontSize="12px" color="gray.500" noOfLines={1}>
            {inquiry.buyerEmail}
          </Text>
        </Box>
        {price && (
          <Text fontSize="22px" fontWeight={800} color="violet.500">
            {price}
          </Text>
        )}
      </HStack>
      {inquiry.message && (
        <Text mt={2.5} fontSize="sm" lineHeight={1.5}>
          &ldquo;{inquiry.message}&rdquo;
        </Text>
      )}
      <SimpleGrid columns={2} spacing={2} mt={3}>
        <Button variant="outline" size="sm" onClick={() => respond('declined')} isLoading={busy === 'declined'} isDisabled={!!busy}>
          Decline offer
        </Button>
        <Button colorScheme="blue" size="sm" onClick={() => respond('accepted')} isLoading={busy === 'accepted'} isDisabled={!!busy}>
          Accept offer
        </Button>
      </SimpleGrid>
    </Box>
  );
}

export default function ProductDetailsModal({
  isOpen,
  onClose,
  product,
  userEmail,
  colors,
  chainConfig,
  onShare,
  onRetryAnchor,
  busyAction,
  offers = [],
  hasPendingInquiry,
  onUpdateStatus,
  onTransfer,
  onDelete,
  onInquire,
  onRespond,
}) {
  const [retrying, setRetrying] = useState(false);
  if (!product) return null;
  const sellable = SELLABLE_STATUSES.includes(product.currentStatus);
  const statusChoice = (status, label) => (
    <Button
      size="sm"
      h="40px"
      variant="outline"
      onClick={() => onUpdateStatus(product, status)}
      isLoading={busyAction === status}
      isDisabled={!!busyAction || product.currentStatus === status}
      borderColor={product.currentStatus === status ? 'blue.500' : colors.borderColor}
      boxShadow={product.currentStatus === status ? '0 0 0 3px rgba(47,111,237,.18)' : 'none'}
      color={product.currentStatus === status ? 'blue.700' : undefined}
      _disabled={{ opacity: product.currentStatus === status ? 1 : 0.5, cursor: 'not-allowed' }}
      leftIcon={product.currentStatus === status ? <FiCheckCircle /> : undefined}
    >
      {label}
    </Button>
  );
  const isOwner = sameEmail(product.owner, userEmail);
  const chain = product.chain || { status: 'disabled' };
  const explorerUrl = chainConfig?.blockchain?.explorerUrl;
  const contractAddress = chain.contractAddress || chainConfig?.blockchain?.contractAddress;

  const retry = async () => {
    setRetrying(true);
    await onRetryAnchor(product);
    setRetrying(false);
  };

  return (
    <Drawer isOpen={isOpen} onClose={onClose} placement="right" size="md">
      <DrawerOverlay bg="blackAlpha.300" />
      <DrawerContent>
        <DrawerCloseButton bg="white" borderRadius="full" boxShadow="sm" top={3.5} right={3.5} zIndex={1} />
        <Box
          h="190px"
          flexShrink={0}
          position="relative"
          bg="radial-gradient(120% 120% at 20% 0%, #DCE7FF 0%, #EEF3FB 45%, #E5F4E8 100%)"
          display="grid"
          placeItems="center"
        >
          <DeviceArt product={product} h="150px" />
          <Box position="absolute" left={5} top={4}>
            <StatusBadge status={product.currentStatus} short />
          </Box>
        </Box>
        <DrawerBody pt={5}>
          <VStack align="stretch" spacing={1} mb={5}>
            <Heading as="h2" size="sm" fontFamily="mono" fontWeight={500} color="gray.500" wordBreak="break-all">
              {product.productID}
            </Heading>
            {product.name && (
              <Text fontSize="22px" fontWeight={800} lineHeight={1.2}>
                {product.name}
              </Text>
            )}
            <HStack flexWrap="wrap" pt={1}>
              <ChainStatusBadge status={chain.status} />
              {chain.status === 'confirmed' && chain.tokenId !== undefined && <Badge colorScheme="blue">Passport #{chain.tokenId}</Badge>}
              {isOwner && <Badge colorScheme="blue">You own this</Badge>}
            </HStack>
          </VStack>
          <VStack align="stretch" spacing={5}>
            {isOwner && (
              <Box borderWidth="1px" borderColor={colors.borderColor} borderRadius="14px" p={4}>
                <Text fontWeight={700} fontSize="sm">
                  Inspection result
                </Text>
                <SimpleGrid columns={3} spacing={2} mt={3}>
                  {statusChoice(STATUS.LIKE_NEW, 'Like New')}
                  {statusChoice(STATUS.REFURBISH, 'Refurbish')}
                  {statusChoice(STATUS.RECYCLE, 'Recycle')}
                </SimpleGrid>
                <Text mt={2} fontSize="12px" color="gray.500">
                  {chainConfig?.blockchain?.enabled ? 'Each change is also recorded on the blockchain.' : 'Changes are saved to the database.'}
                </Text>
                <HStack mt={3} spacing={2}>
                  <Button size="sm" variant="outline" leftIcon={<FiUserPlus />} onClick={() => onTransfer(product)} flex={1}>
                    Transfer ownership
                  </Button>
                  <Button size="sm" variant="ghost" colorScheme="red" leftIcon={<FiTrash2 />} onClick={() => onDelete(product)}>
                    Delete
                  </Button>
                </HStack>
              </Box>
            )}

            {isOwner && offers.length > 0 && (
              <VStack align="stretch" spacing={2.5}>
                <Text fontWeight={800} fontSize="sm">
                  Open offers
                </Text>
                {offers.map((inq) => (
                  <OfferCard key={inq.id} inquiry={inq} onRespond={onRespond} />
                ))}
              </VStack>
            )}

            {!isOwner && sellable && (
              <Button colorScheme="green" leftIcon={<FiDollarSign />} onClick={() => onInquire(product)} isDisabled={hasPendingInquiry}>
                {hasPendingInquiry ? 'Inquiry pending' : 'Send buying inquiry'}
              </Button>
            )}

            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
              <Field label="Owner">{product.owner || 'Unknown'}</Field>
              <Field label="Registered by">{product.scannedBy || 'Unknown'}</Field>
              <Field label="Registered">{formatDate(product.createdAt)}</Field>
              <Field label="Last updated">{formatDate(product.updatedAt || product.createdAt)}</Field>
              <Field label="Registration method">{SOURCE_LABELS[product.source] || 'Unknown'}</Field>
              <Field label="History entries">{product.history?.length || 0}</Field>
            </SimpleGrid>

            {product.notes && (
              <Box p={3} bg={colors.subtleBg} borderRadius="md">
                <Text fontSize="13px" color="gray.500" fontWeight={600} mb={1}>
                  Notes
                </Text>
                <Text fontSize="sm" whiteSpace="pre-wrap">
                  {product.notes}
                </Text>
              </Box>
            )}

            <Box borderWidth="1px" borderColor={colors.borderColor} borderRadius="md" p={4}>
              <Text fontWeight={800} mb={2}>
                Blockchain record
              </Text>
              {chain.status === 'confirmed' && (
                <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                  <Field label="Network">{chain.network}</Field>
                  <Field label="Token ID">#{chain.tokenId}</Field>
                  <Field label="Mint transaction">
                    <TxLink hash={chain.txHash} explorerUrl={explorerUrl} />
                  </Field>
                  <Field label="Contract">
                    {explorerUrl && contractAddress ? (
                      <Link href={`${explorerUrl}/address/${contractAddress}`} isExternal color="blue.500" fontFamily="mono" fontSize="xs">
                        {contractAddress.slice(0, 10)}…{contractAddress.slice(-6)} <FiExternalLink style={{ display: 'inline' }} />
                      </Link>
                    ) : (
                      contractAddress
                    )}
                  </Field>
                </SimpleGrid>
              )}
              {chain.status === 'pending' && (
                <Text fontSize="sm" color={colors.mutedText}>
                  A mint transaction has been submitted to {chain.network || 'the network'} and is waiting for confirmation.
                </Text>
              )}
              {chain.status === 'failed' && (
                <Alert status="error" borderRadius="md" alignItems="start">
                  <AlertIcon />
                  <Box flex={1}>
                    <AlertDescription fontSize="sm">
                      The blockchain transaction failed{chain.error ? `: ${chain.error}` : '.'} The record is safely stored
                      off-chain.
                    </AlertDescription>
                    {isOwner && (
                      <Button size="xs" mt={2} leftIcon={<FiRefreshCw />} onClick={retry} isLoading={retrying}>
                        Retry anchoring
                      </Button>
                    )}
                  </Box>
                </Alert>
              )}
              {chain.status === 'disabled' && (
                <Box>
                  <Text fontSize="sm" color={colors.mutedText}>
                    Off-chain record. Blockchain anchoring was not enabled on the server when this product was registered,
                    so no transaction exists for it. No transaction hashes are simulated.
                  </Text>
                  {isOwner && chainConfig?.blockchain?.enabled && (
                    <Button size="xs" mt={2} leftIcon={<FiRefreshCw />} onClick={retry} isLoading={retrying}>
                      Anchor on-chain now
                    </Button>
                  )}
                </Box>
              )}
            </Box>

            <Box>
              <Text fontWeight={800} mb={3}>
                Status history
              </Text>
              <VStack align="stretch" spacing={0}>
                {(product.history || []).map((entry, index, all) => (
                  <Flex key={entry.id || index} gap={3}>
                    <VStack spacing={0} align="center" pt="6px">
                      <Circle size="10px" bg={`${getStatusColor(entry.status)}.500`} />
                      {index < all.length - 1 && <Box w="2px" flex={1} bg={colors.borderColor} minH="24px" />}
                    </VStack>
                    <Box pb={4} minW={0}>
                      <Text fontSize="sm" fontWeight="medium" wordBreak="break-word">
                        {entry.status}
                      </Text>
                      <Text fontSize="xs" color="gray.500" wordBreak="break-all">
                        {formatDate(entry.timestamp)}
                        {entry.actor ? ` · ${entry.actor}` : ''}
                      </Text>
                      {entry.chain?.txHash && (
                        <HStack spacing={1}>
                          <Text fontSize="xs" color="gray.500">
                            tx
                          </Text>
                          <TxLink hash={entry.chain.txHash} explorerUrl={explorerUrl} />
                        </HStack>
                      )}
                      {entry.chain && !entry.chain.txHash && entry.chain.status !== 'confirmed' && (
                        <ChainStatusBadge status={entry.chain.status} size="xs" />
                      )}
                    </Box>
                  </Flex>
                ))}
              </VStack>
            </Box>

            <Divider />
            <Text fontSize="xs" color="gray.500">
              Anyone with the passport link can view this product’s status and history. Email addresses are never shown on
              the public passport.
            </Text>
          </VStack>
        </DrawerBody>
        <DrawerFooter flexWrap="wrap" gap={2} borderTopWidth="1px" borderColor={colors.borderColor}>
          <Button leftIcon={<FiExternalLink />} variant="ghost" as="a" href={passportUrl(product.id)} target="_blank" rel="noopener noreferrer">
            Open passport
          </Button>
          <Button leftIcon={navigator.share ? <FiShare2 /> : <FiCopy />} colorScheme="blue" onClick={() => onShare(product)}>
            {navigator.share ? 'Share passport' : 'Copy passport link'}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
