import { useEffect, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  HStack,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  NumberDecrementStepper,
  NumberIncrementStepper,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  Select,
  Text,
  Textarea,
  VStack,
} from '@chakra-ui/react';
import { FiDollarSign, FiSend } from 'react-icons/fi';
import { getStatusColor } from '../../lib/format';

const PHONE_RE = /^[0-9+()\-.\s]{5,30}$/;

function validate(data) {
  const errors = {};
  if (!data.buyerName.trim()) errors.buyerName = 'Your name is required';
  else if (data.buyerName.trim().length > 100) errors.buyerName = 'Name must be at most 100 characters';
  if (data.buyerPhone.trim() && !PHONE_RE.test(data.buyerPhone.trim())) {
    errors.buyerPhone = 'Use digits, spaces and + ( ) - . only';
  }
  if (data.offerPrice !== '' && (isNaN(Number(data.offerPrice)) || Number(data.offerPrice) < 0)) {
    errors.offerPrice = 'Offer must be a positive number';
  }
  const msg = data.message.trim();
  if (!msg) errors.message = 'Message is required';
  else if (msg.length < 5) errors.message = 'Message must be at least 5 characters';
  else if (msg.length > 2000) errors.message = 'Message must be at most 2000 characters';
  return errors;
}

export default function BuyingInquiryModal({ isOpen, onClose, product, user, colors, onSubmit }) {
  const [data, setData] = useState({ message: '', offerPrice: '', buyerName: '', buyerPhone: '', urgency: 'medium' });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setData({ message: '', offerPrice: '', buyerName: user?.displayName || '', buyerPhone: '', urgency: 'medium' });
      setSubmitted(false);
      setSubmitting(false);
    }
  }, [isOpen, user]);

  const errors = validate(data);
  const set = (field) => (e) => setData((d) => ({ ...d, [field]: e.target.value }));

  const submit = async () => {
    setSubmitted(true);
    if (Object.keys(errors).length || !product) return;
    setSubmitting(true);
    const ok = await onSubmit(product, {
      productId: product.id,
      buyerName: data.buyerName.trim(),
      buyerPhone: data.buyerPhone.trim() || null,
      message: data.message.trim(),
      offerPrice: data.offerPrice === '' ? null : Number(data.offerPrice),
      urgency: data.urgency,
    });
    setSubmitting(false);
    if (ok) onClose();
  };

  const show = (field) => submitted && !!errors[field];

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'xl' }} scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>
          <HStack>
            <FiDollarSign />
            <Text>Send Buying Inquiry</Text>
          </HStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          {product && (
            <VStack spacing={4} align="stretch">
              <Box p={4} bg={colors.subtleBg} borderRadius="md">
                <VStack align="start" spacing={2}>
                  <Text fontWeight="bold" fontSize="lg" wordBreak="break-all">
                    {product.productID}
                  </Text>
                  <HStack flexWrap="wrap">
                    <Badge colorScheme={getStatusColor(product.currentStatus)}>{product.currentStatus}</Badge>
                    <Text fontSize="sm" color="gray.500">
                      Owner: {product.owner}
                    </Text>
                  </HStack>
                </VStack>
              </Box>

              <FormControl isRequired isInvalid={show('buyerName')}>
                <FormLabel>Your Name</FormLabel>
                <Input value={data.buyerName} onChange={set('buyerName')} placeholder="Enter your full name" />
                <FormErrorMessage>{errors.buyerName}</FormErrorMessage>
              </FormControl>

              <FormControl isRequired>
                <FormLabel>Your Email</FormLabel>
                <Input type="email" value={user?.email || ''} isReadOnly />
                <FormHelperText>Replies are tied to your signed-in account.</FormHelperText>
              </FormControl>

              <FormControl isInvalid={show('buyerPhone')}>
                <FormLabel>Phone Number</FormLabel>
                <Input type="tel" value={data.buyerPhone} onChange={set('buyerPhone')} placeholder="Enter your phone number" />
                <FormErrorMessage>{errors.buyerPhone}</FormErrorMessage>
              </FormControl>

              <FormControl isInvalid={show('offerPrice')}>
                <FormLabel>Offer Price ($)</FormLabel>
                <NumberInput
                  value={data.offerPrice}
                  onChange={(value) => setData((d) => ({ ...d, offerPrice: value }))}
                  min={0}
                  precision={undefined}
                >
                  <NumberInputField placeholder="Enter your offer price (optional)" />
                  <NumberInputStepper>
                    <NumberIncrementStepper />
                    <NumberDecrementStepper />
                  </NumberInputStepper>
                </NumberInput>
                {show('offerPrice') ? (
                  <FormErrorMessage>{errors.offerPrice}</FormErrorMessage>
                ) : (
                  <FormHelperText>Leave empty if price is negotiable</FormHelperText>
                )}
              </FormControl>

              <FormControl>
                <FormLabel>Urgency</FormLabel>
                <Select value={data.urgency} onChange={set('urgency')}>
                  <option value="low">Low - No rush</option>
                  <option value="medium">Medium - Reasonable timeframe</option>
                  <option value="high">High - Urgent</option>
                </Select>
              </FormControl>

              <FormControl isRequired isInvalid={show('message')}>
                <FormLabel>Message</FormLabel>
                <Textarea
                  value={data.message}
                  onChange={set('message')}
                  placeholder="Please provide details about your interest in this product, intended use, or any questions you have..."
                  rows={4}
                  maxLength={2000}
                />
                {show('message') ? (
                  <FormErrorMessage>{errors.message}</FormErrorMessage>
                ) : (
                  <FormHelperText>Be specific about your requirements and timeline</FormHelperText>
                )}
              </FormControl>
            </VStack>
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" mr={3} onClick={onClose}>
            Cancel
          </Button>
          <Button
            colorScheme="green"
            onClick={submit}
            isLoading={submitting}
            loadingText="Sending..."
            leftIcon={<FiSend />}
          >
            Send Inquiry
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
