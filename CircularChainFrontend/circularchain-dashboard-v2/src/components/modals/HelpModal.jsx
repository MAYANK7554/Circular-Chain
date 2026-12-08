import { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Accordion,
  AccordionButton,
  AccordionIcon,
  AccordionItem,
  AccordionPanel,
  Badge,
  Box,
  Button,
  HStack,
  Link,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Spinner,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiExternalLink, FiGithub } from 'react-icons/fi';
import { API_URL, apiConfigured } from '../../lib/api';
import { GITHUB_URL } from '../../lib/constants';

const FAQ = [
  {
    q: 'How do I register a product?',
    a: 'Click “Add Product”. Type the product ID, or switch to “Scan QR code” to read it with your camera or from a photo. The CircularChain mobile app can also register products by scanning. You become the owner of every product you register.',
  },
  {
    q: 'What do the statuses mean?',
    a: '“Returned - Pending Inspection” is the starting state. After inspection, the owner marks a product “Like New” (ready to resell), “Needs Refurbishment”, or “Recycle”. Every change is added to the product’s history.',
  },
  {
    q: 'How does ownership transfer work?',
    a: 'Owners can transfer a product to any email address. The new owner gets full control; you keep read access to the history. Pending buying inquiries for the product are closed automatically.',
  },
  {
    q: 'How do buying inquiries work?',
    a: 'Products marked “Like New” or “Needs Refurbishment” can receive inquiries from other users. The owner gets a notification and can accept or decline. Accepted buyers see the owner’s email so you can arrange the sale, then the owner transfers the product.',
  },
  {
    q: 'Is my data on the blockchain?',
    a: 'Only when the server has blockchain anchoring configured. Then each product is minted as an ERC-721 passport and status changes and transfers are recorded with real transactions you can open in the block explorer. Email addresses are stored on-chain only as one-way hashes. Otherwise records are labelled “Off-chain record”; transaction hashes are never simulated.',
  },
  {
    q: 'Who can see my email address?',
    a: 'Other users see your email masked (e.g. “ma***@gmail.com”) on products you own. It is shown in full only to people you exchange buying inquiries with. Public passport links never show email addresses.',
  },
  {
    q: 'Can I export my data?',
    a: 'Yes. Use the download button above the product list to export the products you are viewing (CSV or JSON) or your buying inquiries (CSV).',
  },
];

function SystemStatus() {
  const [health, setHealth] = useState({ loading: true });
  useEffect(() => {
    if (!apiConfigured) {
      setHealth({ loading: false, error: 'API URL is not configured for this deployment.' });
      return undefined;
    }
    let cancelled = false;
    axios
      .get(`${API_URL}/api/health`, { timeout: 70_000 })
      .then((res) => !cancelled && setHealth({ loading: false, data: res.data }))
      .catch((err) => !cancelled && setHealth({ loading: false, error: err.message }));
    return () => {
      cancelled = true;
    };
  }, []);

  if (health.loading) {
    return (
      <HStack>
        <Spinner size="sm" />
        <Text fontSize="sm">Checking system status… (the server may take up to a minute to wake up)</Text>
      </HStack>
    );
  }
  if (health.error) {
    return (
      <HStack>
        <Badge colorScheme="red">API unreachable</Badge>
        <Text fontSize="sm">{health.error}</Text>
      </HStack>
    );
  }
  const { storage, blockchain, version } = health.data;
  return (
    <VStack align="start" spacing={1} fontSize="sm">
      <HStack>
        <Badge colorScheme="green">API online</Badge>
        <Text>v{version}</Text>
      </HStack>
      <HStack>
        <Text color="gray.500">Storage:</Text>
        <Text>{storage.kind}</Text>
        {!storage.durable && <Badge colorScheme="orange">not durable</Badge>}
      </HStack>
      <HStack flexWrap="wrap">
        <Text color="gray.500">Blockchain:</Text>
        {blockchain.enabled ? (
          <Text>
            {blockchain.network} · {blockchain.contractAddress?.slice(0, 10)}…
          </Text>
        ) : (
          <Badge>Off-chain mode</Badge>
        )}
      </HStack>
    </VStack>
  );
}

export default function HelpModal({ isOpen, onClose, colors }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'xl' }} scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>Help & Support</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <VStack spacing={6} align="stretch">
            <Accordion allowToggle>
              {FAQ.map((item) => (
                <AccordionItem key={item.q}>
                  <AccordionButton>
                    <Box as="span" flex="1" textAlign="left" fontWeight="medium">
                      {item.q}
                    </Box>
                    <AccordionIcon />
                  </AccordionButton>
                  <AccordionPanel pb={4} fontSize="sm" color={colors.mutedText}>
                    {item.a}
                  </AccordionPanel>
                </AccordionItem>
              ))}
            </Accordion>
            <Box p={4} bg={colors.subtleBg} borderRadius="md">
              <Text fontWeight="semibold" mb={2}>
                System status
              </Text>
              {isOpen && <SystemStatus />}
            </Box>
            <Box>
              <Text fontWeight="semibold" mb={1}>
                Still need help?
              </Text>
              <Text fontSize="sm" color={colors.mutedText}>
                Report a bug or ask a question on{' '}
                <Link href={`${GITHUB_URL}/issues`} isExternal color="blue.500">
                  GitHub Issues <FiExternalLink style={{ display: 'inline' }} />
                </Link>
                .
              </Text>
            </Box>
          </VStack>
        </ModalBody>
        <ModalFooter>
          <Button leftIcon={<FiGithub />} as="a" href={GITHUB_URL} target="_blank" rel="noopener noreferrer" variant="ghost">
            View source
          </Button>
          <Button onClick={onClose}>Close</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
