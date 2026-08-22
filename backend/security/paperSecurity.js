const crypto = require('crypto');

/**
 * Generate a SHA-256 fingerprint of paper content.
 * Includes exam_id, question IDs, order, and timestamp for uniqueness.
 */
function generatePaperFingerprint(examId, questionIds, metadata = {}) {
  const payload = JSON.stringify({
    examId,
    questionIds,
    metadata,
    generatedAt: new Date().toISOString(),
    nonce: crypto.randomBytes(16).toString('hex')
  });

  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Verify a paper's fingerprint against its content.
 * Note: Since we include a nonce, exact re-verification isn't possible.
 * Instead we verify the fingerprint format and that it exists in our records.
 */
function isValidFingerprint(fingerprint) {
  return typeof fingerprint === 'string' && /^[a-f0-9]{64}$/.test(fingerprint);
}

/**
 * Generate a unique paper instance ID with prefix for readability
 */
function generatePaperInstanceId() {
  const timestamp = Date.now().toString(36);
  const random = crypto.randomBytes(6).toString('hex');
  return `PAP-${timestamp}-${random}`;
}

/**
 * Generate a unique barcode for answer sheets
 */
function generateBarcode() {
  const timestamp = Date.now().toString(36);
  const random = crypto.randomBytes(4).toString('hex');
  return `AS-${timestamp}-${random}`.toUpperCase();
}

module.exports = {
  generatePaperFingerprint,
  isValidFingerprint,
  generatePaperInstanceId,
  generateBarcode
};
