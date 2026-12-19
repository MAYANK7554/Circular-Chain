import { useEffect, useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Box,
  Button,
  Container,
  Flex,
  Grid,
  HStack,
  Heading,
  Link,
  SimpleGrid,
  Spinner,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiArrowRight, FiCalendar, FiCheck, FiClock, FiExternalLink, FiLayers, FiPlus, FiRefreshCw, FiShield, FiTrash2 } from 'react-icons/fi';
import { publicApi, getErrorMessage } from '../lib/api';
import { formatDate, formatShortDate, getStatusColor } from '../lib/format';
import { DeviceArt, Logo, StatusBadge } from '../components/Brand';
import { useApiConfig } from '../hooks/useDashboardData';

const MUTED = '#B9C4DB';

function Glow(props) {
  return <Box position="absolute" borderRadius="full" filter="blur(90px)" pointerEvents="none" {...props} />;
}

const STEP = {
  green: { bg: '#3FA34D', icon: FiCheck },
  yellow: { bg: '#E58A00', icon: FiRefreshCw },
  red: { bg: '#C2412D', icon: FiTrash2 },
  gray: { bg: '#8E9AB0', icon: FiPlus },
};

function stepStyle(entry) {
  if (entry.type === 'transfer') return { bg: '#2F6FED', icon: FiArrowRight };
  return STEP[getStatusColor(entry.status)] || STEP.gray;
}

function Fact({ icon, tone, label, value }) {
  return (
    <HStack bg="white" borderRadius="xl" borderWidth="1px" borderColor="#E3E8F0" boxShadow="card" p={5} spacing={3.5}>
      <Box w="40px" h="40px" borderRadius="11px" bg={`${tone}.50`} color={`${tone}.${tone === 'green' ? 700 : 500}`} display="grid" placeItems="center" flexShrink={0}>
        <Box as={icon} boxSize="20px" />
      </Box>
      <Box minW={0}>
        <Text fontSize="13px" color="#6B7A96" fontWeight={500}>
          {label}
        </Text>
        <Text fontSize="20px" fontWeight={800} noOfLines={1}>
          {value}
        </Text>
      </Box>
    </HStack>
  );
}

function shortHash(h) {
  return h ? `${h.slice(0, 18)}…${h.slice(-18)}` : '';
}

/** Read-only, shareable product passport. No sign-in and no email addresses. */
export default function PassportPage({ passportId }) {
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
  const chain = p?.chain || {};
  const confirmed = chain.status === 'confirmed';
  const contract = chain.contractAddress || config?.blockchain?.contractAddress;
  const history = p ? [...(p.history || [])].reverse() : [];
  const txUrl = (hash) => (explorerUrl && hash ? `${explorerUrl}/tx/${hash}` : null);

  return (
    <Box minH="100vh" bg="#F4F6FA" color="navy.800">
      <Box position="relative" bg="linear-gradient(180deg,#13213F,#1B2F5C)" color="white" pb={p ? '120px' : 16} overflow="hidden">
        <Glow w="520px" h="520px" left="-140px" top="-200px" bg="#2F6FED" opacity={0.5} />
        <Glow w="420px" h="420px" right="80px" top="-120px" bg="#3FA34D" opacity={0.35} />
        <Container maxW="6xl" position="relative">
          <Flex h="72px" align="center" gap={4}>
            <Link href="/" _hover={{ textDecoration: 'none' }}>
              <Logo color="white" />
            </Link>
            <Text pl={4} borderLeft="1px solid" borderColor="whiteAlpha.300" fontSize="sm" color={MUTED} display={{ base: 'none', sm: 'block' }}>
              Public product passport
            </Text>
            <Button
              as="a"
              href="/"
              ml="auto"
              size="sm"
              variant="outline"
              color="white"
              borderColor="whiteAlpha.400"
              bg="whiteAlpha.100"
              _hover={{ bg: 'whiteAlpha.200' }}
            >
              Open CircularChain
            </Button>
          </Flex>

          {state.loading && (
            <VStack py={20}>
              <Spinner size="lg" color="white" />
              <Text color={MUTED}>Loading product passport…</Text>
            </VStack>
          )}
          {state.error && (
            <Alert status="warning" borderRadius="lg" mt={10} color="navy.800">
              <AlertIcon />
              <AlertDescription>{state.error}</AlertDescription>
            </Alert>
          )}

          {p && (
            <Grid templateColumns={{ base: '1fr', md: '1fr 360px' }} gap={10} alignItems="center" mt={{ base: 6, md: 10 }}>
              <Box minW={0}>
                {confirmed ? (
                  <HStack
                    display="inline-flex"
                    h="34px"
                    pl={1.5}
                    pr={3.5}
                    borderRadius="full"
                    bg="rgba(63,163,77,.18)"
                    border="1px solid rgba(127,224,138,.4)"
                    fontSize="sm"
                    fontWeight={700}
                    color="#A9EDB2"
                    spacing={2}
                  >
                    <Box w="22px" h="22px" borderRadius="full" bg="green.500" display="grid" placeItems="center" color="white">
                      <FiCheck size={13} strokeWidth={3.2} />
                    </Box>
                    <Text>
                      Verified against passport #{chain.tokenId} on {chain.network}
                    </Text>
                  </HStack>
                ) : (
                  <HStack display="inline-flex" h="34px" px={3.5} borderRadius="full" bg="whiteAlpha.100" border="1px solid" borderColor="whiteAlpha.300" fontSize="sm" fontWeight={700} color="#DDE5F5">
                    <FiClock />
                    <Text>{chain.status === 'pending' ? 'Blockchain record waiting for confirmation' : 'History stored off-chain'}</Text>
                  </HStack>
                )}
                <Text mt={5} fontFamily="mono" fontSize="sm" color={MUTED} wordBreak="break-all">
                  {p.productID}
                </Text>
                <Heading as="h1" mt={1.5} fontSize={{ base: '36px', md: '56px' }} fontWeight={800} letterSpacing="-0.03em" lineHeight={1.04} wordBreak="break-word">
                  {p.name || p.productID}
                </Heading>
                <HStack mt={4} spacing={2} flexWrap="wrap">
                  <StatusBadge status={p.currentStatus} />
                </HStack>
              </Box>
              <Box display={{ base: 'none', md: 'block' }}>
                <DeviceArt product={p} h="230px" />
              </Box>
            </Grid>
          )}
        </Container>
      </Box>

      {p && (
        <Container maxW="6xl" position="relative" mt="-84px" pb={16}>
          <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={4}>
            <Fact icon={FiShield} tone="green" label="Passport" value={confirmed ? `Token #${chain.tokenId}` : 'Off-chain'} />
            <Fact icon={FiCalendar} tone="violet" label="First registered" value={formatShortDate(p.createdAt)} />
            <Fact icon={FiClock} tone="blue" label="Last updated" value={formatShortDate(p.updatedAt || p.createdAt)} />
            <Fact icon={FiLayers} tone="orange" label="Recorded events" value={p.history?.length || 0} />
          </SimpleGrid>

          <Grid templateColumns={{ base: '1fr', lg: '1fr 360px' }} gap={5} mt={5} alignItems="start">
            <Box bg="white" borderRadius="xl" borderWidth="1px" borderColor="#E3E8F0" boxShadow="card" p={{ base: 5, md: 7 }}>
              <Heading as="h2" fontSize="20px" fontWeight={800}>
                History
              </Heading>
              <VStack align="stretch" spacing={0} mt={5}>
                {history.map((h, i) => {
                  const st = stepStyle(h);
                  const link = txUrl(h.chain?.txHash);
                  return (
                    <Flex key={i} gap={3}>
                      <VStack spacing={0}>
                        <Box w="22px" h="22px" borderRadius="full" bg={st.bg} color="white" display="grid" placeItems="center" flexShrink={0}>
                          <Box as={st.icon} boxSize="12px" strokeWidth={3} />
                        </Box>
                        {i < history.length - 1 && <Box w="2px" flex={1} minH="24px" bg="#E3E8F0" />}
                      </VStack>
                      <Box pb={6} flex={1} minW={0}>
                        <Flex justify="space-between" gap={3} flexWrap="wrap">
                          <Text fontWeight={800}>{h.status}</Text>
                          <Text fontSize="13.5px" color="#6B7A96">
                            {formatDate(h.timestamp)}
                          </Text>
                        </Flex>
                        {h.chain?.txHash &&
                          (link ? (
                            <Link href={link} isExternal display="inline-flex" alignItems="center" gap={1.5} mt={1.5} fontFamily="mono" fontSize="12.5px" color="blue.500" bg="blue.50" px={2} py={1} borderRadius="6px" maxW="100%">
                              <Text as="span" noOfLines={1}>
                                {shortHash(h.chain.txHash)}
                              </Text>
                              <FiExternalLink />
                            </Link>
                          ) : (
                            <Text mt={1.5} fontFamily="mono" fontSize="12.5px" color="blue.500" noOfLines={1}>
                              {shortHash(h.chain.txHash)}
                            </Text>
                          ))}
                      </Box>
                    </Flex>
                  );
                })}
              </VStack>
            </Box>

            <VStack align="stretch" spacing={4}>
              <Box borderRadius="xl" p={5.5} px={6} py={5} bg="linear-gradient(155deg,#13213F,#22396E)" color="white" position="relative" overflow="hidden">
                <Glow w="200px" h="200px" right="-60px" bottom="-60px" bg="#6D5BD0" opacity={0.6} filter="blur(60px)" />
                <Heading as="h2" fontSize="16px" fontWeight={800} position="relative">
                  Blockchain record
                </Heading>
                {confirmed ? (
                  <Grid templateColumns="auto 1fr" gap="11px 16px" mt={3.5} fontSize="sm" position="relative">
                    <Text color={MUTED}>Token</Text>
                    <Text textAlign="right" fontWeight={700}>
                      #{chain.tokenId}
                    </Text>
                    <Text color={MUTED}>Standard</Text>
                    <Text textAlign="right" fontWeight={700}>
                      ERC-721
                    </Text>
                    <Text color={MUTED}>Network</Text>
                    <Text textAlign="right" fontWeight={700}>
                      {chain.network}
                    </Text>
                    {contract && (
                      <>
                        <Text color={MUTED}>Contract</Text>
                        <Text textAlign="right" fontFamily="mono" fontSize="13px">
                          {contract.slice(0, 6)}…{contract.slice(-5)}
                        </Text>
                      </>
                    )}
                  </Grid>
                ) : (
                  <Text mt={3} fontSize="sm" color={MUTED} position="relative">
                    {chain.status === 'pending'
                      ? 'A transaction has been submitted and is waiting for confirmation.'
                      : 'This product has no blockchain transaction yet. Its history is stored in the CircularChain database.'}
                  </Text>
                )}
                {confirmed && txUrl(chain.txHash) && (
                  <Button as="a" href={txUrl(chain.txHash)} target="_blank" rel="noopener noreferrer" mt="18px" w="100%" bg="white" color="navy.800" _hover={{ bg: 'gray.100' }} position="relative" rightIcon={<FiExternalLink />}>
                    View mint transaction
                  </Button>
                )}
              </Box>
              <Box bg="white" borderRadius="xl" borderWidth="1px" borderColor="#E3E8F0" boxShadow="card" p={5}>
                <Heading as="h2" fontSize="15px" fontWeight={800}>
                  Privacy
                </Heading>
                <Text mt={2} fontSize="sm" lineHeight={1.6} color="#4A5875">
                  Anyone with this link can read the history. Owners are never named here, and email addresses are stored on-chain
                  only as one-way hashes.
                </Text>
              </Box>
            </VStack>
          </Grid>
        </Container>
      )}
    </Box>
  );
}
