import { Platform } from 'react-native';

/**
 * Forces HTTPS on web in production deployments while keeping localhost/LAN dev working.
 */
export function enforceHttpsOnWeb(): boolean {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.location) {
    return false;
  }
  const { protocol, hostname, href } = window.location;
  const isLocalHost =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('10.') ||
    hostname.endsWith('.local');

  if (protocol === 'http:' && !isLocalHost) {
    window.location.replace(href.replace(/^http:/i, 'https:'));
    return true;
  }
  return false;
}

/**
 * Strips HTML tags, control characters, and script URLs from user input.
 */
export function sanitizeText(raw: string, maxLength: number = 200): string {
  return raw
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/data:/gi, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export interface ProfileValidationResult {
  valid: boolean;
  name?: string;
  age?: number;
  errors: {
    name?: string;
    age?: string;
  };
}

export function validateChildProfile(
  rawName: string,
  rawAge: string
): ProfileValidationResult {
  const errors: { name?: string; age?: string } = {};
  const cleanName = sanitizeText(rawName, 30);

  if (!cleanName) {
    errors.name = 'Please enter a name (2–30 letters).';
  } else if (cleanName.length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  } else if (!/^[a-zA-Z0-9\s\-'.]+$/.test(cleanName)) {
    errors.name = 'Use letters, numbers, spaces, or hyphens only.';
  }

  const trimmedAge = rawAge.trim();
  const parsedAge = Number(trimmedAge);
  if (!trimmedAge || !Number.isInteger(parsedAge) || parsedAge < 3 || parsedAge > 12) {
    errors.age = 'Please enter a whole age between 3 and 12.';
  }

  if (errors.name || errors.age) {
    return { valid: false, errors };
  }
  return { valid: true, name: cleanName, age: parsedAge, errors: {} };
}

export function validateScreenTime(rawMinutes: string): {
  valid: boolean;
  minutes?: number;
  error?: string;
} {
  const trimmed = rawMinutes.trim();
  const parsed = Number(trimmed);
  if (!trimmed || !Number.isInteger(parsed) || parsed < 15 || parsed > 180) {
    return {
      valid: false,
      error: 'Enter a whole number between 15 and 180 minutes.',
    };
  }
  return { valid: true, minutes: parsed };
}

export interface FeedbackFormInput {
  name: string;
  email: string;
  message: string;
  honeypot: string;
  formLoadedAt: number;
  lastSubmittedAt: number | null;
}

export interface FeedbackValidationResult {
  valid: boolean;
  isSpam?: boolean;
  sanitized?: { name: string; email: string; message: string };
  errors: {
    name?: string;
    email?: string;
    message?: string;
    form?: string;
  };
}

const SPAM_RATE_LIMIT_MS = 30_000;
const MIN_HUMAN_FILL_MS = 2_000;

/**
 * Validates parent feedback form with multi-layer spam protection:
 * 1. Hidden honeypot field check
 * 2. Minimum human interaction time check
 * 3. Rate limiting cooldown between submissions
 * 4. Excessive links / repeated-character spam heuristics
 */
export function validateFeedbackForm(
  input: FeedbackFormInput
): FeedbackValidationResult {
  const errors: FeedbackValidationResult['errors'] = {};
  const now = Date.now();

  // 1. Honeypot check (bots fill hidden fields)
  if (input.honeypot && input.honeypot.trim().length > 0) {
    return {
      valid: false,
      isSpam: true,
      errors: { form: 'Submission blocked by spam protection.' },
    };
  }

  // 2. Too-fast submission check
  if (now - input.formLoadedAt < MIN_HUMAN_FILL_MS) {
    return {
      valid: false,
      isSpam: true,
      errors: { form: 'Please take a moment to review your message before submitting.' },
    };
  }

  // 3. Rate limit check
  if (input.lastSubmittedAt && now - input.lastSubmittedAt < SPAM_RATE_LIMIT_MS) {
    const waitSecs = Math.ceil((SPAM_RATE_LIMIT_MS - (now - input.lastSubmittedAt)) / 1000);
    return {
      valid: false,
      isSpam: true,
      errors: { form: `Please wait ${waitSecs}s before sending another note.` },
    };
  }

  const name = sanitizeText(input.name, 50);
  const email = sanitizeText(input.email, 100);
  const message = sanitizeText(input.message, 500);

  if (name.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }

  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Please enter a valid email address or leave it blank.';
  }

  if (message.length < 10) {
    errors.message = 'Please write at least 10 characters.';
  } else {
    // 4. URL / spam pattern check
    const urlMatches = message.match(/(https?:\/\/|www\.)/gi);
    if (urlMatches && urlMatches.length > 1) {
      errors.message = 'Please do not include multiple links in your message.';
    } else if (/(.)\1{7,}/.test(message)) {
      errors.message = 'Message looks like repeated characters. Please enter valid feedback.';
    }
  }

  if (errors.name || errors.email || errors.message || errors.form) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    sanitized: { name, email, message },
    errors: {},
  };
}

/**
 * Lightweight local deterministic hash for optional Parent PIN (non-plaintext storage).
 */
export function hashPin(pin: string): string {
  let h1 = 0xdeadbeef ^ pin.length;
  let h2 = 0x41c6ce57 ^ pin.length;
  const salted = `eduplay-pin-v1:${pin}`;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
