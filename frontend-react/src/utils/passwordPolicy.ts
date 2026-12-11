export interface PasswordCheckResult {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  hasSymbol: boolean;
  score: number;
  isValid: boolean;
  label: "Débil" | "Media" | "Fuerte";
}

export function evaluatePasswordPolicy(password: string): PasswordCheckResult {
  const minLength = password.length >= 10;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  const score = [minLength, hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;
  const isValid = score === 5;
  const label: PasswordCheckResult["label"] =
    score <= 2 ? "Débil" : score <= 4 ? "Media" : "Fuerte";

  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    hasSymbol,
    score,
    isValid,
    label,
  };
}

/**
 * Generates a cryptographically strong temporary password using Web Crypto API.
 */
export function generateStrongPassword(length = 14): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*-_+=";
  const all = upper + lower + digits + symbols;

  const randomIndex = (max: number): number => {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] % max;
  };

  const chars = [
    upper[randomIndex(upper.length)],
    lower[randomIndex(lower.length)],
    digits[randomIndex(digits.length)],
    symbols[randomIndex(symbols.length)],
  ];

  while (chars.length < length) {
    chars.push(all[randomIndex(all.length)]);
  }

  // Fisher-Yates shuffle using crypto.getRandomValues
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}
