import { extendTheme } from '@chakra-ui/react';

/**
 * CircularChain design tokens.
 * blue and green are overridden so every existing colorScheme="blue"/"green"
 * picks up the brand colours without touching each component.
 */
export const BRAND = {
  navy: '#13213F',
  navy2: '#1B2D55',
  blue: '#2F6FED',
  green: '#3FA34D',
  violet: '#6D5BD0',
  canvas: '#F4F6FA',
};

const theme = extendTheme({
  config: { initialColorMode: 'light', useSystemColorMode: false },
  fonts: {
    heading: "'Figtree', system-ui, sans-serif",
    body: "'Figtree', system-ui, sans-serif",
    mono: "'IBM Plex Mono', ui-monospace, monospace",
  },
  colors: {
    navy: {
      50: '#EEF1F7', 100: '#D5DCEA', 200: '#AAB7D2', 300: '#7F92B9', 400: '#546DA0',
      500: '#2F4A80', 600: '#1F3566', 700: '#182B52', 800: '#13213F', 900: '#0C1530',
    },
    blue: {
      50: '#EAF1FF', 100: '#CFDFFF', 200: '#A6C2FB', 300: '#78A2F6', 400: '#5086F1',
      500: '#2F6FED', 600: '#2462E0', 700: '#1F55C7', 800: '#1A449E', 900: '#14347A',
    },
    green: {
      50: '#E8F6EA', 100: '#C8EBCD', 200: '#9FDBA8', 300: '#74C981', 400: '#55B663',
      500: '#3FA34D', 600: '#36923F', 700: '#237A3B', 800: '#1C6230', 900: '#154A25',
    },
    violet: {
      50: '#EFEDFD', 100: '#DAD5FA', 200: '#B9B0F3', 300: '#978AEA', 400: '#8070DE',
      500: '#6D5BD0', 600: '#5A49B8', 700: '#483A96', 800: '#382D74', 900: '#282053',
    },
  },
  radii: { md: '10px', lg: '12px', xl: '16px', '2xl': '22px' },
  shadows: {
    card: '0 1px 2px rgba(19,33,63,.04), 0 8px 24px rgba(19,33,63,.05)',
    lift: '0 24px 60px rgba(5,12,30,.25)',
  },
  styles: {
    global: ({ colorMode }) => ({
      body: {
        bg: colorMode === 'dark' ? 'gray.900' : BRAND.canvas,
        color: colorMode === 'dark' ? 'whiteAlpha.900' : BRAND.navy,
        WebkitFontSmoothing: 'antialiased',
      },
    }),
  },
  components: {
    Button: {
      baseStyle: { fontWeight: 700, borderRadius: '10px' },
      defaultProps: { colorScheme: 'blue' },
      variants: {
        outline: (props) =>
          props.colorScheme === 'blue'
            ? {
                borderColor: props.colorMode === 'dark' ? 'whiteAlpha.300' : '#CDD5E1',
                color: props.colorMode === 'dark' ? 'whiteAlpha.900' : '#13213F',
                bg: props.colorMode === 'dark' ? 'transparent' : 'white',
                _hover: { bg: props.colorMode === 'dark' ? 'whiteAlpha.100' : '#F4F6FA' },
              }
            : {},
        solid: (props) =>
          props.colorScheme === 'navy'
            ? { bg: 'navy.800', color: 'white', _hover: { bg: 'navy.700' }, _active: { bg: 'navy.900' } }
            : props.colorScheme === 'blue'
            ? {
                bg: 'linear-gradient(180deg,#3B7BFF,#2462E0)',
                color: 'white',
                boxShadow: '0 1px 0 rgba(255,255,255,.25) inset, 0 6px 16px rgba(47,111,237,.28)',
                _hover: { bg: 'linear-gradient(180deg,#2F6FED,#1F55C7)', _disabled: { bg: 'blue.500' } },
                _active: { bg: '#1F55C7' },
              }
            : props.colorScheme === 'green'
              ? {
                  bg: 'linear-gradient(180deg,#46B455,#36923F)',
                  color: 'white',
                  boxShadow: '0 1px 0 rgba(255,255,255,.25) inset, 0 6px 16px rgba(63,163,77,.25)',
                  _hover: { bg: 'linear-gradient(180deg,#3FA34D,#237A3B)', _disabled: { bg: 'green.500' } },
                }
              : {},
      },
    },
    Badge: {
      baseStyle: { textTransform: 'none', fontWeight: 700, borderRadius: 'full', px: 2.5, py: 0.5 },
    },
    Card: {
      baseStyle: {
        container: { borderRadius: 'xl', boxShadow: 'card' },
      },
    },
    Modal: { baseStyle: { dialog: { borderRadius: 'xl' } } },
    Menu: { baseStyle: { list: { borderRadius: 'lg', boxShadow: 'card' } } },
    Input: { defaultProps: { focusBorderColor: 'blue.500' } },
    Select: { defaultProps: { focusBorderColor: 'blue.500' } },
    Textarea: { defaultProps: { focusBorderColor: 'blue.500' } },
  },
});

export default theme;
