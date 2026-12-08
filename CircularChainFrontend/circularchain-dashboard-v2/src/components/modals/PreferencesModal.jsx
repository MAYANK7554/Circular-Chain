import { useEffect, useState } from 'react';
import {
  Button,
  Divider,
  FormControl,
  FormHelperText,
  FormLabel,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  Switch,
  VStack,
  useColorMode,
} from '@chakra-ui/react';
import { DEFAULT_PREFS } from '../../lib/prefs';
import { FILTER_OPTIONS, SORT_OPTIONS } from '../../lib/constants';

function ToggleRow({ id, label, help, isChecked, onChange }) {
  return (
    <FormControl display="flex" alignItems="center" justifyContent="space-between" gap={4}>
      <VStack align="start" spacing={0}>
        <FormLabel htmlFor={id} mb="0">
          {label}
        </FormLabel>
        {help && <FormHelperText mt={0}>{help}</FormHelperText>}
      </VStack>
      <Switch id={id} colorScheme="blue" isChecked={isChecked} onChange={onChange} />
    </FormControl>
  );
}

export default function PreferencesModal({ isOpen, onClose, prefs, onSave }) {
  const { colorMode, toggleColorMode } = useColorMode();
  const [draft, setDraft] = useState(prefs);

  useEffect(() => {
    if (isOpen) setDraft(prefs);
  }, [isOpen, prefs]);

  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <Modal isOpen={isOpen} onClose={onClose} size={{ base: 'full', md: 'md' }}>
      <ModalOverlay />
      <ModalContent>
        <ModalHeader>Preferences</ModalHeader>
        <ModalCloseButton />
        <ModalBody>
          <VStack spacing={5} align="stretch">
            <ToggleRow
              id="pref-dark-mode"
              label="Dark Mode"
              help="Applies immediately on this device."
              isChecked={colorMode === 'dark'}
              onChange={toggleColorMode}
            />
            <Divider />
            <FormControl>
              <FormLabel>Default sort order</FormLabel>
              <Select value={draft.defaultSort} onChange={(e) => set('defaultSort', e.target.value)}>
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel>Default status filter</FormLabel>
              <Select value={draft.defaultFilter} onChange={(e) => set('defaultFilter', e.target.value)}>
                {FILTER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </FormControl>
            <Divider />
            <ToggleRow
              id="pref-auto-refresh"
              label="Auto-refresh"
              help="Check for new products, inquiries and notifications every 20 seconds."
              isChecked={draft.autoRefresh}
              onChange={(e) => set('autoRefresh', e.target.checked)}
            />
            <ToggleRow
              id="pref-toasts"
              label="Notification pop-ups"
              help="Show a pop-up when a new notification arrives."
              isChecked={draft.notificationToasts}
              onChange={(e) => set('notificationToasts', e.target.checked)}
            />
          </VStack>
        </ModalBody>
        <ModalFooter gap={2} flexWrap="wrap">
          <Button variant="ghost" onClick={() => setDraft(DEFAULT_PREFS)}>
            Reset to defaults
          </Button>
          <Button
            colorScheme="blue"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
          >
            Save
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
