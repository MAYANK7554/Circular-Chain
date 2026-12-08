import {
  Badge,
  Box,
  Button,
  Circle,
  HStack,
  IconButton,
  Popover,
  PopoverArrow,
  PopoverBody,
  PopoverContent,
  PopoverFooter,
  PopoverHeader,
  PopoverTrigger,
  Portal,
  Text,
  Tooltip,
  VStack,
} from '@chakra-ui/react';
import { FiBell, FiCheck, FiDollarSign, FiInbox, FiUserPlus, FiX } from 'react-icons/fi';
import { timeAgo } from '../lib/format';

const ICONS = {
  inquiry_received: { icon: FiInbox, color: 'blue' },
  inquiry_accepted: { icon: FiCheck, color: 'green' },
  inquiry_declined: { icon: FiX, color: 'red' },
  product_received: { icon: FiUserPlus, color: 'purple' },
};

export default function NotificationsPopover({ notifications, colors, onOpenNotification, onMarkAllRead }) {
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <Popover placement="bottom-end" isLazy>
      {({ onClose }) => (
        <>
          <PopoverTrigger>
            <Box position="relative" display="inline-flex">
              <Tooltip label="Notifications">
                <IconButton
                  icon={<FiBell />}
                  variant="ghost"
                  size="md"
                  bg={colors.cardBg}
                  border="1px"
                  borderColor={colors.borderColor}
                  aria-label={unread ? `Notifications (${unread} unread)` : 'Notifications'}
                />
              </Tooltip>
              {unread > 0 && (
                <Badge
                  position="absolute"
                  top="-6px"
                  right="-6px"
                  colorScheme="red"
                  variant="solid"
                  borderRadius="full"
                  fontSize="0.65rem"
                  minW="18px"
                  textAlign="center"
                  pointerEvents="none"
                >
                  {unread > 99 ? '99+' : unread}
                </Badge>
              )}
            </Box>
          </PopoverTrigger>
          <Portal>
            <PopoverContent w={{ base: '92vw', sm: '380px' }} maxW="380px">
              <PopoverArrow />
              <PopoverHeader fontWeight="semibold">
                <HStack justify="space-between">
                  <Text>Notifications</Text>
                  {unread > 0 && <Badge colorScheme="red">{unread} new</Badge>}
                </HStack>
              </PopoverHeader>
              <PopoverBody p={0} maxH="400px" overflowY="auto">
                {notifications.length === 0 ? (
                  <VStack py={8} color="gray.400" spacing={2}>
                    <FiBell size={32} />
                    <Text fontSize="sm" color="gray.500">
                      You’re all caught up
                    </Text>
                  </VStack>
                ) : (
                  notifications.slice(0, 30).map((n) => {
                    const { icon: Icon, color } = ICONS[n.type] || { icon: FiDollarSign, color: 'gray' };
                    return (
                      <HStack
                        key={n.id}
                        as="button"
                        type="button"
                        w="100%"
                        textAlign="left"
                        align="start"
                        spacing={3}
                        px={4}
                        py={3}
                        bg={n.read ? 'transparent' : colors.hoverBg}
                        _hover={{ bg: colors.subtleBg }}
                        borderBottomWidth="1px"
                        borderColor={colors.borderColor}
                        onClick={() => {
                          onClose();
                          onOpenNotification(n);
                        }}
                      >
                        <Circle size="32px" bg={`${color}.100`} color={`${color}.600`} flexShrink={0}>
                          <Icon />
                        </Circle>
                        <Box flex={1} minW={0}>
                          <Text fontSize="sm" fontWeight={n.read ? 'normal' : 'semibold'}>
                            {n.title}
                          </Text>
                          <Text fontSize="xs" color={colors.mutedText} noOfLines={2} wordBreak="break-word">
                            {n.message}
                          </Text>
                          <Text fontSize="xs" color="gray.400" mt={1}>
                            {timeAgo(n.createdAt)}
                          </Text>
                        </Box>
                        {!n.read && <Circle size="8px" bg="blue.500" mt={2} flexShrink={0} />}
                      </HStack>
                    );
                  })
                )}
              </PopoverBody>
              {unread > 0 && (
                <PopoverFooter>
                  <Button size="sm" variant="ghost" w="100%" onClick={onMarkAllRead}>
                    Mark all as read
                  </Button>
                </PopoverFooter>
              )}
            </PopoverContent>
          </Portal>
        </>
      )}
    </Popover>
  );
}
