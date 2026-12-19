import { Box, Button, Container, Flex, Grid, HStack, Heading, Image, Link, SimpleGrid, Stack, Text, VStack } from '@chakra-ui/react';
import { FiArrowRight, FiCheck, FiLink, FiMonitor, FiServer, FiShield, FiSmartphone, FiTool } from 'react-icons/fi';
import { Logo, LogoMark, StatusBadge } from '../components/Brand';
import { STATUS, GITHUB_URL } from '../lib/constants';

const DEMO_PASSPORT = (import.meta.env.VITE_DEMO_PASSPORT_ID || '').trim();

function Glow(props) {
  return <Box position="absolute" borderRadius="full" filter="blur(90px)" pointerEvents="none" {...props} />;
}

function Tile({ icon, bg = 'blue.50', color = 'blue.500', size = 40 }) {
  return (
    <Box w={`${size}px`} h={`${size}px`} borderRadius="11px" bg={bg} color={color} display="grid" placeItems="center" flexShrink={0}>
      <Box as={icon} boxSize={`${size * 0.5}px`} />
    </Box>
  );
}

const JOURNEY = [
  {
    icon: FiSmartphone,
    ring: '#8E9AB0',
    title: 'Scanned at the counter',
    text: 'Registered from the mobile app as pending inspection. Passport #9 minted.',
    status: STATUS.PENDING,
  },
  {
    icon: FiTool,
    ring: '#E58A00',
    title: 'Inspected',
    text: 'Minor scuff on the lid flagged. Battery health 91%, data wiped to NIST 800-88.',
    status: STATUS.REFURBISH,
  },
  {
    icon: FiCheck,
    ring: '#3FA34D',
    title: 'Graded Like New',
    text: 'After the refresh it was regraded and listed for resale.',
    status: STATUS.LIKE_NEW,
  },
  {
    icon: FiArrowRight,
    ring: '#2F6FED',
    title: 'Sold to a refurbisher',
    text: 'Renew Labs offered $420. Ownership moved on-chain when the store accepted.',
    status: 'Transferred',
  },
];

const FLOW = [
  { icon: FiSmartphone, title: 'App', sub: 'Web or mobile', bg: 'blue.50', color: 'blue.500' },
  { icon: FiServer, title: 'API', sub: 'Checks ownership', bg: 'violet.50', color: 'violet.500' },
  { icon: FiLink, title: 'Polygon', sub: 'ERC-721 record', bg: 'linear-gradient(135deg,#6D5BD0,#2F6FED)', color: 'white', hl: true },
  { icon: FiShield, title: 'Passport', sub: 'Public link', bg: 'green.50', color: 'green.700' },
];

export default function Landing({ onSignIn, isSigningIn }) {
  const signInButton = (label, props) => (
    <Button onClick={onSignIn} isLoading={isSigningIn} loadingText="Signing in…" {...props}>
      {label}
    </Button>
  );
  const glass = {
    variant: 'outline',
    color: 'white',
    borderColor: 'whiteAlpha.400',
    bg: 'whiteAlpha.100',
    _hover: { bg: 'whiteAlpha.200' },
  };

  return (
    <Box bg="white" color="navy.800" overflowX="hidden">
      {/* ------------------------------- hero ------------------------------- */}
      <Box position="relative" bg="linear-gradient(180deg,#13213F 0%,#172A52 70%,#1A3060 100%)" color="white" overflow="hidden">
        <Glow w="620px" h="620px" left="-160px" top="-220px" bg="#2F6FED" opacity={0.55} />
        <Glow w="520px" h="520px" right="-120px" top="120px" bg="#3FA34D" opacity={0.38} />
        <Glow w="700px" h="300px" left="30%" top="560px" bg="#6D5BD0" opacity={0.35} />
        <Box
          position="absolute"
          inset={0}
          opacity={0.07}
          bgImage="linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)"
          bgSize="48px 48px"
        />

        <Container maxW="7xl" position="relative">
          <Flex as="header" h="80px" align="center" gap={10}>
            <Logo color="white" />
            <HStack as="nav" spacing={8} fontWeight={600} color="#C5CFE4" display={{ base: 'none', md: 'flex' }}>
              <Link href="#how">How it works</Link>
              <Link href="#apps">Apps</Link>
              <Link href={GITHUB_URL} isExternal>
                GitHub
              </Link>
            </HStack>
            <HStack ml="auto" spacing={2.5}>
              {signInButton('Sign in with Google', { ...glass, size: { base: 'sm', sm: 'md' } })}
              {signInButton('Register your store', { colorScheme: 'blue', display: { base: 'none', md: 'inline-flex' } })}
            </HStack>
          </Flex>

          <VStack textAlign="center" pt={{ base: 12, md: 16 }} spacing={0}>
            <HStack
              spacing={2}
              h="34px"
              pl={1.5}
              pr={3.5}
              borderRadius="full"
              bg="whiteAlpha.100"
              border="1px solid"
              borderColor="whiteAlpha.300"
              fontSize="sm"
              fontWeight={600}
              color="#DDE5F5"
            >
              <Box bg="green.500" color="white" borderRadius="full" px={2.5} py="3px" fontSize="12.5px" fontWeight={700}>
                Live
              </Box>
              <Text>Product passports on Polygon Amoy</Text>
            </HStack>
            <Heading
              as="h1"
              mt={6}
              maxW="980px"
              fontSize={{ base: '44px', md: '64px', lg: '76px' }}
              lineHeight={1.02}
              fontWeight={800}
              letterSpacing="-0.035em"
            >
              Give every returned product a history buyers can trust
            </Heading>
            <Text mt={6} maxW="640px" fontSize={{ base: 'lg', md: 'xl' }} lineHeight={1.55} color="#C5CFE4">
              Scan returns at the counter, grade them in one dashboard, and publish an on-chain passport for each item&apos;s
              next owner.
            </Text>
            <Stack direction={{ base: 'column', sm: 'row' }} mt={9} spacing={3}>
              {signInButton('Register your store', { colorScheme: 'green', size: 'lg', h: '52px', px: 7 })}
              {DEMO_PASSPORT ? (
                <Button as="a" href={`/?passport=${encodeURIComponent(DEMO_PASSPORT)}`} size="lg" h="52px" px={6} {...glass}>
                  See a live passport
                </Button>
              ) : (
                <Button as="a" href="#how" size="lg" h="52px" px={6} {...glass}>
                  How it works
                </Button>
              )}
            </Stack>
          </VStack>

          {/* product stage */}
          <Box position="relative" mt={16} h={{ base: '300px', md: '560px', lg: '700px' }}>
            <Box
              position="absolute"
              left="50%"
              transform="translateX(-50%)"
              top={0}
              w={{ base: '100%', lg: '1100px' }}
              borderRadius="18px"
              p="10px"
              bg="whiteAlpha.100"
              border="1px solid"
              borderColor="whiteAlpha.300"
              boxShadow="0 40px 100px rgba(5,12,30,.55)"
            >
              <Box borderRadius="10px" overflow="hidden" bg="white">
                <HStack h="34px" bg="#F4F6FA" borderBottom="1px solid #E3E8F0" px={3.5} spacing="7px">
                  <Box w="10px" h="10px" borderRadius="full" bg="#F26B5B" />
                  <Box w="10px" h="10px" borderRadius="full" bg="#F6C343" />
                  <Box w="10px" h="10px" borderRadius="full" bg="#5BC46A" />
                </HStack>
                <Image src="/landing/dashboard.webp" alt="CircularChain store dashboard with a product table and a product's offer" w="100%" />
              </Box>
            </Box>
            <HStack
              display={{ base: 'none', lg: 'flex' }}
              position="absolute"
              left="-10px"
              top="300px"
              w="300px"
              bg="white"
              color="navy.800"
              borderRadius="xl"
              p={4}
              boxShadow="0 24px 60px rgba(5,12,30,.4)"
              align="start"
              spacing={3}
            >
              <Tile icon={FiShield} bg="green.50" color="green.700" size={36} />
              <Box minW={0}>
                <Text fontWeight={800}>Verified on-chain</Text>
                <Text fontSize="13px" color="#6B7A96">
                  Passport #9, block 54,969,065
                </Text>
                <Text mt={2} fontFamily="mono" fontSize="11.5px" color="blue.500" bg="blue.50" borderRadius="8px" px={2.5} py={2}>
                  0xafd23c45a23027bb…7043eca
                </Text>
              </Box>
            </HStack>
            <Image
              display={{ base: 'none', lg: 'block' }}
              src="/landing/phone-home.webp"
              alt="CircularChain mobile app home screen"
              position="absolute"
              right="-10px"
              top="150px"
              w="260px"
              borderRadius="36px"
              boxShadow="0 0 0 8px #0C1530, 0 40px 80px rgba(5,12,30,.55)"
            />
          </Box>
        </Container>
        <Box position="absolute" left={0} right={0} bottom={0} h="160px" bg="linear-gradient(180deg,rgba(255,255,255,0),#fff)" />
      </Box>

      {/* ------------------------------ journey ----------------------------- */}
      <Container maxW="7xl" pt={10} id="journey">
        <Flex align={{ md: 'flex-end' }} justify="space-between" direction={{ base: 'column', md: 'row' }} gap={4}>
          <Box>
            <Heading fontSize={{ base: '30px', md: '42px' }} fontWeight={800} letterSpacing="-0.025em">
              How CC-LAP-2041 moved from return to resale
            </Heading>
            <Text mt={3} fontSize="lg" color="#4A5875" maxW="620px" lineHeight={1.55}>
              Each step is a status change recorded on Polygon for a Dell Latitude returned to Harbor Electronics.
            </Text>
          </Box>
          {DEMO_PASSPORT && (
            <Button as="a" href={`/?passport=${encodeURIComponent(DEMO_PASSPORT)}`} variant="outline">
              Open its passport
            </Button>
          )}
        </Flex>
        <SimpleGrid columns={{ base: 1, md: 4 }} spacing={5} mt={11} position="relative">
          <Box
            display={{ base: 'none', md: 'block' }}
            position="absolute"
            left="30px"
            right="calc(25% - 31px)"
            top="29px"
            h="4px"
            borderRadius="4px"
            bg="linear-gradient(90deg,#8E9AB0,#E58A00 33%,#3FA34D 66%,#2F6FED)"
          />
          {JOURNEY.map((j) => (
            <Box key={j.title} position="relative">
              <Box w="62px" h="62px" borderRadius="full" bg="white" border={`4px solid ${j.ring}`} display="grid" placeItems="center" color={j.ring}>
                <Box as={j.icon} boxSize="22px" />
              </Box>
              <Text mt={4} fontWeight={800} fontSize="lg">
                {j.title}
              </Text>
              <Text mt={1.5} color="#4A5875" lineHeight={1.55}>
                {j.text}
              </Text>
              {j.status === 'Transferred' ? (
                <Box mt={3} display="inline-flex" alignItems="center" gap="6px" bg="blue.50" color="blue.700" borderRadius="full" px={2.5} py={1} fontSize="12.5px" fontWeight={700}>
                  <Box w="7px" h="7px" borderRadius="full" bg="blue.500" />
                  Transferred
                </Box>
              ) : (
                <StatusBadge mt={3} status={j.status} short />
              )}
            </Box>
          ))}
        </SimpleGrid>
      </Container>

      {/* ------------------------------- apps ------------------------------- */}
      <Container maxW="7xl" mt={{ base: 20, md: 28 }} id="apps">
        <Heading textAlign="center" fontSize={{ base: '30px', md: '42px' }} fontWeight={800} letterSpacing="-0.025em">
          An app for each step of a return
        </Heading>
        <Grid templateColumns={{ base: '1fr', lg: '1fr 1.25fr 1fr' }} gap={5} mt={12}>
          <Box borderRadius="22px" bg="linear-gradient(160deg,#EAF1FF,#F7F9FF)" pt={8} px={8} overflow="hidden">
            <Tile icon={FiSmartphone} bg="white" />
            <Heading mt={4} fontSize="22px" fontWeight={800}>
              Returns desk app
            </Heading>
            <Text mt={2} color="#4A5875" lineHeight={1.55}>
              Scan the QR sticker to register a return or check its history before you accept it.
            </Text>
            <Box mt={7} h="300px" overflow="hidden" display="flex" justifyContent="center">
              <Image src="/landing/phone-home.webp" alt="" w="240px" h="auto" alignSelf="flex-start" flexShrink={0} borderTopRadius="32px" boxShadow="0 0 0 7px #0C1530" mt="7px" />
            </Box>
          </Box>
          <Box borderRadius="22px" bg="linear-gradient(160deg,#13213F,#1F3566)" color="white" pt={8} px={8} overflow="hidden" position="relative">
            <Glow w="300px" h="300px" right="-80px" top="-80px" bg="#2F6FED" opacity={0.5} filter="blur(70px)" />
            <Box position="relative">
              <Tile icon={FiMonitor} bg="whiteAlpha.200" color="white" />
              <Heading mt={4} fontSize="22px" fontWeight={800}>
                Store dashboard
              </Heading>
              <Text mt={2} color="#C5CFE4" lineHeight={1.55}>
                Grade products, answer buying inquiries and transfer ownership, with every change recorded on Polygon.
              </Text>
              <Box mt={7} h="300px" overflow="hidden" borderTopRadius="12px">
                <Image src="/landing/dashboard.webp" alt="" w="190%" maxW="none" ml="-36%" />
              </Box>
            </Box>
          </Box>
          <Box borderRadius="22px" bg="linear-gradient(160deg,#E8F6EA,#F6FBF6)" pt={8} px={8} overflow="hidden">
            <Tile icon={FiShield} bg="white" color="green.700" />
            <Heading mt={4} fontSize="22px" fontWeight={800}>
              Public passport
            </Heading>
            <Text mt={2} color="#4A5875" lineHeight={1.55}>
              Buyers open one link to see the product&apos;s full history. No account needed.
            </Text>
            <Box mt={7} h="300px" overflow="hidden" borderTopRadius="12px" boxShadow="card">
              <Image src="/landing/passport.webp" alt="" w="190%" maxW="none" ml="-12%" />
            </Box>
          </Box>
        </Grid>
      </Container>

      {/* ------------------------------- how -------------------------------- */}
      <Container maxW="7xl" mt={{ base: 20, md: 28 }} id="how">
        <Grid templateColumns={{ base: '1fr', lg: '420px 1fr' }} gap={16} alignItems="center">
          <Box>
            <Heading fontSize={{ base: '30px', md: '40px' }} fontWeight={800} letterSpacing="-0.025em" lineHeight={1.1}>
              What happens when you change a status
            </Heading>
            <Text mt={3.5} fontSize="17px" lineHeight={1.6} color="#4A5875">
              The API checks that you own the product, saves the change, and records it on Polygon. The public passport reads
              it straight back.
            </Text>
            <VStack as="ul" listStyleType="none" align="start" mt={6} spacing={3} fontWeight={600}>
              {[
                'Emails are stored on-chain only as one-way hashes',
                'Rate limits on every write endpoint',
                'Automatic failover between RPC providers',
              ].map((t) => (
                <HStack as="li" key={t} spacing={2.5}>
                  <Tile icon={FiCheck} bg="green.50" color="green.700" size={28} />
                  <Text>{t}</Text>
                </HStack>
              ))}
            </VStack>
          </Box>
          <SimpleGrid
            columns={{ base: 2, md: 4 }}
            spacing={{ base: 3, md: 2 }}
            borderRadius="24px"
            bg="#F4F6FA"
            border="1px solid #E3E8F0"
            p={{ base: 4, md: 9 }}
            alignItems="center"
          >
            {FLOW.map((f, i) => (
              <Flex key={f.title} gap={2} flex={1} w="100%" align="center">
                <VStack
                  flex={1}
                  bg="white"
                  borderRadius="xl"
                  border="1px solid"
                  borderColor={f.hl ? '#B9CCF8' : '#E3E8F0'}
                  boxShadow={f.hl ? '0 0 0 4px #EAF1FF' : 'card'}
                  py={4}
                  spacing={0}
                >
                  <Tile icon={f.icon} bg={f.bg} color={f.color} />
                  <Text mt={2.5} fontWeight={800}>
                    {f.title}
                  </Text>
                  <Text fontSize="13px" color="#6B7A96">
                    {f.sub}
                  </Text>
                </VStack>
                {i < FLOW.length - 1 && (
                  <Box color="#9AA6BC" display={{ base: 'none', md: 'block' }}>
                    <FiArrowRight />
                  </Box>
                )}
              </Flex>
            ))}
          </SimpleGrid>
        </Grid>
      </Container>

      {/* ------------------------------- cta -------------------------------- */}
      <Container maxW="7xl" mt={{ base: 20, md: 28 }}>
        <Flex
          position="relative"
          overflow="hidden"
          borderRadius="28px"
          bg="linear-gradient(120deg,#1F55C7,#2F6FED 45%,#3FA34D)"
          color="white"
          p={{ base: 8, md: 16 }}
          align={{ md: 'center' }}
          justify="space-between"
          direction={{ base: 'column', md: 'row' }}
          gap={6}
        >
          <Box position="absolute" right="-60px" top="-90px" opacity={0.13}>
            <LogoMark size={420} color="#fff" leaf="#fff" />
          </Box>
          <Box position="relative">
            <Heading fontSize={{ base: '32px', md: '44px' }} fontWeight={800} letterSpacing="-0.025em" lineHeight={1.08} maxW="640px">
              Register your store and scan your first return
            </Heading>
            <Text mt={3} fontSize="lg" color="#E4ECFF">
              Passports are minted on the Polygon Amoy testnet, at no cost to your store.
            </Text>
          </Box>
          <HStack position="relative" spacing={3}>
            {signInButton('Register your store', { size: 'lg', h: '54px', px: 7, bg: 'white', color: 'navy.800', _hover: { bg: 'gray.100' } })}
          </HStack>
        </Flex>
      </Container>

      <Container maxW="7xl" as="footer" mt={20}>
        <Flex borderTop="1px solid #E3E8F0" py={8} align="center" justify="space-between" gap={4} wrap="wrap" fontSize="sm" color="#6B7A96">
          <Logo size={26} fontSize="md" />
          <Text>Built for the Walmart Sparkathon</Text>
          <Link href={GITHUB_URL} isExternal>
            View on GitHub
          </Link>
        </Flex>
      </Container>
    </Box>
  );
}
