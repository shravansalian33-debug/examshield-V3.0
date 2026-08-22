const crypto = require('crypto');

const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;

/**
 * Derive a 256-bit key from a password string using SHA-256.
 */
function deriveKey(password) {
  return crypto.createHash('sha256').update(password).digest();
}

/**
 * Encrypt question content using AES-256-CBC.
 * @param {string} content - Plaintext question content
 * @param {string} password - Central admin's encryption password
 * @returns {{ encrypted: string, keyHash: string }}
 */
function encryptQuestion(content, password) {
  const key = deriveKey(password);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(content, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const encryptedPayload = iv.toString('hex') + ':' + encrypted;
  const keyHash = crypto.createHash('sha256').update(key).digest('hex').substring(0, 16);

  return { encrypted: encryptedPayload, keyHash };
}

/**
 * Decrypt question content using AES-256-CBC.
 * @param {string} encryptedContent - IV:ciphertext hex string
 * @param {string} password - Password used to encrypt
 * @returns {string} Plaintext question content
 */
function decryptQuestion(encryptedContent, password) {
  if (!encryptedContent) return null;

  const key = deriveKey(password);
  const parts = encryptedContent.split(':');
  if (parts.length < 2) return null;

  const iv = Buffer.from(parts[0], 'hex');
  const encrypted = parts.slice(1).join(':');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Bulk decrypt questions for paper assembly.
 * Admin uses a master key that can decrypt all questions.
 * In this MVP, the master key is derived from the admin password.
 *
 * For the hackathon: each central admin encrypts with their own password,
 * but the system also stores the content in plaintext in the `content` column
 * for admin assembly. The `encrypted_content` column serves as an audit proof
 * that the central admin's original submission is tamper-evident.
 *
 * @param {Array} questions - Array of question objects with encrypted_content
 * @param {string} masterKey - Admin master password
 * @returns {Array} Questions with decrypted content
 */
function decryptQuestionsForPaper(questions, masterKey) {
  return questions.map(q => {
    if (q.encrypted_content) {
      try {
        const decrypted = decryptQuestion(q.encrypted_content, masterKey);
        return { ...q, content: decrypted || q.content };
      } catch (err) {
        // If decryption fails (different key), use stored plaintext content
        return q;
      }
    }
    return q;
  });
}

/**
 * Generate a hash of content for integrity verification.
 */
function hashContent(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

module.exports = {
  encryptQuestion,
  decryptQuestion,
  decryptQuestionsForPaper,
  hashContent,
  deriveKey
};
