

// 7-character account codes: capital letters and digits, without look-alikes (0/O, 1/I/L).
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const USER_CODE_LENGTH = 7;

function secureRandomInt(max: number): number {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    // Rejection sampling keeps every character equally likely.
    const limit = Math.floor(0x100000000 / max) * max;
    const arr = new Uint32Array(1);
    do {
      window.crypto.getRandomValues(arr);
    } while (arr[0] >= limit);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/** Generates a random 7-character account code, mixing letters and digits. */
export function generateRandomUserCode(): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < USER_CODE_LENGTH; i++) {
      code += CODE_ALPHABET[secureRandomInt(CODE_ALPHABET.length)];
    }
    if (/[A-Z]/.test(code) && /[0-9]/.test(code)) return code;
  }
}

export function isValidUserCode(code: string): boolean {
  return new RegExp(`^[${CODE_ALPHABET}]{${USER_CODE_LENGTH}}$`).test((code || '').toUpperCase());
}
