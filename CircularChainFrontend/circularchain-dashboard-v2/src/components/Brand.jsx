import { Badge, Box, HStack, Text } from '@chakra-ui/react';
import { getStatusColor } from '../lib/format';
import { STATUS } from '../lib/constants';
import { productKind } from '../lib/kind';

/** The CircularChain mark: a loop with a leaf. `color` sets the loop colour. */
export function LogoMark({ size = 32, color = '#13213F', leaf = '#3FA34D' }) {
  return (
    <Box as="svg" viewBox="0 0 64 64" w={`${size}px`} h={`${size}px`} flexShrink={0} aria-hidden="true">
      <path d="M50.4 16.6A24 24 0 1 0 50.4 47.4" fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" />
      <path d="M27 43C27 28 37 19 53 19C53 35 44 43 27 43Z" fill={leaf} />
      <path d="M29 41L47 25" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
    </Box>
  );
}

export function Logo({ size = 30, color = '#13213F', textColor, fontSize = 'lg' }) {
  return (
    <HStack spacing={2.5}>
      <LogoMark size={size} color={color} />
      <Text fontWeight={800} fontSize={fontSize} color={textColor || color} letterSpacing="-0.01em">
        CircularChain
      </Text>
    </HStack>
  );
}

const ICON_PATHS = {
  laptop: (
    <>
      <rect x="4" y="5" width="16" height="11" rx="1.5" />
      <path d="M2 19h20" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
      <path d="M11 18h2" />
    </>
  ),
  monitor: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  keyboard: (
    <>
      <rect x="2" y="7" width="20" height="10" rx="2" />
      <path d="M6 11h.01M10 11h.01M14 11h.01M18 11h.01M7 14h10" />
    </>
  ),
  package: <path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8" />,
};

const TILE = {
  green: ['green.50', 'green.700'],
  yellow: ['#FFF3E2', '#A66300'],
  red: ['#FDECE8', '#C2412D'],
  gray: ['blue.50', 'blue.500'],
};

/** Rounded icon tile tinted by the product's status. */
export function ProductIcon({ product, size = 40 }) {
  const [bg, fg] = TILE[getStatusColor(product?.currentStatus)] || TILE.gray;
  return (
    <Box w={`${size}px`} h={`${size}px`} borderRadius="11px" bg={bg} display="grid" placeItems="center" flexShrink={0}>
      <Box
        as="svg"
        viewBox="0 0 24 24"
        w={`${size * 0.52}px`}
        h={`${size * 0.52}px`}
        fill="none"
        stroke={fg}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICON_PATHS[productKind(product)]}
      </Box>
    </Box>
  );
}

const STATUS_DOT = { green: '#3FA34D', yellow: '#E58A00', red: '#C2412D', gray: '#8E9AB0' };
const STATUS_STYLE = {
  green: { bg: 'green.50', color: 'green.700' },
  yellow: { bg: '#FFF3E2', color: '#A66300' },
  red: { bg: '#FDECE8', color: '#C2412D' },
  gray: { bg: '#EEF1F6', color: '#4A5875' },
};
const SHORT = { [STATUS.PENDING]: 'Pending inspection' };

/** Soft status pill with a coloured dot. */
export function StatusBadge({ status, short = false, ...props }) {
  const c = getStatusColor(status);
  return (
    <Badge
      {...STATUS_STYLE[c]}
      display="inline-flex"
      alignItems="center"
      gap="6px"
      fontSize="12.5px"
      px={2.5}
      py={1}
      whiteSpace="normal"
      textAlign="left"
      {...props}
    >
      <Box as="span" w="7px" h="7px" borderRadius="full" bg={STATUS_DOT[c]} flexShrink={0} />
      {short ? SHORT[status] || status : status}
    </Badge>
  );
}

/** Simple laptop/device illustration used in product headers. */
export function DeviceArt({ product, h = '150px' }) {
  const kind = productKind(product);
  const id = `g${(product?.id || 'x').replace(/[^a-z0-9]/gi, '')}`;
  const screen = (
    <>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2F6FED" />
          <stop offset=".55" stopColor="#1B2D55" />
          <stop offset="1" stopColor="#3FA34D" />
        </linearGradient>
      </defs>
    </>
  );
  const mark = (x, y, s) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M50.4 16.6A24 24 0 1 0 50.4 47.4" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      <path d="M27 43C27 28 37 19 53 19C53 35 44 43 27 43Z" fill="#7FE08A" />
    </g>
  );
  let body;
  if (kind === 'phone') {
    body = (
      <>
        <ellipse cx="210" cy="238" rx="80" ry="8" fill="rgba(19,33,63,.18)" />
        <rect x="160" y="12" width="100" height="220" rx="18" fill="#2A3450" />
        <rect x="168" y="22" width="84" height="200" rx="11" fill={`url(#${id}s)`} />
        {mark(186, 98, 0.75)}
      </>
    );
  } else if (kind === 'monitor') {
    body = (
      <>
        <ellipse cx="210" cy="238" rx="120" ry="8" fill="rgba(19,33,63,.18)" />
        <rect x="60" y="14" width="300" height="180" rx="10" fill="#2A3450" />
        <rect x="70" y="24" width="280" height="160" rx="4" fill={`url(#${id}s)`} />
        {mark(186, 80, 0.75)}
        <path d="M195 194h30l8 34h-46z" fill="#AEB6C6" />
        <rect x="150" y="226" width="120" height="8" rx="4" fill="#9AA3B5" />
      </>
    );
  } else {
    body = (
      <>
        <ellipse cx="210" cy="236" rx="190" ry="10" fill="rgba(19,33,63,.18)" />
        <rect x="70" y="18" width="280" height="186" rx="12" fill="#2A3450" />
        <rect x="82" y="30" width="256" height="162" rx="4" fill={`url(#${id}s)`} />
        {mark(186, 82, 0.75)}
        <path d="M30 206h360l-22 22H52z" fill="#C3CAD7" />
        <rect x="180" y="206" width="60" height="6" rx="3" fill="#9AA3B5" />
      </>
    );
  }
  return (
    <Box as="svg" viewBox="0 0 420 250" h={h} w="auto" aria-hidden="true">
      {screen}
      {body}
    </Box>
  );
}
