import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AlertDescription, AlertIcon, Box, Button, HStack, Input, Spinner, Text, VStack } from '@chakra-ui/react';
import { FiCamera, FiImage, FiStopCircle } from 'react-icons/fi';

let jsQRPromise;
const loadJsQR = () => {
  jsQRPromise ||= import('jsqr').then((m) => m.default);
  return jsQRPromise;
};

const MAX_DECODE_SIZE = 1024;

function cameraError(err) {
  if (!window.isSecureContext) return 'Camera access needs a secure (https) connection.';
  switch (err?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera permission was denied. Allow camera access in your browser settings, or upload a photo of the QR code.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device. Upload a photo of the QR code instead.';
    case 'NotReadableError':
      return 'The camera is in use by another application.';
    default:
      return err?.message || 'Could not start the camera.';
  }
}

/** Scans a QR code from the camera or an uploaded image and calls onResult(text). */
export default function QrScanner({ onResult }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const [state, setState] = useState('idle'); // idle | starting | scanning | decoding
  const [error, setError] = useState('');

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setState((s) => (s === 'scanning' || s === 'starting' ? 'idle' : s));
  }, []);

  useEffect(() => stop, [stop]);

  const decode = (jsQR, source, width, height) => {
    const scale = Math.min(1, MAX_DECODE_SIZE / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const canvas = canvasRef.current;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    return jsQR(data, w, h, { inversionAttempts: 'attemptBoth' });
  };

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot access the camera. Upload a photo of the QR code instead.');
      return;
    }
    setState('starting');
    try {
      const [jsQR, stream] = await Promise.all([
        loadJsQR(),
        navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }),
      ]);
      streamRef.current = stream;
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      setState('scanning');
      const tick = () => {
        if (!streamRef.current) return;
        if (video.readyState >= 2 && video.videoWidth) {
          const code = decode(jsQR, video, video.videoWidth, video.videoHeight);
          if (code?.data?.trim()) {
            stop();
            setState('idle');
            onResult(code.data.trim());
            return;
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (err) {
      stop();
      setState('idle');
      setError(cameraError(err));
    }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    stop();
    setState('decoding');
    try {
      const jsQR = await loadJsQR();
      const bitmap = await createImageBitmap(file);
      const code = decode(jsQR, bitmap, bitmap.width, bitmap.height);
      bitmap.close?.();
      if (code?.data?.trim()) onResult(code.data.trim());
      else setError('No QR code was found in that image. Try a sharper, well-lit photo.');
    } catch {
      setError('That file could not be read as an image.');
    } finally {
      setState('idle');
    }
  };

  const scanning = state === 'scanning' || state === 'starting';

  return (
    <VStack spacing={4} align="stretch">
      <Box
        position="relative"
        bg="black"
        borderRadius="md"
        overflow="hidden"
        minH="220px"
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <video
          ref={videoRef}
          muted
          playsInline
          style={{ width: '100%', maxHeight: 320, objectFit: 'cover', display: scanning ? 'block' : 'none' }}
        />
        {!scanning && (
          <VStack color="gray.300" spacing={2} p={6} textAlign="center">
            {state === 'decoding' ? <Spinner /> : <FiCamera size={36} />}
            <Text fontSize="sm">
              {state === 'decoding' ? 'Reading image…' : 'Point your camera at a product QR code or upload a photo.'}
            </Text>
          </VStack>
        )}
        {state === 'starting' && <Spinner position="absolute" color="white" />}
        <canvas ref={canvasRef} style={{ display: 'none' }} />
      </Box>

      {error && (
        <Alert status="warning" borderRadius="md">
          <AlertIcon />
          <AlertDescription fontSize="sm">{error}</AlertDescription>
        </Alert>
      )}

      <HStack spacing={3} flexWrap="wrap">
        {scanning ? (
          <Button leftIcon={<FiStopCircle />} onClick={stop} variant="outline">
            Stop camera
          </Button>
        ) : (
          <Button leftIcon={<FiCamera />} onClick={startCamera} isDisabled={state === 'decoding'}>
            Start camera
          </Button>
        )}
        <Button as="label" leftIcon={<FiImage />} variant="outline" cursor="pointer" isDisabled={state === 'decoding'}>
          Upload image
          <Input type="file" accept="image/*" onChange={onFile} display="none" data-testid="qr-file-input" />
        </Button>
      </HStack>
    </VStack>
  );
}
