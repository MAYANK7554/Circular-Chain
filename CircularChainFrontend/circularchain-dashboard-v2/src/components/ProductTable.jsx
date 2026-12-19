import { memo } from 'react';
import {
  Box,
  HStack,
  IconButton,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  Portal,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from '@chakra-ui/react';
import { FiCheckCircle, FiDollarSign, FiEye, FiMoreHorizontal, FiRefreshCw, FiTrash2, FiUserPlus } from 'react-icons/fi';
import { formatMoney, formatShortDate, sameEmail } from '../lib/format';
import { SELLABLE_STATUSES, STATUS } from '../lib/constants';
import { ProductIcon, StatusBadge } from './Brand';
import { ChainStatusBadge } from './ChainInfo';

function PassportCell({ chain }) {
  if (chain?.status === 'confirmed' && chain.tokenId !== undefined && chain.tokenId !== null) {
    return (
      <Text fontFamily="mono" fontSize="13px">
        #{chain.tokenId}
      </Text>
    );
  }
  return <ChainStatusBadge status={chain?.status} />;
}

function OfferCell({ offers }) {
  if (!offers?.length) return <Text color="gray.400">None</Text>;
  const priced = offers.map((o) => o.offerPrice).filter((v) => v !== null && v !== undefined);
  const best = priced.length ? formatMoney(Math.max(...priced)) : null;
  return (
    <Text fontWeight={700} color="violet.500">
      {best ? `${best} offer` : `${offers.length} inquiry`}
      {best && offers.length > 1 ? ` +${offers.length - 1}` : ''}
    </Text>
  );
}

function ProductTable({
  products,
  userEmail,
  colors,
  busy,
  selectedId,
  pendingInquiryProductIds,
  offersByProduct,
  onUpdateStatus,
  onTransfer,
  onDelete,
  onInquire,
  onViewDetails,
}) {
  return (
    <Box bg={colors.cardBg} borderWidth="1px" borderColor={colors.borderColor} borderRadius="xl" boxShadow="card" overflowX="auto">
      <Table size="md" aria-label="Products">
        <Thead>
          <Tr>
            {['Product', 'Status', 'Passport', 'Owner', 'Offers', 'Registered', ''].map((h, i) => (
              <Th key={i} textTransform="none" letterSpacing="normal" fontSize="12.5px" fontWeight={600} color="gray.500" py={3}>
                {h}
              </Th>
            ))}
          </Tr>
        </Thead>
        <Tbody>
          {products.map((p) => {
            const mine = sameEmail(p.owner, userEmail);
            const sellable = SELLABLE_STATUSES.includes(p.currentStatus);
            const selected = p.id === selectedId;
            const status = (s, label, icon) => (
              <MenuItem icon={icon} isDisabled={!!busy[p.id] || p.currentStatus === s} onClick={() => onUpdateStatus(p, s)}>
                Mark {label}
              </MenuItem>
            );
            return (
              <Tr
                key={p.id}
                data-testid="product-row"
                cursor="pointer"
                onClick={() => onViewDetails(p)}
                bg={selected ? colors.hoverBg : undefined}
                boxShadow={selected ? 'inset 3px 0 0 #2F6FED' : undefined}
                _hover={{ bg: colors.hoverBg }}
              >
                <Td py={3}>
                  <HStack spacing={3}>
                    <ProductIcon product={p} />
                    <Box minW={0}>
                      <Text fontWeight={700} noOfLines={1}>
                        {p.name || p.productID}
                      </Text>
                      <Text fontFamily="mono" fontSize="12px" color="gray.500">
                        {p.productID}
                      </Text>
                    </Box>
                  </HStack>
                </Td>
                <Td>
                  <StatusBadge status={p.currentStatus} short />
                </Td>
                <Td>
                  <PassportCell chain={p.chain} />
                </Td>
                <Td maxW="220px">
                  <Text noOfLines={1} color={mine ? undefined : 'gray.500'} fontWeight={mine ? 600 : 400}>
                    {mine ? 'You' : p.owner || 'Unknown'}
                  </Text>
                </Td>
                <Td>{mine ? <OfferCell offers={offersByProduct.get(p.id)} /> : null}</Td>
                <Td color="gray.500" whiteSpace="nowrap">
                  {formatShortDate(p.createdAt)}
                </Td>
                <Td textAlign="right" onClick={(e) => e.stopPropagation()}>
                  <Menu isLazy placement="bottom-end">
                    <MenuButton as={IconButton} icon={<FiMoreHorizontal />} variant="ghost" size="sm" aria-label={`Actions for ${p.productID}`} />
                    <Portal>
                      <MenuList zIndex="popover">
                        <MenuItem icon={<FiEye />} onClick={() => onViewDetails(p)}>
                          View details
                        </MenuItem>
                        {mine && (
                          <>
                            <MenuDivider />
                            {status(STATUS.LIKE_NEW, 'Like New', <FiCheckCircle />)}
                            {status(STATUS.REFURBISH, 'for refurbishment', <FiRefreshCw />)}
                            {status(STATUS.RECYCLE, 'for recycling', <FiTrash2 />)}
                            <MenuDivider />
                            <MenuItem icon={<FiUserPlus />} onClick={() => onTransfer(p)}>
                              Transfer ownership
                            </MenuItem>
                            <MenuItem icon={<FiTrash2 />} color="red.500" onClick={() => onDelete(p)}>
                              Delete product
                            </MenuItem>
                          </>
                        )}
                        {!mine && sellable && (
                          <MenuItem icon={<FiDollarSign />} isDisabled={pendingInquiryProductIds.has(p.id)} onClick={() => onInquire(p)}>
                            {pendingInquiryProductIds.has(p.id) ? 'Inquiry pending' : 'Send buying inquiry'}
                          </MenuItem>
                        )}
                      </MenuList>
                    </Portal>
                  </Menu>
                </Td>
              </Tr>
            );
          })}
        </Tbody>
      </Table>
    </Box>
  );
}

export default memo(ProductTable);
