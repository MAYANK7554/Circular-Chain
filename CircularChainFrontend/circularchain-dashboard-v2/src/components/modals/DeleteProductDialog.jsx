import { useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  Button,
} from '@chakra-ui/react';

export default function DeleteProductDialog({ isOpen, onClose, product, onConfirm }) {
  const cancelRef = useRef();
  const [deleting, setDeleting] = useState(false);

  const confirm = async () => {
    if (!product) return;
    setDeleting(true);
    const ok = await onConfirm(product);
    setDeleting(false);
    if (ok) onClose();
  };

  return (
    <AlertDialog isOpen={isOpen} leastDestructiveRef={cancelRef} onClose={onClose} isCentered>
      <AlertDialogOverlay>
        <AlertDialogContent mx={4}>
          <AlertDialogHeader fontSize="lg" fontWeight="bold">
            Delete Product
          </AlertDialogHeader>
          <AlertDialogBody>
            Are you sure you want to delete {product ? <b>{product.productID}</b> : 'this product'}? This action cannot
            be undone. Pending buying inquiries for it will be closed.
          </AlertDialogBody>
          <AlertDialogFooter>
            <Button ref={cancelRef} onClick={onClose} isDisabled={deleting}>
              Cancel
            </Button>
            <Button colorScheme="red" onClick={confirm} ml={3} isLoading={deleting} loadingText="Deleting...">
              Delete
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogOverlay>
    </AlertDialog>
  );
}
