'use strict';

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:"]{2,}$/;
// Printable characters only (no control characters / newlines) for identifiers.
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isEmail(value) {
  return typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value);
}

/**
 * Tiny declarative validator. Each rule: { type, required, min, max, enum, pattern, singleLine, default }.
 * Strings are trimmed (emails also lower-cased). Returns a clean object containing only
 * declared keys, or throws HttpError(400).
 */
function validate(body, schema) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }
  const errors = {};
  const out = {};
  for (const [key, rule] of Object.entries(schema)) {
    let value = body[key];
    const empty = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
    if (empty) {
      if (rule.required) errors[key] = `${rule.label || key} is required`;
      else out[key] = rule.default !== undefined ? rule.default : null;
      continue;
    }
    if (rule.type === 'string' || rule.type === 'email') {
      if (typeof value !== 'string') {
        errors[key] = `${rule.label || key} must be text`;
        continue;
      }
      value = value.trim();
      if (rule.type === 'email') {
        value = value.toLowerCase();
        if (!isEmail(value)) {
          errors[key] = `${rule.label || key} must be a valid email address`;
          continue;
        }
      }
      if (rule.singleLine && CONTROL_RE.test(value)) {
        errors[key] = `${rule.label || key} contains invalid characters`;
        continue;
      }
      if (rule.min && value.length < rule.min) {
        errors[key] = `${rule.label || key} must be at least ${rule.min} characters`;
        continue;
      }
      if (rule.max && value.length > rule.max) {
        errors[key] = `${rule.label || key} must be at most ${rule.max} characters`;
        continue;
      }
      if (rule.pattern && !rule.pattern.test(value)) {
        errors[key] = rule.patternMessage || `${rule.label || key} has an invalid format`;
        continue;
      }
    } else if (rule.type === 'number') {
      const n = typeof value === 'string' ? Number(value) : value;
      if (typeof n !== 'number' || !Number.isFinite(n)) {
        errors[key] = `${rule.label || key} must be a number`;
        continue;
      }
      if (rule.min !== undefined && n < rule.min) {
        errors[key] = `${rule.label || key} must be at least ${rule.min}`;
        continue;
      }
      if (rule.max !== undefined && n > rule.max) {
        errors[key] = `${rule.label || key} must be at most ${rule.max}`;
        continue;
      }
      value = Math.round(n * 100) / 100;
    }
    if (rule.enum && !rule.enum.includes(value)) {
      errors[key] = `${rule.label || key} must be one of: ${rule.enum.join(', ')}`;
      continue;
    }
    out[key] = value;
  }
  if (Object.keys(errors).length) {
    throw new HttpError(400, Object.values(errors)[0], errors);
  }
  return out;
}

module.exports = { HttpError, validate, normalizeEmail };
