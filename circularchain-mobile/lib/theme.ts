// CircularChain design tokens, shared by every screen.
export const C = {
  navy: '#13213F',
  navy2: '#1B2D55',
  navy3: '#21397A',
  blue: '#2F6FED',
  blueDark: '#1F55C7',
  blue50: '#EAF1FF',
  green: '#3FA34D',
  greenDark: '#237A3B',
  green50: '#E8F6EA',
  amber: '#A66300',
  amber50: '#FFF3E2',
  red: '#C2412D',
  red50: '#FDECE8',
  violet: '#6D5BD0',
  violet50: '#EFEDFD',
  canvas: '#F4F6FA',
  card: '#FFFFFF',
  line: '#E3E8F0',
  line2: '#CDD5E1',
  text: '#13213F',
  text2: '#4A5875',
  text3: '#6B7A96',
  muted: '#B9C4DB',
};

export const STATUS = {
  PENDING: 'Returned - Pending Inspection',
  LIKE_NEW: 'Like New',
  REFURBISH: 'Needs Refurbishment',
  RECYCLE: 'Recycle',
};

type Tone = { bg: string; fg: string; dot: string };
const TONES: Record<string, Tone> = {
  green: { bg: C.green50, fg: C.greenDark, dot: C.green },
  amber: { bg: C.amber50, fg: C.amber, dot: '#E58A00' },
  red: { bg: C.red50, fg: C.red, dot: C.red },
  grey: { bg: '#EEF1F6', fg: C.text2, dot: '#8E9AB0' },
  blue: { bg: C.blue50, fg: C.blueDark, dot: C.blue },
};

export function statusTone(status?: string): Tone {
  switch (status) {
    case STATUS.LIKE_NEW:
      return TONES.green;
    case STATUS.REFURBISH:
      return TONES.amber;
    case STATUS.RECYCLE:
      return TONES.red;
    case 'Ownership transferred':
      return TONES.blue;
    default:
      return TONES.grey;
  }
}

/** Short label for the pill; the full status is shown on the product screen. */
export function shortStatus(status?: string) {
  if (status === STATUS.PENDING) return 'Pending';
  if (status === STATUS.REFURBISH) return 'Refurbish';
  return status || 'Unknown';
}

/** Ionicons name for a product, guessed from its name or ID (icon only). */
export function productIcon(p: { name?: string | null; productID?: string }) {
  const s = `${p.name || ''} ${p.productID || ''}`.toLowerCase();
  if (/laptop|notebook|macbook|thinkpad|latitude|\blap\b|-lap-/.test(s)) return 'laptop-outline';
  if (/phone|pixel|iphone|galaxy|\bphn\b|-phn-/.test(s)) return 'phone-portrait-outline';
  if (/monitor|display|screen|ultrasharp|\btv\b|-tv-|\bmon\b|-mon-/.test(s)) return 'desktop-outline';
  if (/keyboard|\bkbd\b|-kbd-/.test(s)) return 'keypad-outline';
  return 'cube-outline';
}

export const shadow = {
  shadowColor: C.navy,
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.06,
  shadowRadius: 12,
  elevation: 2,
};
