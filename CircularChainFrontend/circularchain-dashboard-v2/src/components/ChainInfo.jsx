import { Badge, HStack, Link, Text, Tooltip } from '@chakra-ui/react';
import { FiExternalLink } from 'react-icons/fi';

const LABELS = {
  confirmed: { label: 'On-chain', color: 'green', tip: 'Recorded on the blockchain with a confirmed transaction.' },
  pending: { label: 'Anchoring…', color: 'yellow', tip: 'Transaction submitted, waiting for confirmation.' },
  failed: { label: 'Anchoring failed', color: 'red', tip: 'The blockchain transaction failed. The record is stored off-chain.' },
  skipped: { label: 'Off-chain', color: 'gray', tip: 'Not anchored because the product passport is not on-chain.' },
  disabled: {
    label: 'Off-chain record',
    color: 'gray',
    tip: 'Blockchain anchoring is not configured on the server. This record is stored in the database only.',
  },
};

export function ChainStatusBadge({ status, size = 'sm' }) {
  const info = LABELS[status || 'disabled'] || LABELS.disabled;
  return (
    <Tooltip label={info.tip} hasArrow>
      <Badge colorScheme={info.color} variant="subtle" fontSize={size === 'xs' ? '2xs' : 'xs'}>
        {info.label}
      </Badge>
    </Tooltip>
  );
}

export function TxLink({ hash, explorerUrl, label }) {
  if (!hash) return null;
  const short = `${hash.slice(0, 10)}…${hash.slice(-6)}`;
  if (!explorerUrl) {
    return (
      <Text as="span" fontFamily="mono" fontSize="xs">
        {label || short}
      </Text>
    );
  }
  return (
    <Link href={`${explorerUrl}/tx/${hash}`} isExternal fontFamily="mono" fontSize="xs" color="blue.500">
      <HStack as="span" spacing={1} display="inline-flex">
        <span>{label || short}</span>
        <FiExternalLink />
      </HStack>
    </Link>
  );
}
