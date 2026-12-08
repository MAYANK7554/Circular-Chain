import { memo } from 'react';
import {
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Circle,
  Collapse,
  Flex,
  Heading,
  HStack,
  IconButton,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Portal,
  Text,
  VStack,
} from '@chakra-ui/react';
import {
  FiCalendar,
  FiCheckCircle,
  FiChevronDown,
  FiChevronUp,
  FiDollarSign,
  FiEye,
  FiMoreVertical,
  FiRefreshCw,
  FiShield,
  FiTrash2,
  FiUser,
  FiUserPlus,
} from 'react-icons/fi';
import { formatDate, getStatusColor, sameEmail } from '../lib/format';
import { SELLABLE_STATUSES, STATUS } from '../lib/constants';

function ProductCard({
  product,
  userEmail,
  colors,
  historyExpanded,
  busyAction,
  hasPendingInquiry,
  onToggleHistory,
  onUpdateStatus,
  onTransfer,
  onDelete,
  onInquire,
  onViewDetails,
}) {
  const isOwner = sameEmail(product.owner, userEmail);
  const sellable = SELLABLE_STATUSES.includes(product.currentStatus);
  const statusButton = (status, label, props) => (
    <Button
      size="sm"
      onClick={() => onUpdateStatus(product, status)}
      flex={1}
      isLoading={busyAction === status}
      isDisabled={!!busyAction || product.currentStatus === status}
      {...props}
    >
      {label}
    </Button>
  );

  return (
    <Card
      bg={colors.cardBg}
      shadow="lg"
      borderWidth="1px"
      borderColor={colors.borderColor}
      borderRadius="xl"
      overflow="hidden"
      transition="all 0.3s"
      h="100%"
      _hover={{
        transform: 'translateY(-4px)',
        shadow: '2xl',
        borderColor: 'blue.300',
      }}
    >
      <CardHeader pb={3}>
        <Flex justifyContent="space-between" alignItems="start" gap={2}>
          <VStack align="start" spacing={2} minW={0}>
            <HStack minW={0}>
              <Circle size="10px" bg={`${getStatusColor(product.currentStatus)}.500`} flexShrink={0} />
              <Heading size="md" color={colors.headingColor} wordBreak="break-word">
                {product.productID}
              </Heading>
            </HStack>
            <VStack align="start" spacing={1} minW={0}>
              <Text fontSize="sm" color="gray.500">
                <FiCalendar style={{ display: 'inline', marginRight: '4px' }} />
                {formatDate(product.createdAt)}
              </Text>
              <Text fontSize="sm" color="gray.500" wordBreak="break-all">
                <FiUser style={{ display: 'inline', marginRight: '4px' }} />
                {product.owner || 'Unknown'}
              </Text>
            </VStack>
          </VStack>
          <VStack align="end" spacing={2} flexShrink={0}>
            <Badge
              colorScheme={getStatusColor(product.currentStatus)}
              variant="solid"
              borderRadius="full"
              px={3}
              py={1}
              fontSize="xs"
              whiteSpace="normal"
              textAlign="center"
            >
              {product.currentStatus}
            </Badge>
            <Menu isLazy>
              <MenuButton
                as={IconButton}
                icon={<FiMoreVertical />}
                variant="ghost"
                size="sm"
                aria-label={`Actions for ${product.productID}`}
              />
              <Portal>
                <MenuList zIndex="popover">
                <MenuItem icon={<FiEye />} onClick={() => onViewDetails(product)}>
                  View Details
                </MenuItem>
                {!isOwner && sellable && (
                  <MenuItem
                    icon={<FiDollarSign />}
                    onClick={() => onInquire(product)}
                    color="green.500"
                    isDisabled={hasPendingInquiry}
                  >
                    {hasPendingInquiry ? 'Inquiry Pending' : 'Send Buying Inquiry'}
                  </MenuItem>
                )}
                {isOwner && (
                  <MenuItem icon={<FiUserPlus />} onClick={() => onTransfer(product)}>
                    Transfer Ownership
                  </MenuItem>
                )}
                {isOwner && (
                  <MenuItem icon={<FiTrash2 />} color="red.500" onClick={() => onDelete(product)}>
                    Delete Product
                  </MenuItem>
                )}
                </MenuList>
              </Portal>
            </Menu>
          </VStack>
        </Flex>
      </CardHeader>

      <CardBody pt={0}>
        <VStack align="stretch" spacing={4}>
          <Box>
            <Text fontWeight="semibold" mb={2}>
              Status History
            </Text>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onToggleHistory(product.id)}
              mb={2}
              rightIcon={historyExpanded ? <FiChevronUp /> : <FiChevronDown />}
              aria-expanded={!!historyExpanded}
            >
              {historyExpanded ? 'Hide History' : 'Show History'}
            </Button>
            <Collapse in={!!historyExpanded} animateOpacity>
              <VStack align="start" spacing={1}>
                {product.history && product.history.length > 0 ? (
                  product.history.map((entry, index) => (
                    <HStack key={entry.id || index} spacing={2} align="start">
                      <Circle size="8px" mt="6px" bg={`${getStatusColor(entry.status)}.500`} flexShrink={0} />
                      <Text fontSize="sm" color={colors.mutedText} wordBreak="break-word">
                        {formatDate(entry.timestamp || product.createdAt)} - {entry.status}
                      </Text>
                    </HStack>
                  ))
                ) : (
                  <Text fontSize="sm" color="gray.500">
                    No status history available
                  </Text>
                )}
              </VStack>
            </Collapse>
          </Box>
        </VStack>
      </CardBody>

      <CardFooter pt={0}>
        <VStack w="100%" spacing={3}>
          {isOwner ? (
            <>
              <HStack w="100%" spacing={2}>
                {statusButton(STATUS.LIKE_NEW, 'Like New', { colorScheme: 'green', leftIcon: <FiCheckCircle /> })}
                {statusButton(STATUS.REFURBISH, 'Refurbish', { colorScheme: 'yellow', leftIcon: <FiRefreshCw /> })}
              </HStack>
              <HStack w="100%" spacing={2}>
                {statusButton(STATUS.RECYCLE, 'Recycle', {
                  colorScheme: 'red',
                  leftIcon: <FiTrash2 />,
                  variant: 'outline',
                })}
                <Button
                  size="sm"
                  colorScheme="blue"
                  onClick={() => onTransfer(product)}
                  leftIcon={<FiUserPlus />}
                  flex={1}
                  variant="outline"
                  isDisabled={!!busyAction}
                >
                  Transfer
                </Button>
              </HStack>
            </>
          ) : (
            <VStack w="100%" spacing={2}>
              <Box
                w="100%"
                textAlign="center"
                py={3}
                bg={colors.subtleBg}
                borderRadius="md"
                border="1px dashed"
                borderColor="gray.300"
              >
                <VStack spacing={2}>
                  <FiShield color="gray" size={16} />
                  <Text fontSize="xs" color="gray.500" wordBreak="break-all">
                    Owner: {product.owner || 'Unknown'}
                  </Text>
                </VStack>
              </Box>
              {sellable && (
                <Button
                  size="sm"
                  colorScheme="green"
                  onClick={() => onInquire(product)}
                  leftIcon={<FiDollarSign />}
                  w="100%"
                  variant="outline"
                  isDisabled={hasPendingInquiry}
                >
                  {hasPendingInquiry ? 'Inquiry Pending' : 'Send Buying Inquiry'}
                </Button>
              )}
            </VStack>
          )}
        </VStack>
      </CardFooter>
    </Card>
  );
}

export default memo(ProductCard);
