-- ExamShield Database Schema
-- SQLite with WAL mode for performance

-- Users: admin, central_admins (subject-wise question uploaders), invigilators, candidates
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin', 'central_admin', 'invigilator', 'candidate')),
  full_name TEXT,
  subject TEXT, -- For central_admin: their assigned subject (e.g., 'Physics', 'Chemistry')
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Exams: core entity
CREATE TABLE IF NOT EXISTS exams (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  mode TEXT NOT NULL CHECK(mode IN ('ONLINE', 'OFFLINE')) DEFAULT 'ONLINE',
  status TEXT NOT NULL CHECK(status IN ('DRAFT', 'PUBLISHED', 'ACTIVE', 'COMPLETED', 'CANCELLED')) DEFAULT 'DRAFT',
  created_by TEXT NOT NULL,
  scheduled_at TEXT,
  duration_minutes INTEGER NOT NULL DEFAULT 180,
  total_marks INTEGER DEFAULT 0,
  passing_marks INTEGER DEFAULT 0,
  instructions TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (created_by) REFERENCES users(id)
);

-- Questions: belong to an exam, uploaded by a specific central_admin for a subject
CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('MCQ', 'DESCRIPTIVE', 'NUMERICAL', 'TRUE_FALSE')) DEFAULT 'MCQ',
  content TEXT NOT NULL,
  options TEXT, -- JSON array for MCQ
  correct_answer TEXT,
  marks INTEGER NOT NULL DEFAULT 1,
  negative_marks REAL DEFAULT 0,
  order_index INTEGER NOT NULL DEFAULT 0,
  subject TEXT, -- Subject tag (e.g., 'Physics', 'Chemistry')
  uploaded_by TEXT, -- Which central_admin uploaded this question
  encrypted_content TEXT, -- AES-256 encrypted question body (encrypted with uploader's key)
  encryption_key_hash TEXT, -- Hash of the encryption key used
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- Paper Instances: unique generated paper with fingerprint
-- Now supports SET-A, SET-B, SET-C, SET-D paper sets
CREATE TABLE IF NOT EXISTS paper_instances (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  fingerprint TEXT NOT NULL, -- SHA-256 hash of paper content
  question_order TEXT, -- JSON array of question IDs in order
  generated_by TEXT NOT NULL,
  generated_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL CHECK(status IN ('GENERATED', 'ISSUED', 'USED', 'VOIDED')) DEFAULT 'GENERATED',
  set_code TEXT, -- Paper set identifier: 'SET-A', 'SET-B', 'SET-C', 'SET-D'
  metadata TEXT, -- JSON: center_id, set_code, etc.
  FOREIGN KEY (exam_id) REFERENCES exams(id),
  FOREIGN KEY (generated_by) REFERENCES users(id)
);

-- Candidates: enrollment/mapping with paper set allocation
CREATE TABLE IF NOT EXISTS candidates (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  exam_id TEXT NOT NULL,
  center_id TEXT,
  paper_instance_id TEXT,
  roll_number TEXT,
  allocated_set TEXT, -- Which paper set: 'SET-A', 'SET-B', 'SET-C', 'SET-D'
  allocated_at TEXT, -- When paper was allocated
  registered_at TEXT NOT NULL DEFAULT (datetime('now')),
  status TEXT NOT NULL CHECK(status IN ('REGISTERED', 'PRESENT', 'ABSENT', 'EXPELLED')) DEFAULT 'REGISTERED',
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (exam_id) REFERENCES exams(id),
  FOREIGN KEY (paper_instance_id) REFERENCES paper_instances(id)
);

-- Answer Submissions: online/per-question submissions
CREATE TABLE IF NOT EXISTS answer_submissions (
  id TEXT PRIMARY KEY,
  candidate_id TEXT NOT NULL,
  exam_id TEXT NOT NULL,
  question_id TEXT NOT NULL,
  answer TEXT,
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
  time_taken_seconds INTEGER,
  is_marked_review INTEGER DEFAULT 0,
  FOREIGN KEY (candidate_id) REFERENCES candidates(id),
  FOREIGN KEY (exam_id) REFERENCES exams(id),
  FOREIGN KEY (question_id) REFERENCES questions(id)
);

-- Answer Sheets: offline physical sheets
CREATE TABLE IF NOT EXISTS answer_sheets (
  id TEXT PRIMARY KEY,
  candidate_id TEXT,
  exam_id TEXT NOT NULL,
  paper_instance_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('REGISTERED', 'ISSUED', 'SUBMITTED', 'SCANNED', 'VERIFIED')) DEFAULT 'REGISTERED',
  barcode TEXT UNIQUE,
  registered_at TEXT NOT NULL DEFAULT (datetime('now')),
  scanned_at TEXT,
  scan_url TEXT,
  verified_by TEXT,
  metadata TEXT, -- JSON
  FOREIGN KEY (candidate_id) REFERENCES candidates(id),
  FOREIGN KEY (exam_id) REFERENCES exams(id),
  FOREIGN KEY (paper_instance_id) REFERENCES paper_instances(id)
);

-- Audit Events: hash-chained immutable log
CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  exam_id TEXT,
  paper_id TEXT,
  actor_id TEXT,
  event_type TEXT NOT NULL,
  timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  metadata TEXT, -- JSON
  previous_event_hash TEXT,
  event_hash TEXT NOT NULL,
  FOREIGN KEY (exam_id) REFERENCES exams(id),
  FOREIGN KEY (actor_id) REFERENCES users(id)
);

-- Anomalies: detected suspicious patterns
CREATE TABLE IF NOT EXISTS anomalies (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK(severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  risk_score INTEGER NOT NULL CHECK(risk_score >= 0 AND risk_score <= 100),
  signals TEXT NOT NULL, -- JSON array
  explanation TEXT NOT NULL,
  affected_candidates TEXT, -- JSON array of candidate IDs
  detected_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_by TEXT,
  review_status TEXT CHECK(review_status IN ('PENDING', 'CONFIRMED', 'DISMISSED')) DEFAULT 'PENDING',
  FOREIGN KEY (exam_id) REFERENCES exams(id)
);

-- Exam Violations: secure exam mode infractions (1-strike termination)
CREATE TABLE IF NOT EXISTS exam_violations (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  candidate_id TEXT NOT NULL,
  violation_type TEXT NOT NULL CHECK(violation_type IN ('TAB_SWITCH', 'FULLSCREEN_EXIT', 'WINDOW_HIDDEN', 'FOCUS_LOST')),
  timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  question_id TEXT,
  violation_count INTEGER NOT NULL,
  metadata TEXT, -- JSON payload with browser state details
  FOREIGN KEY (exam_id) REFERENCES exams(id),
  FOREIGN KEY (candidate_id) REFERENCES candidates(id)
);

-- Exam OTPs: invigilator verification codes for exam launch
CREATE TABLE IF NOT EXISTS exam_otps (
  id TEXT PRIMARY KEY,
  exam_id TEXT NOT NULL,
  invigilator_id TEXT NOT NULL,
  otp_code TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  used_at TEXT,
  status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'USED', 'EXPIRED')) DEFAULT 'ACTIVE',
  FOREIGN KEY (exam_id) REFERENCES exams(id),
  FOREIGN KEY (invigilator_id) REFERENCES users(id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_questions_exam ON questions(exam_id);
CREATE INDEX IF NOT EXISTS idx_questions_subject ON questions(subject);
CREATE INDEX IF NOT EXISTS idx_questions_uploaded_by ON questions(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_paper_instances_exam ON paper_instances(exam_id);
CREATE INDEX IF NOT EXISTS idx_paper_instances_set ON paper_instances(set_code);
CREATE INDEX IF NOT EXISTS idx_candidates_exam ON candidates(exam_id);
CREATE INDEX IF NOT EXISTS idx_candidates_user ON candidates(user_id);
CREATE INDEX IF NOT EXISTS idx_candidates_set ON candidates(allocated_set);
CREATE INDEX IF NOT EXISTS idx_answer_submissions_candidate ON answer_submissions(candidate_id);
CREATE INDEX IF NOT EXISTS idx_answer_submissions_exam ON answer_submissions(exam_id);
CREATE INDEX IF NOT EXISTS idx_answer_sheets_exam ON answer_sheets(exam_id);
CREATE INDEX IF NOT EXISTS idx_audit_events_exam ON audit_events(exam_id);
CREATE INDEX IF NOT EXISTS idx_audit_events_paper ON audit_events(paper_id);
CREATE INDEX IF NOT EXISTS idx_anomalies_exam ON anomalies(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_violations_candidate ON exam_violations(candidate_id);
CREATE INDEX IF NOT EXISTS idx_exam_violations_exam ON exam_violations(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_otps_exam ON exam_otps(exam_id);
CREATE INDEX IF NOT EXISTS idx_exam_otps_invigilator ON exam_otps(invigilator_id);
