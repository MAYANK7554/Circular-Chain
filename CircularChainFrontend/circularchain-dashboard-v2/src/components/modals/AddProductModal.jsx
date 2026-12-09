import { useEffect, useState } from 'react';
import {
  Alert,
  AlertDescription,
  AlertIcon,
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
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs,
  Text,
  Textarea,
  VStack,
} from '@chakra-ui/react';
import { FiEdit3, FiPlus } from 'react-icons/fi';
import { BsQrCodeScan } from 'react-icons/bs';
import QrScanner from '../QrScanner';

const EMPTY = { productID: '', name: '', notes: '', source: 'manual' };

function validate(form) {
  const errors = {};
  const id = form.productID.trim();
  if (!id) errors.productID = 'Product ID is required';
  else if (id.length > 100) errors.productID = 'Product ID must be at most 100 characters';
  // eslint-disable-next-line no-control-regex -- intentionally rejecting control characters
  else if (/[\u0000-\u001f\u007f]/.test(id)) errors.productID = 'Product ID cannot contain line breaks or control characters';
  if (form.name.trim().length > 120) errors.name = 'Name must be at most 120 characters';
  if (form.notes.trim().length > 1000) errors.notes = 'Notes must be at most 1000 characters';
  return errors;
}

export default function AddProductModal({ isOpen, onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY);
  const [tab, setTab] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(EMPTY);
      setTab(0);
      setSubmitted(false);
      setSubmitting(false);
    }
  }, [isOpen]);

  const errors = validate(form);
  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value, ...(field === 'productID' ? { source: 'manual' } : {}) }));

  const onScanned = (text) => {
    setForm((f) => ({ ...f, productID: text.slice(0, 100), source: 'qr' }));
    setTab(0);
  };

  const submit = async (e) => {
    e?.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) {
      setTab(0);
      return;
    }
    setSubmitting(true);
    const ok = await onSubmit({
      productID: form.productID.trim(),
      name: form.name.trim() || null,
      notes: form.notes.trim() || null,
      source: form.source,
    });
    setSubmitting(false);
    if (ok) onClose();
  };

  const show = (field) => submitted && !!errors[field];

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'lg' }} scrollBehavior="inside">
      <ModalOverlay />
      <ModalContent as="form" onSubmit={submit} noValidate>
        <ModalHeader>
          <HStack>
            <FiPlus />
            <Text>Add Product</Text>
          </HStack>
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <Tabs index={tab} onChange={setTab} isLazy variant="soft-rounded" colorScheme="blue" size="sm">
            <TabList mb={4} flexWrap="wrap" gap={2}>
              <Tab>
                <HStack>
                  <FiEdit3 />
                  <Text>Enter manually</Text>
                </HStack>
              </Tab>
              <Tab>
                <HStack>
                  <BsQrCodeScan />
                  <Text>Scan QR code</Text>
                </HStack>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel p={0}>
                <VStack spacing={4} align="stretch">
                  {form.source === 'qr' && form.productID && (
                    <Alert status="success" borderRadius="md">
                      <AlertIcon />
                      <AlertDescription fontSize="sm">Product ID read from QR code. Review it and register.</AlertDescription>
                    </Alert>
                  )}
                  <FormControl isRequired isInvalid={show('productID')}>
                    <FormLabel>Product ID</FormLabel>
                    <Input
                      value={form.productID}
                      onChange={set('productID')}
                      placeholder="e.g. SKU-12345 or a serial number"
                      autoFocus
                      maxLength={100}
                    />
                    {show('productID') ? (
                      <FormErrorMessage>{errors.productID}</FormErrorMessage>
                    ) : (
                      <FormHelperText>Must be unique. Each product gets one passport.</FormHelperText>
                    )}
                  </FormControl>
                  <FormControl isInvalid={show('name')}>
                    <FormLabel>Name</FormLabel>
                    <Input value={form.name} onChange={set('name')} placeholder="Optional, e.g. Wireless headphones" maxLength={120} />
                    <FormErrorMessage>{errors.name}</FormErrorMessage>
                  </FormControl>
                  <FormControl isInvalid={show('notes')}>
                    <FormLabel>Notes</FormLabel>
                    <Textarea
                      value={form.notes}
                      onChange={set('notes')}
                      placeholder="Optional: condition on arrival, return reason…"
                      rows={3}
                      maxLength={1000}
                    />
                    <FormErrorMessage>{errors.notes}</FormErrorMessage>
                  </FormControl>
                  <Text fontSize="xs" color="gray.500">
                    New products start as “Returned - Pending Inspection” and are owned by you.
                  </Text>
                </VStack>
              </TabPanel>
              <TabPanel p={0}>
                <QrScanner onResult={onScanned} />
              </TabPanel>
            </TabPanels>
          </Tabs>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" mr={3} onClick={onClose}>
            Cancel
          </Button>
          <Button colorScheme="blue" type="submit" leftIcon={<FiPlus />} isLoading={submitting} loadingText="Registering...">
            Register Product
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
