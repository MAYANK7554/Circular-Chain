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
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiCopy, FiExternalLink, FiRefreshCw, FiShare2 } from 'react-icons/fi';
import { formatDate, getStatusColor, passportUrl, sameEmail } from '../../lib/format';
import { ChainStatusBadge, TxLink } from '../ChainInfo';

const SOURCE_LABELS = { manual: 'Entered manually', qr: 'Scanned QR code (web)', mobile: 'Mobile app scan' };

function Field({ label, children }) {
  return (
    <Box minW={0}>
      <Text fontSize="xs" color="gray.500" textTransform="uppercase" fontWeight="semibold">
        {label}
      </Text>
      <Box fontSize="sm" wordBreak="break-all">
        {children}
      </Box>
    </Box>
  );
}

export default function ProductDetailsModal({ isOpen, onClose, product, userEmail, colors, chainConfig, onShare, onRetryAnchor }) {
  const [retrying, setRetrying] = useState(false);
  if (!product) return null;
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
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: '2xl' }} scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader pr={12}>
          <VStack align="start" spacing={1}>
            <Heading size="md" wordBreak="break-all">
              {product.productID}
            </Heading>
            {product.name && (
              <Text fontSize="sm" color="gray.500" fontWeight="normal">
                {product.name}
              </Text>
            )}
            <HStack flexWrap="wrap">
              <Badge colorScheme={getStatusColor(product.currentStatus)} variant="solid" borderRadius="full" px={3}>
                {product.currentStatus}
              </Badge>
              <ChainStatusBadge status={chain.status} />
              {isOwner && <Badge colorScheme="blue">You own this</Badge>}
            </HStack>
          </VStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <VStack align="stretch" spacing={5}>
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
                <Text fontSize="xs" color="gray.500" textTransform="uppercase" fontWeight="semibold" mb={1}>
                  Notes
                </Text>
                <Text fontSize="sm" whiteSpace="pre-wrap">
                  {product.notes}
                </Text>
              </Box>
            )}

            <Box borderWidth="1px" borderColor={colors.borderColor} borderRadius="md" p={4}>
              <Text fontWeight="semibold" mb={2}>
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
              <Text fontWeight="semibold" mb={3}>
                Status History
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
        </ModalBody>
        <ModalFooter flexWrap="wrap" gap={2}>
          <Button leftIcon={<FiExternalLink />} variant="ghost" as="a" href={passportUrl(product.id)} target="_blank" rel="noopener noreferrer">
            Open passport
          </Button>
          <Button leftIcon={navigator.share ? <FiShare2 /> : <FiCopy />} colorScheme="blue" onClick={() => onShare(product)}>
            {navigator.share ? 'Share passport' : 'Copy passport link'}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
