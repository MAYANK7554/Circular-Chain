import { useMemo } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Box,
  Card,
  CardBody,
  CardHeader,
  Heading,
  HStack,
  Progress,
  SimpleGrid,
  Stat,
  StatHelpText,
  StatLabel,
  StatNumber,
  Text,
  Tooltip,
  VStack,
} from '@chakra-ui/react';
import { STATUS } from '../lib/constants';
import { chainStats, computeStats, inquiryStats, registrationsPerDay } from '../lib/products';

function StatusBar({ label, value, total, color }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <Box>
      <HStack justify="space-between" mb={1}>
        <Text fontSize="sm">{label}</Text>
        <Text fontSize="sm" color="gray.500">
          {value} ({pct}%)
        </Text>
      </HStack>
      <Progress value={pct} colorScheme={color} borderRadius="full" size="sm" aria-label={`${label} ${pct}%`} />
    </Box>
  );
}

function Panel({ title, children, colors }) {
  return (
    <Card bg={colors.cardBg} shadow="lg" borderWidth="1px">
      <CardHeader pb={2}>
        <Heading size="sm">{title}</Heading>
      </CardHeader>
      <CardBody pt={2}>{children}</CardBody>
    </Card>
  );
}

export default function AnalyticsView({ products, myProducts, inquiries, userEmail, colors, chainConfig }) {
  const mine = useMemo(() => computeStats(myProducts), [myProducts]);
  const all = useMemo(() => computeStats(products), [products]);
  const daily = useMemo(() => registrationsPerDay(myProducts, 14), [myProducts]);
  const inq = useMemo(() => inquiryStats(inquiries, userEmail), [inquiries, userEmail]);
  const chain = useMemo(() => chainStats(myProducts), [myProducts]);
  const maxDaily = Math.max(1, ...daily.map((d) => d.count));
  const circular = mine.likeNew + mine.refurbished;
  const inspected = mine.totalProducts - mine.pending;

  return (
    <VStack spacing={6} align="stretch">
      {myProducts.length === 0 && (
        <Alert status="info" borderRadius="md">
          <AlertIcon />
          <AlertDescription>You don’t own any products yet. Add a product to start seeing analytics.</AlertDescription>
        </Alert>
      )}

      <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={6}>
        <Card bg={colors.cardBg} shadow="lg" borderWidth="1px">
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Inspected</StatLabel>
              <StatNumber fontSize="2xl">{inspected}</StatNumber>
              <StatHelpText>{mine.pending} awaiting inspection</StatHelpText>
            </Stat>
          </CardBody>
        </Card>
        <Card bg={colors.cardBg} shadow="lg" borderWidth="1px">
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Kept in circulation</StatLabel>
              <StatNumber fontSize="2xl" color="green.500">
                {inspected ? `${Math.round((circular / inspected) * 100)}%` : '—'}
              </StatNumber>
              <StatHelpText>Like New or refurbishable, of inspected</StatHelpText>
            </Stat>
          </CardBody>
        </Card>
        <Card bg={colors.cardBg} shadow="lg" borderWidth="1px">
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Inquiry acceptance</StatLabel>
              <StatNumber fontSize="2xl" color="blue.500">
                {inq.acceptanceRate === null ? '—' : `${inq.acceptanceRate}%`}
              </StatNumber>
              <StatHelpText>{inq.pendingReceived} awaiting your reply</StatHelpText>
            </Stat>
          </CardBody>
        </Card>
        <Card bg={colors.cardBg} shadow="lg" borderWidth="1px">
          <CardBody>
            <Stat>
              <StatLabel color="gray.500">Network total</StatLabel>
              <StatNumber fontSize="2xl">{all.totalProducts}</StatNumber>
              <StatHelpText>products across all users</StatHelpText>
            </Stat>
          </CardBody>
        </Card>
      </SimpleGrid>

      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
        <Panel title="My products by status" colors={colors}>
          <VStack align="stretch" spacing={4}>
            <StatusBar label="Like New" value={mine.likeNew} total={mine.totalProducts} color="green" />
            <StatusBar label="Needs Refurbishment" value={mine.refurbished} total={mine.totalProducts} color="yellow" />
            <StatusBar label="Recycle" value={mine.recycled} total={mine.totalProducts} color="red" />
            <StatusBar label={STATUS.PENDING} value={mine.pending} total={mine.totalProducts} color="gray" />
          </VStack>
        </Panel>

        <Panel title="Registrations, last 14 days" colors={colors}>
          <HStack align="end" spacing={1} h="140px" role="img" aria-label="Products registered per day">
            {daily.map((d) => (
              <Tooltip key={d.key} label={`${d.date.toLocaleDateString()}: ${d.count}`} hasArrow>
                <VStack flex={1} spacing={1} justify="end" h="100%">
                  <Box
                    w="100%"
                    bg={d.count ? 'blue.400' : colors.borderColor}
                    borderRadius="sm"
                    h={`${Math.max(4, (d.count / maxDaily) * 110)}px`}
                  />
                </VStack>
              </Tooltip>
            ))}
          </HStack>
          <HStack justify="space-between" mt={2} fontSize="xs" color="gray.500">
            <Text>{daily[0]?.date.toLocaleDateString()}</Text>
            <Text>
              {mine.thisWeek} this week · {mine.lastWeek} last week
            </Text>
            <Text>Today</Text>
          </HStack>
        </Panel>

        <Panel title="Buying inquiries" colors={colors}>
          <SimpleGrid columns={{ base: 2, sm: 3 }} spacing={4}>
            <Stat size="sm">
              <StatLabel>Received</StatLabel>
              <StatNumber>{inq.received}</StatNumber>
            </Stat>
            <Stat size="sm">
              <StatLabel>Accepted</StatLabel>
              <StatNumber color="green.500">{inq.acceptedReceived}</StatNumber>
            </Stat>
            <Stat size="sm">
              <StatLabel>Declined</StatLabel>
              <StatNumber color="red.500">{inq.declinedReceived}</StatNumber>
            </Stat>
            <Stat size="sm">
              <StatLabel>Sent</StatLabel>
              <StatNumber>{inq.sent}</StatNumber>
            </Stat>
            <Stat size="sm">
              <StatLabel>Sent & accepted</StatLabel>
              <StatNumber color="green.500">{inq.acceptedSent}</StatNumber>
            </Stat>
          </SimpleGrid>
        </Panel>

        <Panel title="Blockchain anchoring" colors={colors}>
          {chainConfig?.blockchain?.enabled ? (
            <Text fontSize="sm" mb={3} color={colors.mutedText}>
              Anchoring to {chainConfig.blockchain.network}.
            </Text>
          ) : (
            <Alert status="info" borderRadius="md" mb={3} py={2}>
              <AlertIcon />
              <AlertDescription fontSize="sm">
                Blockchain anchoring is not configured on the server. New records are stored off-chain only.
              </AlertDescription>
            </Alert>
          )}
          <VStack align="stretch" spacing={4}>
            <StatusBar label="On-chain (confirmed)" value={chain.confirmed} total={myProducts.length} color="green" />
            <StatusBar label="Pending confirmation" value={chain.pending} total={myProducts.length} color="yellow" />
            <StatusBar label="Failed" value={chain.failed} total={myProducts.length} color="red" />
            <StatusBar label="Off-chain only" value={chain.offChain} total={myProducts.length} color="gray" />
          </VStack>
        </Panel>
      </SimpleGrid>
    </VStack>
  );
}
