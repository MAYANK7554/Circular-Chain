import { useColorModeValue } from '@chakra-ui/react';

/**
 * All color-mode dependent values used across the dashboard, resolved once at
 * the top of a component (hooks must not be called inside loops or conditions).
 */
export function useThemeColors() {
  return {
    bgColor: useColorModeValue('gray.50', 'gray.900'),
    cardBg: useColorModeValue('white', 'gray.800'),
    borderColor: useColorModeValue('gray.200', 'gray.600'),
    subtleBg: useColorModeValue('gray.50', 'gray.700'),
    headingColor: useColorModeValue('gray.800', 'white'),
    profileBg: useColorModeValue('blue.50', 'blue.900'),
    responseBg: useColorModeValue('blue.50', 'blue.900'),
    hoverBg: useColorModeValue('blue.50', 'whiteAlpha.100'),
    mutedText: useColorModeValue('gray.600', 'gray.400'),
  };
}
