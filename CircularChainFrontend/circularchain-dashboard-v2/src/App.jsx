import { useEffect, useState } from 'react';
import { Box, Button, Container, Heading, Image, Spinner, Text, VStack, useToast } from '@chakra-ui/react';
import { onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from './firebaseconfig';
import { useThemeColors } from './hooks/useThemeColors';
import Dashboard from './Dashboard';
import PassportPage from './views/PassportPage';

const SIGN_IN_ERRORS = {
  'auth/popup-closed-by-user': null, // user cancelled: no error toast
  'auth/cancelled-popup-request': null,
  'auth/popup-blocked': 'Your browser blocked the sign-in pop-up. Allow pop-ups for this site and try again.',
  'auth/unauthorized-domain': 'This domain is not authorised for sign-in in Firebase. Add it under Authentication › Settings › Authorised domains.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
};

function LoginScreen() {
  const toast = useToast();
  const { bgColor, cardBg, borderColor } = useThemeColors();
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast({ title: 'Welcome!', description: 'Successfully signed in with Google', status: 'success', duration: 3000, isClosable: true });
    } catch (error) {
      const message = error.code in SIGN_IN_ERRORS ? SIGN_IN_ERRORS[error.code] : error.message;
      if (message) toast({ title: 'Sign In Failed', description: message, status: 'error', duration: 6000, isClosable: true });
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <Box minH="100vh" bg={bgColor} display="flex" alignItems="center" justifyContent="center" px={4}>
      <Container maxW="md" px={0}>
        <Box bg={cardBg} p={{ base: 6, md: 8 }} borderRadius="xl" boxShadow="2xl" border="1px" borderColor={borderColor}>
          <VStack spacing={8}>
            <VStack spacing={4}>
              <Image src="/logo.png" alt="CircularChain Logo" h={{ base: '110px', md: '150px' }} w="auto" maxW="400px" objectFit="contain" />
              <Heading size="xl" color="blue.600" textAlign="center">
                CircularChain
              </Heading>
              <Text fontSize="lg" color="gray.500" textAlign="center">
                Sustainable Product Management
              </Text>
            </VStack>
            <Button
              colorScheme="blue"
              size="lg"
              width="100%"
              onClick={handleSignIn}
              isLoading={isSigningIn}
              loadingText="Signing in..."
              py={6}
              fontSize="lg"
              fontWeight="semibold"
              borderRadius="lg"
            >
              Sign in with Google
            </Button>
            <Text fontSize="sm" color="gray.500" textAlign="center">
              Use your Google account to access the dashboard
            </Text>
          </VStack>
        </Box>
      </Container>
    </Box>
  );
}

function getPassportId() {
  const id = new URLSearchParams(window.location.search).get('passport');
  return id && id.trim() ? id.trim() : null;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passportId] = useState(getPassportId);

  useEffect(() => onAuthStateChanged(auth, (currentUser) => {
    setUser(currentUser);
    setLoading(false);
  }), []);

  if (passportId) return <PassportPage passportId={passportId} />;

  if (loading) {
    return (
      <Container centerContent py={20}>
        <VStack spacing={6}>
          <Image src="/logo.png" alt="CircularChain Logo" h="120px" w="auto" maxW="300px" objectFit="contain" />
          <Spinner size="xl" color="blue.500" thickness="4px" />
          <Text fontSize="lg" color="gray.500">
            Loading CircularChain...
          </Text>
        </VStack>
      </Container>
    );
  }

  if (!user) return <LoginScreen />;

  // key: remount (and reset all state) when a different account signs in.
  return <Dashboard key={user.uid} user={user} />;
}
