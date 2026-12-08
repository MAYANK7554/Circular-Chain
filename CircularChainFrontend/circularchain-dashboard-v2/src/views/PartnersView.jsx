import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  HStack,
  Link,
  Spinner,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  VStack,
} from '@chakra-ui/react';
import { FiRefreshCw, FiUsers } from 'react-icons/fi';
import { api, getErrorMessage } from '../lib/api';
import { timeAgo } from '../lib/format';

export default function PartnersView({ colors, refreshKey }) {
  const [state, setState] = useState({ loading: true, error: null, partners: [] });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const res = await api.get('/partners');
      setState({ loading: false, error: null, partners: res.data });
    } catch (err) {
      setState({ loading: false, error: getErrorMessage(err), partners: [] });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (state.loading && state.partners.length === 0) {
    return (
      <VStack py={16}>
        <Spinner size="lg" color="blue.500" />
        <Text color="gray.500">Loading partners…</Text>
      </VStack>
    );
  }

  if (state.error) {
    return (
      <Alert status="error" borderRadius="md">
        <AlertIcon />
        <AlertDescription flex={1}>{state.error}</AlertDescription>
        <Button size="sm" leftIcon={<FiRefreshCw />} onClick={load}>
          Retry
        </Button>
      </Alert>
    );
  }

  if (state.partners.length === 0) {
    return (
      <Box textAlign="center" py={20} color="gray.400">
        <Box display="inline-block">
          <FiUsers size={48} />
        </Box>
        <Text color="gray.500" mt={4} fontSize="lg">
          No partners yet.
        </Text>
        <Text color="gray.500" fontSize="sm" maxW="md" mx="auto" mt={2}>
          People you transfer products to, receive products from, or exchange buying inquiries with appear here.
        </Text>
      </Box>
    );
  }

  return (
    <Card bg={colors.cardBg} shadow="lg" borderWidth="1px">
      <TableContainer>
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Partner</Th>
              <Th isNumeric>Sent to</Th>
              <Th isNumeric>Received from</Th>
              <Th isNumeric>Inquiries</Th>
              <Th isNumeric>Deals</Th>
              <Th>Last interaction</Th>
            </Tr>
          </Thead>
          <Tbody>
            {state.partners.map((p) => (
              <Tr key={p.email}>
                <Td>
                  <HStack>
                    <Avatar size="xs" name={p.email} />
                    <VStack align="start" spacing={0}>
                      <Link href={`mailto:${p.email}`} fontSize="sm" color="blue.500">
                        {p.email}
                      </Link>
                      <Text fontSize="xs" color="gray.500" noOfLines={1} maxW="260px">
                        {p.products.slice(0, 3).join(', ')}
                        {p.products.length > 3 ? ` +${p.products.length - 3}` : ''}
                      </Text>
                    </VStack>
                  </HStack>
                </Td>
                <Td isNumeric>{p.productsSent}</Td>
                <Td isNumeric>{p.productsReceived}</Td>
                <Td isNumeric>{p.inquiriesSent + p.inquiriesReceived}</Td>
                <Td isNumeric>{p.acceptedDeals ? <Badge colorScheme="green">{p.acceptedDeals}</Badge> : 0}</Td>
                <Td fontSize="xs" color="gray.500">
                  {timeAgo(p.lastInteraction)}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </TableContainer>
    </Card>
  );
}
