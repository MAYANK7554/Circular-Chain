const csvCell = (value) => {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'string' ? value : String(value);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCSV(rows, columns) {
  const header = columns.map((c) => csvCell(c.label)).join(',');
  const lines = rows.map((row) => columns.map((c) => csvCell(c.value(row))).join(','));
  return [header, ...lines].join('\r\n');
}

export const PRODUCT_COLUMNS = [
  { label: 'Product ID', value: (p) => p.productID },
  { label: 'Name', value: (p) => p.name },
  { label: 'Status', value: (p) => p.currentStatus },
  { label: 'Owner', value: (p) => p.owner },
  { label: 'Registered', value: (p) => p.createdAt },
  { label: 'Last updated', value: (p) => p.updatedAt },
  { label: 'History entries', value: (p) => p.history?.length ?? 0 },
  { label: 'Blockchain', value: (p) => p.chain?.status || 'disabled' },
  { label: 'Token ID', value: (p) => p.chain?.tokenId },
  { label: 'Mint transaction', value: (p) => p.chain?.txHash },
];

export const INQUIRY_COLUMNS = [
  { label: 'Product ID', value: (i) => i.productDetails?.productID },
  { label: 'Direction', value: (i) => i.direction },
  { label: 'Status', value: (i) => i.status },
  { label: 'Buyer name', value: (i) => i.buyerName },
  { label: 'Buyer email', value: (i) => i.buyerEmail },
  { label: 'Owner', value: (i) => i.productOwner },
  { label: 'Offer price', value: (i) => i.offerPrice },
  { label: 'Urgency', value: (i) => i.urgency },
  { label: 'Message', value: (i) => i.message },
  { label: 'Response', value: (i) => i.response },
  { label: 'Created', value: (i) => i.createdAt },
  { label: 'Responded', value: (i) => i.respondedAt },
];

export function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const datedName = (base, ext, now = new Date()) => `${base}-${now.toISOString().slice(0, 10)}.${ext}`;
