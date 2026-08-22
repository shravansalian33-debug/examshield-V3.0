const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');

const OTP_EXPIRY_MINUTES = 5;

/**
 * Generate a 6-digit OTP for an invigilator to launch an exam.
 * Only admin can generate OTPs.
 */
function generateOTP(examId, invigilatorId) {
  const db = getDb();

  // Verify exam exists
  const exam = db.prepare('SELECT * FROM exams WHERE id = ?').get(examId);
  if (!exam) {
    throw Object.assign(new Error('Exam not found'), { statusCode: 404, code: 'NOT_FOUND' });
  }

  // Verify invigilator exists and has correct role
  const invigilator = db.prepare('SELECT * FROM users WHERE id = ? AND role = ?').get(invigilatorId, 'invigilator');
  if (!invigilator) {
    throw Object.assign(new Error('Invigilator not found'), { statusCode: 404, code: 'NOT_FOUND' });
  }

  // Expire any existing active OTPs for this exam+invigilator
  db.prepare(`
    UPDATE exam_otps SET status = 'EXPIRED'
    WHERE exam_id = ? AND invigilator_id = ? AND status = 'ACTIVE'
  `).run(examId, invigilatorId);

  // Generate 6-digit OTP
  const otpCode = String(Math.floor(100000 + Math.random() * 900000));
  const id = uuidv4();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO exam_otps (id, exam_id, invigilator_id, otp_code, expires_at, status)
    VALUES (?, ?, ?, ?, ?, 'ACTIVE')
  `).run(id, examId, invigilatorId, otpCode, expiresAt);

  return {
    id,
    otp_code: otpCode,
    expires_at: expiresAt,
    invigilator: invigilator.full_name || invigilator.username,
    exam_title: exam.title
  };
}

/**
 * Verify an OTP submitted by an invigilator.
 * Returns true if valid and marks it as used.
 */
function verifyOTP(examId, invigilatorId, otpCode) {
  const db = getDb();

  const otp = db.prepare(`
    SELECT * FROM exam_otps
    WHERE exam_id = ? AND invigilator_id = ? AND otp_code = ? AND status = 'ACTIVE'
    ORDER BY created_at DESC LIMIT 1
  `).get(examId, invigilatorId, otpCode);

  if (!otp) {
    return { valid: false, message: 'Invalid OTP code' };
  }

  // Check expiry
  if (new Date(otp.expires_at) < new Date()) {
    db.prepare("UPDATE exam_otps SET status = 'EXPIRED' WHERE id = ?").run(otp.id);
    return { valid: false, message: 'OTP has expired. Request a new one from admin.' };
  }

  // Mark as used
  db.prepare(`
    UPDATE exam_otps SET status = 'USED', used_at = datetime('now') WHERE id = ?
  `).run(otp.id);

  return {
    valid: true,
    message: 'OTP verified successfully. Exam launch authorized.',
    otp_id: otp.id
  };
}

/**
 * List all OTPs for an exam (admin view).
 */
function listOTPs(examId) {
  const db = getDb();
  const otps = db.prepare(`
    SELECT o.*, u.full_name as invigilator_name, u.username as invigilator_username
    FROM exam_otps o
    JOIN users u ON o.invigilator_id = u.id
    WHERE o.exam_id = ?
    ORDER BY o.created_at DESC
  `).all(examId);

  return otps;
}

module.exports = { generateOTP, verifyOTP, listOTPs };
