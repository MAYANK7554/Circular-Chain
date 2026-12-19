/** Guess a product's kind from its name or product ID, for the icon only. */
export function productKind(product) {
  const s = `${product?.name || ''} ${product?.productID || ''}`.toLowerCase();
  if (/laptop|notebook|macbook|thinkpad|latitude|\blap\b|-lap-/.test(s)) return 'laptop';
  if (/phone|pixel|iphone|galaxy|\bphn\b|-phn-/.test(s)) return 'phone';
  if (/monitor|display|screen|ultrasharp|\bmon\b|-mon-/.test(s)) return 'monitor';
  if (/keyboard|\bkbd\b|-kbd-/.test(s)) return 'keyboard';
  return 'package';
}
