import { useEffect, useState } from 'react';
import {
  Button,
  FormControl,
  FormErrorMessage,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Text,
  VStack,
} from '@chakra-ui/react';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function TransferModal({ isOpen, onClose, product, userEmail, onSubmit }) {
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setEmail('');
      setTouched(false);
      setSubmitting(false);
    }
  }, [isOpen]);

  const trimmed = email.trim().toLowerCase();
  let error = '';
  if (!EMAIL_RE.test(trimmed)) error = 'Enter a valid email address';
  else if (trimmed === userEmail?.toLowerCase()) error = 'You already own this product';

  const submit = async (e) => {
    e?.preventDefault();
    setTouched(true);
    if (error || !product) return;
    setSubmitting(true);
    const ok = await onSubmit(product, trimmed);
    setSubmitting(false);
    if (ok) onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', sm: 'md' }}>
      <ModalOverlay />
      <ModalContent as="form" onSubmit={submit} noValidate>
        <ModalHeader>Transfer Ownership</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <VStack spacing={4} align="stretch">
            {product && (
              <Text fontSize="sm" color="gray.500">
                Product: <b>{product.productID}</b>
              </Text>
            )}
            <Text>Enter the email address of the new owner:</Text>
            <FormControl isInvalid={touched && !!error}>
              <Input
                placeholder="new-owner@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => setTouched(true)}
                type="email"
                autoFocus
              />
              <FormErrorMessage>{error}</FormErrorMessage>
            </FormControl>
            <Text fontSize="xs" color="gray.500">
              The new owner gets full control of this product. You will keep read access to its history.
            </Text>
          </VStack>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" mr={3} onClick={onClose}>
            Cancel
          </Button>
          <Button
            colorScheme="blue"
            type="submit"
            isLoading={submitting}
            loadingText="Transferring..."
            isDisabled={!email}
          >
            Transfer
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
