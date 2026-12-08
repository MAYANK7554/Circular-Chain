import { useEffect, useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Circle,
  Container,
  Flex,
  Heading,
  HStack,
  Image,
  Spinner,
  Text,
  VStack,
} from '@chakra-ui/react';
import { publicApi, getErrorMessage } from '../lib/api';
import { formatDate, getStatusColor } from '../lib/format';
import { ChainStatusBadge, TxLink } from '../components/ChainInfo';
import { useApiConfig } from '../hooks/useDashboardData';
import { useThemeColors } from '../hooks/useThemeColors';

/** Read-only, shareable product passport. No sign-in and no email addresses. */
export default function PassportPage({ passportId }) {
  const colors = useThemeColors();
  const config = useApiConfig();
  const [state, setState] = useState({ loading: true, error: null, passport: null });

  useEffect(() => {
    let cancelled = false;
    publicApi
      .get(`/passports/${encodeURIComponent(passportId)}`)
      .then((res) => !cancelled && setState({ loading: false, error: null, passport: res.data }))
      .catch(
        (err) =>
          !cancelled &&
          setState({
            loading: false,
            passport: null,
            error: err?.response?.status === 404 ? 'This product passport does not exist or was removed.' : getErrorMessage(err),
          })
      );
    return () => {
      cancelled = true;
    };
  }, [passportId]);

  const explorerUrl = config?.blockchain?.explorerUrl;
  const p = state.passport;

  return (
    <Box minH="100vh" bg={colors.bgColor} py={{ base: 6, md: 12 }}>
      <Container maxW="2xl">
        <VStack spacing={6} align="stretch">
          <HStack justify="center">
            <Image src="/logo.png" alt="CircularChain Logo" h="60px" w="auto" objectFit="contain" />
          </HStack>
          <Box bg={colors.cardBg} p={{ base: 5, md: 8 }} borderRadius="xl" boxShadow="xl" borderWidth="1px" borderColor={colors.borderColor}>
            {state.loading && (
              <VStack py={10}>
                <Spinner size="lg" color="blue.500" />
                <Text color="gray.500">Loading product passport…</Text>
              </VStack>
            )}
            {state.error && (
              <Alert status="warning" borderRadius="md">
                <AlertIcon />
                <AlertDescription>{state.error}</AlertDescription>
              </Alert>
            )}
            {p && (
              <VStack align="stretch" spacing={5}>
                <VStack align="start" spacing={2}>
                  <Text fontSize="xs" color="gray.500" textTransform="uppercase" fontWeight="bold">
                    Digital Product Passport
                  </Text>
                  <Heading size="lg" wordBreak="break-all">
                    {p.productID}
                  </Heading>
                  {p.name && <Text color={colors.mutedText}>{p.name}</Text>}
                  <HStack flexWrap="wrap">
                    <Badge colorScheme={getStatusColor(p.currentStatus)} variant="solid" borderRadius="full" px={3}>
                      {p.currentStatus}
                    </Badge>
                    <ChainStatusBadge status={p.chain?.status} />
                  </HStack>
                  <Text fontSize="sm" color="gray.500">
                    Registered {formatDate(p.createdAt)}
                  </Text>
                </VStack>

                {p.chain?.status === 'confirmed' && (
                  <Box p={3} bg={colors.subtleBg} borderRadius="md" fontSize="sm">
                    <Text>
                      Token #{p.chain.tokenId} on {p.chain.network}
                    </Text>
                    <TxLink hash={p.chain.txHash} explorerUrl={explorerUrl} />
                  </Box>
                )}

                <Box>
                  <Text fontWeight="semibold" mb={3}>
                    History
                  </Text>
                  {p.history.map((h, i) => (
                    <Flex key={i} gap={3}>
                      <VStack spacing={0} pt="6px">
                        <Circle size="10px" bg={`${getStatusColor(h.status)}.500`} />
                        {i < p.history.length - 1 && <Box w="2px" flex={1} minH="24px" bg={colors.borderColor} />}
                      </VStack>
                      <Box pb={4}>
                        <Text fontSize="sm" fontWeight="medium">
                          {h.status}
                        </Text>
                        <Text fontSize="xs" color="gray.500">
                          {formatDate(h.timestamp)}
                        </Text>
                        {h.chain?.txHash && <TxLink hash={h.chain.txHash} explorerUrl={explorerUrl} />}
                      </Box>
                    </Flex>
                  ))}
                </Box>
              </VStack>
            )}
          </Box>
          <HStack justify="center">
            <Button as="a" href="/" variant="ghost" colorScheme="blue">
              Open CircularChain dashboard
            </Button>
          </HStack>
        </VStack>
      </Container>
    </Box>
  );
}
