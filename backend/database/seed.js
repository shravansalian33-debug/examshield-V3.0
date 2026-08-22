/**
 * ExamShield Demo Seed Data — Multi-Role System
 *
 * Creates:
 * - 1 Admin (main system administrator)
 * - 5 Central Admins (one per subject: Physics, Chemistry, Maths, English, Reasoning)
 * - 1 Invigilator
 * - 15 Students (candidates)
 * - 1 online exam with 25 questions (5 per subject from each central admin)
 * - 1 offline exam with 5 descriptive questions
 * - 4 paper sets (SET-A through SET-D) generated and allocated
 * - OTP generated for invigilator
 * - Candidate submissions with planted anomalies
 *
 * Run: npm run seed
 */

require('dotenv').config();
const { v4: uuidv4 } = require('uuid');
const { initializeSchema, getDb, closeDb } = require('./db');
const authService = require('../services/authService');
const examService = require('../services/examService');
const questionService = require('../services/questionService');
const paperService = require('../services/paperService');
const submissionService = require('../services/submissionService');
const allocationService = require('../services/allocationService');
const otpService = require('../services/otpService');
const { recordAuditEvent } = require('../security/auditChain');

function seed() {
  console.log('\n🌱 Seeding ExamShield demo data...\n');

  // Get DB connection first to drop tables
  const db = getDb();

  // Drop existing tables for fresh schema re-creation
  const tables = ['exam_otps', 'exam_violations', 'anomalies', 'audit_events', 'answer_sheets', 'answer_submissions', 'candidates', 'paper_instances', 'questions', 'exams', 'users'];
  for (const table of tables) {
    try { db.prepare(`DROP TABLE IF EXISTS ${table}`).run(); } catch (e) { /* ignore */ }
  }
  console.log('  ✓ Cleared existing data');

  // Initialize fresh schema after tables are dropped
  initializeSchema();

  // ═══════════════════════════════════════════
  // 1. CREATE USERS
  // ═══════════════════════════════════════════

  const admin = authService.createUser({
    username: 'admin',
    email: 'admin@examshield.com',
    password: 'admin123',
    role: 'admin',
    full_name: 'System Administrator'
  });
  console.log(`  ✓ Created admin: ${admin.username} (password: admin123)`);

  // 5 Central Admins — one per subject
  const subjects = ['Physics', 'Chemistry', 'Mathematics', 'English', 'Reasoning'];
  const centralAdmins = {};

  subjects.forEach((subject, idx) => {
    const shortName = subject.toLowerCase().substring(0, subject === 'Mathematics' ? 5 : subject.length).replace('mathematics', 'maths');
    const username = `ca_${subject === 'Mathematics' ? 'maths' : subject.toLowerCase()}`;
    const ca = authService.createUser({
      username,
      email: `${username}@examshield.com`,
      password: 'central123',
      role: 'central_admin',
      full_name: `Prof. ${['Kumar', 'Sharma', 'Gupta', 'Patel', 'Singh'][idx]} (${subject})`,
      subject
    });
    centralAdmins[subject] = ca;
    console.log(`  ✓ Created central_admin: ${ca.username} → ${subject}`);
  });

  // 1 Invigilator
  const invigilator = authService.createUser({
    username: 'invigilator1',
    email: 'invigilator@examshield.com',
    password: 'invig123',
    role: 'invigilator',
    full_name: 'Mr. Verma (Invigilator)'
  });
  console.log(`  ✓ Created invigilator: ${invigilator.username}`);

  // 15 Students
  const studentNames = [
    'Aarav Mehta', 'Priya Nair', 'Rohan Das', 'Sneha Iyer', 'Vikram Joshi',
    'Ananya Roy', 'Karan Kapoor', 'Divya Sinha', 'Arjun Reddy', 'Meera Bhat',
    'Sahil Khan', 'Tanvi Agarwal', 'Nikhil Rao', 'Riya Chopra', 'Aditya Verma'
  ];

  const students = [];
  studentNames.forEach((name, idx) => {
    const stu = authService.createUser({
      username: `student${idx + 1}`,
      email: `student${idx + 1}@examshield.com`,
      password: 'student123',
      role: 'candidate',
      full_name: name
    });
    students.push(stu);
  });
  console.log(`  ✓ Created ${students.length} students`);

  // ═══════════════════════════════════════════
  // 2. CREATE EXAMS
  // ═══════════════════════════════════════════

  const exam1 = examService.createExam({
    title: 'National Engineering Entrance Exam 2026 — Set A',
    description: 'Multi-subject online entrance exam with Physics, Chemistry, Maths, English, and Reasoning.',
    mode: 'ONLINE',
    duration_minutes: 180,
    total_marks: 100,
    passing_marks: 40,
    instructions: 'Answer all questions. Negative marking applies for incorrect MCQ answers.'
  }, admin.id);
  console.log(`  ✓ Created exam: ${exam1.title}`);

  const exam2 = examService.createExam({
    title: 'Civil Services Descriptive Paper — General Studies',
    description: 'Pen-and-paper style descriptive exam for UPSC preparation.',
    mode: 'OFFLINE',
    duration_minutes: 180,
    total_marks: 250,
    passing_marks: 100,
    instructions: 'Write detailed answers. Each question carries 50 marks.'
  }, admin.id);
  console.log(`  ✓ Created exam: ${exam2.title}`);

  // ═══════════════════════════════════════════
  // 3. CENTRAL ADMINS UPLOAD QUESTIONS (per subject)
  // ═══════════════════════════════════════════

  // Physics — 5 questions by ca_physics
  questionService.addQuestions(exam1.id, [
    { type: 'MCQ', content: 'A body of mass 10 kg is moving with a velocity of 5 m/s. Its kinetic energy is:', options: ['125 J', '250 J', '500 J', '50 J'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The SI unit of electric current is:', options: ['Volt', 'Ampere', 'Ohm', 'Watt'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Lens formula is given by:', options: ['1/v - 1/u = 1/f', '1/v + 1/u = 1/f', 'v + u = f', 'v - u = f'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Which law states that force is proportional to acceleration?', options: ['First Law', 'Second Law', 'Third Law', 'Zeroth Law'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The escape velocity from the surface of Earth is approximately:', options: ['7.9 km/s', '11.2 km/s', '15.4 km/s', '3.2 km/s'], correct_answer: 'B', marks: 4, negative_marks: 1 }
  ], centralAdmins['Physics'].id, { subject: 'Physics', encryptionPassword: 'central123' });
  console.log('  ✓ Physics: 5 questions uploaded by ca_physics');

  // Chemistry — 5 questions by ca_chemistry
  questionService.addQuestions(exam1.id, [
    { type: 'MCQ', content: 'What is the atomic number of Carbon?', options: ['4', '6', '8', '12'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'pH of a neutral solution at 25°C is:', options: ['0', '7', '14', '1'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Which gas is evolved when zinc reacts with dilute HCl?', options: ['O₂', 'H₂', 'Cl₂', 'N₂'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The hybridization of carbon in methanol is:', options: ['sp', 'sp²', 'sp³', 'sp³d'], correct_answer: 'C', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Avogadro\'s number is approximately:', options: ['6.022 × 10²³', '3.14 × 10²²', '1.6 × 10⁻¹⁹', '9.8 × 10⁰'], correct_answer: 'A', marks: 4, negative_marks: 1 }
  ], centralAdmins['Chemistry'].id, { subject: 'Chemistry', encryptionPassword: 'central123' });
  console.log('  ✓ Chemistry: 5 questions uploaded by ca_chemistry');

  // Mathematics — 5 questions by ca_maths
  questionService.addQuestions(exam1.id, [
    { type: 'MCQ', content: 'The derivative of sin(x) is:', options: ['cos(x)', '-cos(x)', 'sin(x)', '-sin(x)'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'If f(x) = x² + 3x + 2, then f(1) =', options: ['4', '6', '8', '2'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The value of ∫₀¹ x dx is:', options: ['0', '1', '0.5', '2'], correct_answer: 'C', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'log₂(8) equals:', options: ['2', '3', '4', '8'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The sum of interior angles of a triangle is:', options: ['90°', '180°', '270°', '360°'], correct_answer: 'B', marks: 4, negative_marks: 1 }
  ], centralAdmins['Mathematics'].id, { subject: 'Mathematics', encryptionPassword: 'central123' });
  console.log('  ✓ Mathematics: 5 questions uploaded by ca_maths');

  // English — 5 questions by ca_english
  questionService.addQuestions(exam1.id, [
    { type: 'MCQ', content: 'Which is the correct synonym for "Eloquent"?', options: ['Silent', 'Articulate', 'Confused', 'Angry'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Choose the correct sentence:', options: ['He go to school', 'He goes to school', 'He going to school', 'He gone school'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: '"To let the cat out of the bag" means:', options: ['Release a cat', 'Reveal a secret', 'Start a fight', 'Go shopping'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The antonym of "Benevolent" is:', options: ['Kind', 'Generous', 'Malevolent', 'Helpful'], correct_answer: 'C', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'A person who writes poems is called a:', options: ['Novelist', 'Poet', 'Dramatist', 'Essayist'], correct_answer: 'B', marks: 4, negative_marks: 1 }
  ], centralAdmins['English'].id, { subject: 'English', encryptionPassword: 'central123' });
  console.log('  ✓ English: 5 questions uploaded by ca_english');

  // Reasoning — 5 questions by ca_reasoning
  questionService.addQuestions(exam1.id, [
    { type: 'MCQ', content: 'If A = 1, B = 2, C = 3, then CAB = ?', options: ['312', '321', '213', '123'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Complete the series: 2, 6, 12, 20, ?', options: ['30', '28', '32', '25'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'If ROSE is coded as 6821, how is NOSE coded?', options: ['2821', '6821', '8821', '3821'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Which number is the odd one out: 3, 5, 7, 11, 12, 13?', options: ['3', '5', '12', '13'], correct_answer: 'C', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'If Monday = 1, then Saturday = ?', options: ['5', '6', '7', '4'], correct_answer: 'B', marks: 4, negative_marks: 1 }
  ], centralAdmins['Reasoning'].id, { subject: 'Reasoning', encryptionPassword: 'central123' });
  console.log('  ✓ Reasoning: 5 questions uploaded by ca_reasoning');

  // Offline exam questions (added by admin)
  questionService.addQuestions(exam2.id, [
    { type: 'DESCRIPTIVE', content: 'Discuss the role of the judiciary in protecting fundamental rights in India.', marks: 50, negative_marks: 0 },
    { type: 'DESCRIPTIVE', content: 'Analyze the impact of digital economy on India\'s GDP growth.', marks: 50, negative_marks: 0 },
    { type: 'DESCRIPTIVE', content: 'Examine the significance of the Paris Climate Agreement for developing nations.', marks: 50, negative_marks: 0 },
    { type: 'DESCRIPTIVE', content: 'Discuss the challenges of urbanization in India with examples.', marks: 50, negative_marks: 0 },
    { type: 'DESCRIPTIVE', content: 'Evaluate the role of technology in modernizing Indian agriculture.', marks: 50, negative_marks: 0 }
  ], admin.id, { subject: 'General Studies' });
  console.log('  ✓ Added 5 descriptive questions to Exam 2');

  // ═══════════════════════════════════════════
  // 4. PUBLISH, GENERATE PAPER SETS, REGISTER CANDIDATES
  // ═══════════════════════════════════════════

  // Publish both exams
  examService.publishExam(exam1.id, admin.id);
  examService.publishExam(exam2.id, admin.id);
  console.log('  ✓ Both exams published');

  // Generate 4 paper sets for online exam
  const paperSets = paperService.generatePaperSets(exam1.id, admin.id, 4);
  console.log(`  ✓ Generated ${paperSets.length} paper sets: ${paperSets.map(s => s.set_code).join(', ')}`);

  // Generate a paper for offline exam
  const offlinePaper = paperService.generateSecurePaper(exam2.id, admin.id, { set_code: 'SET-A' });
  console.log(`  ✓ Generated paper for Exam 2: ${offlinePaper.id}`);

  // Register all 15 students as candidates for exam 1
  const candidateInsert = db.prepare(`
    INSERT INTO candidates (id, user_id, exam_id, center_id, roll_number, status)
    VALUES (?, ?, ?, ?, ?, 'REGISTERED')
  `);

  const candidateIds = [];
  students.forEach((stu, idx) => {
    const candId = uuidv4();
    const rollNumber = `ROLL-2026-${String(idx + 1).padStart(3, '0')}`;
    candidateInsert.run(candId, stu.id, exam1.id, 'CENTER-DELHI-001', rollNumber);
    candidateIds.push(candId);
  });
  console.log(`  ✓ Registered ${students.length} candidates for Exam 1`);

  // Allocate papers to students (round-robin SET-A/B/C/D)
  const allocation = allocationService.allocatePapersToStudents(exam1.id, admin.id);
  console.log(`  ✓ Allocated papers: ${allocation.allocated} candidates across 4 sets`);

  // Start exam 1
  examService.startExam(exam1.id, admin.id);
  console.log('  ✓ Exam 1 started (ACTIVE)');

  // Generate OTP for invigilator
  const otp = otpService.generateOTP(exam1.id, invigilator.id);
  console.log(`  ✓ OTP generated for invigilator: ${otp.otp_code} (expires: ${otp.expires_at})`);

  // ═══════════════════════════════════════════
  // 5. SIMULATE SUBMISSIONS + ANOMALIES
  // ═══════════════════════════════════════════

  const questions = db.prepare('SELECT id FROM questions WHERE exam_id = ? ORDER BY order_index ASC').all(exam1.id);

  // Normal submissions for first 10 candidates
  for (let i = 0; i < 10; i++) {
    const answers = questions.map(q => ({
      question_id: q.id,
      answer: ['A', 'B', 'C', 'D'][Math.floor(Math.random() * 4)],
      time_taken_seconds: 30 + Math.floor(Math.random() * 120)
    }));

    submissionService.submitExam(candidateIds[i], exam1.id, answers, students[i].id);
  }
  console.log('  ✓ Simulated normal submissions for 10 candidates');

  // Anomaly: Candidates 11-12 have identical answers (collusion)
  const identicalAnswers = questions.map(q => ({
    question_id: q.id,
    answer: 'B',
    time_taken_seconds: 45
  }));
  submissionService.submitExam(candidateIds[10], exam1.id, identicalAnswers, students[10].id);
  submissionService.submitExam(candidateIds[11], exam1.id, identicalAnswers, students[11].id);
  console.log('  ✓ Planted ANOMALY: Candidates 11-12 have identical answers');

  // Anomaly: Candidate 13 has impossibly fast timing
  const fastAnswers = questions.map(q => ({
    question_id: q.id,
    answer: ['A', 'C'][Math.floor(Math.random() * 2)],
    time_taken_seconds: 2 + Math.floor(Math.random() * 3) // 2-5 seconds per question
  }));
  submissionService.submitExam(candidateIds[12], exam1.id, fastAnswers, students[12].id);
  console.log('  ✓ Planted ANOMALY: Candidate 13 has impossibly fast timing');

  // Anomaly: Candidates 14-15 have >93% answer similarity
  const similarBase = questions.map(q => ({
    question_id: q.id,
    answer: 'A',
    time_taken_seconds: 60
  }));
  submissionService.submitExam(candidateIds[13], exam1.id, similarBase, students[13].id);

  const similar2 = similarBase.map((a, i) => ({
    ...a,
    answer: i === 0 ? 'C' : 'A' // Only 1 answer different
  }));
  submissionService.submitExam(candidateIds[14], exam1.id, similar2, students[14].id);
  console.log('  ✓ Planted ANOMALY: Candidates 14-15 have >93% answer similarity');

  // Register an answer sheet for offline exam
  const sheetId = `AS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(16).substring(2, 10).toUpperCase()}`;
  db.prepare(`
    INSERT INTO answer_sheets (id, candidate_id, exam_id, paper_instance_id, status, barcode, metadata)
    VALUES (?, ?, ?, ?, 'REGISTERED', ?, ?)
  `).run(sheetId, null, exam2.id, offlinePaper.id, sheetId, JSON.stringify({ seat_number: 'DESK-A01' }));
  console.log(`  ✓ Registered answer sheet: ${sheetId}`);

  // Scan the answer sheet
  db.prepare(`
    UPDATE answer_sheets SET status = 'SCANNED', scanned_at = datetime('now'), scan_url = ? WHERE id = ?
  `).run('https://vault.examshield.gov/scans/' + sheetId + '.pdf', sheetId);
  console.log('  ✓ Scanned answer sheet 1');

  // Complete exam 1
  examService.completeExam(exam1.id, admin.id);
  console.log('  ✓ Exam 1 completed');

  // ═══════════════════════════════════════════
  // SUMMARY
  // ═══════════════════════════════════════════

  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const examCount = db.prepare('SELECT COUNT(*) as c FROM exams').get().c;
  const qCount = db.prepare('SELECT COUNT(*) as c FROM questions').get().c;
  const paperCount = db.prepare('SELECT COUNT(*) as c FROM paper_instances').get().c;
  const candCount = db.prepare('SELECT COUNT(*) as c FROM candidates').get().c;
  const subCount = db.prepare('SELECT COUNT(*) as c FROM answer_submissions').get().c;

  console.log(`
  ═══════════════════════════════════════════
  🎯 SEED DATA SUMMARY
  ═══════════════════════════════════════════
  Users:          ${userCount} (1 admin, 5 central admins, 1 invigilator, 15 students)
  Exams:          ${examCount} (ONLINE, OFFLINE)
  Questions:      ${qCount} (25 MCQ + 5 descriptive)
  Paper Sets:     ${paperCount} (4 sets for online exam + 1 offline)
  Candidates:     ${candCount}
  Submissions:    ${subCount}
  Anomalies:      3 planted (identical answers, fast timing, high similarity)
  ═══════════════════════════════════════════

  📋 LOGIN CREDENTIALS:
  ─────────────────────
  Admin:              admin / admin123
  Central Admin (Phy): ca_physics / central123
  Central Admin (Che): ca_chemistry / central123
  Central Admin (Mat): ca_maths / central123
  Central Admin (Eng): ca_english / central123
  Central Admin (Rea): ca_reasoning / central123
  Invigilator:        invigilator1 / invig123
  Students:           student1-15 / student123

  🔑 INVIGILATOR OTP: ${otp.otp_code} (valid for 5 minutes)

  ✅ Seed complete!
`);

  closeDb();
}

seed();
