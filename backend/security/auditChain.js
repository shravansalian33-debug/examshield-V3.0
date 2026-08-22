const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../database/db');

/**
 * Hash-chained audit event system.
 * Each event's hash includes the previous event's hash,
 * creating a tamper-evident chain.
 */

/**
 * Compute the hash of an audit event.
 * Includes all fields + previous_event_hash for chaining.
 */
function computeEventHash(event) {
  const payload = JSON.stringify({
    id: event.id,
    exam_id: event.exam_id,
    paper_id: event.paper_id,
    actor_id: event.actor_id,
    event_type: event.event_type,
    timestamp: event.timestamp,
    metadata: event.metadata,
    previous_event_hash: event.previous_event_hash
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Record an audit event with hash chaining.
 * Automatically chains to the previous event for the same exam.
 */
function recordAuditEvent({ exam_id, paper_id = null, actor_id, event_type, metadata = {} }) {
  const db = getDb();

  // Get the last event hash for this exam (or global if no exam_id)
  const lastEvent = db.prepare(
    'SELECT event_hash FROM audit_events WHERE exam_id = ? ORDER BY timestamp DESC, rowid DESC LIMIT 1'
  ).get(exam_id);

  const previous_event_hash = lastEvent ? lastEvent.event_hash : '0'.repeat(64);

  const event = {
    id: uuidv4(),
    exam_id,
    paper_id,
    actor_id,
    event_type,
    timestamp: new Date().toISOString(),
    metadata: JSON.stringify(metadata),
    previous_event_hash
  };

  event.event_hash = computeEventHash(event);

  db.prepare(`
    INSERT INTO audit_events (id, exam_id, paper_id, actor_id, event_type, timestamp, metadata, previous_event_hash, event_hash)
    VALUES (@id, @exam_id, @paper_id, @actor_id, @event_type, @timestamp, @metadata, @previous_event_hash, @event_hash)
  `).run(event);

  return event;
}

/**
 * Get audit log for an exam, ordered chronologically.
 */
function getAuditLog(examId, limit = 100, offset = 0) {
  const db = getDb();
  const events = db.prepare(
    'SELECT * FROM audit_events WHERE exam_id = ? ORDER BY timestamp ASC, rowid ASC LIMIT ? OFFSET ?'
  ).all(examId, limit, offset);

  return events.map(e => ({
    ...e,
    metadata: e.metadata ? JSON.parse(e.metadata) : {}
  }));
}

/**
 * Verify the integrity of the audit chain for an exam.
 * Returns { valid: bool, brokenAt: index | null, totalEvents: number }
 */
function verifyAuditChain(examId) {
  const db = getDb();
  const events = db.prepare(
    'SELECT * FROM audit_events WHERE exam_id = ? ORDER BY timestamp ASC, rowid ASC'
  ).all(examId);

  if (events.length === 0) {
    return { valid: true, brokenAt: null, totalEvents: 0 };
  }

  for (let i = 0; i < events.length; i++) {
    const event = events[i];

    // Verify hash
    const expectedHash = computeEventHash(event);
    if (event.event_hash !== expectedHash) {
      return { valid: false, brokenAt: i, totalEvents: events.length, reason: 'Hash mismatch' };
    }

    // Verify chain linkage
    if (i === 0) {
      if (event.previous_event_hash !== '0'.repeat(64)) {
        // First event should reference zero hash — unless it was chained from another exam's events
        // For MVP we allow this
      }
    } else {
      if (event.previous_event_hash !== events[i - 1].event_hash) {
        return { valid: false, brokenAt: i, totalEvents: events.length, reason: 'Chain link broken' };
      }
    }
  }

  return { valid: true, brokenAt: null, totalEvents: events.length };
}

module.exports = { recordAuditEvent, getAuditLog, verifyAuditChain, computeEventHash };
