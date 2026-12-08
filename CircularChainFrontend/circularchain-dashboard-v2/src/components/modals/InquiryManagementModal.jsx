import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Flex,
  HStack,
  Link,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalHeader,
  ModalOverlay,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  VStack,
} from '@chakra-ui/react';
import { FiCheck, FiInbox, FiSend, FiX } from 'react-icons/fi';
import { formatMoney, formatShortDate, getStatusColor, getUrgencyColor, sameEmail } from '../../lib/format';

function InquiryCard({ inquiry, direction, colors, busy, onRespond }) {
  const price = formatMoney(inquiry.offerPrice);
  return (
    <Card variant="outline">
      <CardHeader>
        <Flex justify="space-between" align="start" gap={2}>
          <VStack align="start" spacing={1} minW={0}>
            <Text fontWeight="bold" wordBreak="break-all">
              {inquiry.productDetails?.productID || 'Unknown product'}
            </Text>
            <HStack flexWrap="wrap">
              <Badge colorScheme={getStatusColor(inquiry.status)}>{inquiry.status}</Badge>
              <Badge colorScheme={getUrgencyColor(inquiry.urgency)}>{inquiry.urgency} priority</Badge>
            </HStack>
          </VStack>
          <Text fontSize="sm" color="gray.500" flexShrink={0}>
            {formatShortDate(inquiry.createdAt)}
          </Text>
        </Flex>
      </CardHeader>
      <CardBody>
        <VStack align="stretch" spacing={3}>
          {direction === 'received' ? (
            <Box>
              <Text fontWeight="semibold" mb={1}>
                From:
              </Text>
              <Text wordBreak="break-all">
                {inquiry.buyerName} (<Link href={`mailto:${inquiry.buyerEmail}`}>{inquiry.buyerEmail}</Link>)
              </Text>
              {inquiry.buyerPhone && (
                <Text fontSize="sm" color={colors.mutedText}>
                  Phone: {inquiry.buyerPhone}
                </Text>
              )}
            </Box>
          ) : (
            <Box>
              <Text fontWeight="semibold" mb={1}>
                To:
              </Text>
              <Text wordBreak="break-all">
                {inquiry.status === 'accepted' ? (
                  <Link href={`mailto:${inquiry.productOwner}`}>{inquiry.productOwner}</Link>
                ) : (
                  inquiry.productOwner
                )}
              </Text>
            </Box>
          )}
          {price && (
            <Box>
              <Text fontWeight="semibold" mb={1}>
                {direction === 'received' ? 'Offer Price:' : 'Your Offer:'}
              </Text>
              <Text color="green.500" fontSize="lg" fontWeight="bold">
                {price}
              </Text>
            </Box>
          )}
          <Box>
            <Text fontWeight="semibold" mb={1}>
              {direction === 'received' ? 'Message:' : 'Your Message:'}
            </Text>
            <Text whiteSpace="pre-wrap" wordBreak="break-word">
              {inquiry.message}
            </Text>
          </Box>
          {inquiry.response && (
            <Box p={3} bg={direction === 'received' ? colors.subtleBg : colors.responseBg} borderRadius="md">
              <Text fontWeight="semibold" mb={1}>
                {direction === 'received' ? 'Your Response:' : "Owner's Response:"}
              </Text>
              <Text>{inquiry.response}</Text>
              {inquiry.respondedAt && (
                <Text fontSize="sm" color={colors.mutedText} mt={2}>
                  Responded on {formatShortDate(inquiry.respondedAt)}
                </Text>
              )}
            </Box>
          )}
        </VStack>
      </CardBody>
      {direction === 'received' && inquiry.status === 'pending' && (
        <CardFooter>
          <HStack spacing={2}>
            <Button
              size="sm"
              colorScheme="green"
              leftIcon={<FiCheck />}
              isLoading={busy === 'accepted'}
              isDisabled={!!busy}
              onClick={() => onRespond(inquiry, 'accepted')}
            >
              Accept
            </Button>
            <Button
              size="sm"
              colorScheme="red"
              variant="outline"
              leftIcon={<FiX />}
              isLoading={busy === 'declined'}
              isDisabled={!!busy}
              onClick={() => onRespond(inquiry, 'declined')}
            >
              Decline
            </Button>
          </HStack>
        </CardFooter>
      )}
    </Card>
  );
}

export default function InquiryManagementModal({ isOpen, onClose, inquiries, userEmail, colors, tab, onTabChange, onRespond }) {
  const [busy, setBusy] = useState({});
  const received = inquiries.filter((i) => sameEmail(i.productOwner, userEmail));
  const sent = inquiries.filter((i) => sameEmail(i.buyerEmail, userEmail));

  const respond = async (inquiry, status) => {
    setBusy((b) => ({ ...b, [inquiry.id]: status }));
    await onRespond(inquiry, status);
    setBusy((b) => ({ ...b, [inquiry.id]: null }));
  };

  const empty = (icon, text) => (
    <Box textAlign="center" py={8} color="gray.400">
      <Box display="inline-block">{icon}</Box>
      <Text color="gray.500" mt={4}>
        {text}
      </Text>
    </Box>
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: '6xl' }} scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          <HStack>
            <FiInbox />
            <Text>Buying Inquiries</Text>
          </HStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={6}>
          <Tabs index={tab === 'received' ? 0 : 1} onChange={(index) => onTabChange(index === 0 ? 'received' : 'sent')}>
            <TabList>
              <Tab>
                <HStack>
                  <FiInbox />
                  <Text>Received</Text>
                  <Badge colorScheme="blue">{received.length}</Badge>
                </HStack>
              </Tab>
              <Tab>
                <HStack>
                  <FiSend />
                  <Text>Sent</Text>
                  <Badge colorScheme="green">{sent.length}</Badge>
                </HStack>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel px={{ base: 0, md: 4 }}>
                <VStack spacing={4} align="stretch">
                  {received.length === 0
                    ? empty(<FiInbox size={48} />, 'No inquiries received yet')
                    : received.map((inquiry) => (
                        <InquiryCard
                          key={inquiry.id}
                          inquiry={inquiry}
                          direction="received"
                          colors={colors}
                          busy={busy[inquiry.id]}
                          onRespond={respond}
                        />
                      ))}
                </VStack>
              </TabPanel>
              <TabPanel px={{ base: 0, md: 4 }}>
                <VStack spacing={4} align="stretch">
                  {sent.length === 0
                    ? empty(<FiSend size={48} />, 'No inquiries sent yet')
                    : sent.map((inquiry) => (
                        <InquiryCard key={inquiry.id} inquiry={inquiry} direction="sent" colors={colors} />
                      ))}
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
