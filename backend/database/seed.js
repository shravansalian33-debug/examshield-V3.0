/**
 * ExamShield Demo Seed Data
 *
 * Creates a complete demo scenario:
 * - Admin, examiner, candidates, center admin users
 * - Sample exam with questions
 * - Generated papers with fingerprints
 * - Issued papers
 * - Candidate submissions (with planted anomalies for demo)
 * - Answer sheet registrations
 * - Full audit trail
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
const { recordAuditEvent } = require('../security/auditChain');

function seed() {
  console.log('\n🌱 Seeding ExamShield demo data...\n');

  // Initialize fresh schema
  initializeSchema();
  const db = getDb();

  // Clear existing data (for re-seeding)
  const tables = ['anomalies', 'audit_events', 'answer_sheets', 'answer_submissions', 'candidates', 'paper_instances', 'questions', 'exams', 'users'];
  for (const table of tables) {
    db.prepare(`DELETE FROM ${table}`).run();
  }
  console.log('  ✓ Cleared existing data');

  // === 1. CREATE USERS ===
  const admin = authService.createUser({
    username: 'admin',
    email: 'admin@examshield.com',
    password: 'admin123',
    role: 'admin',
    full_name: 'System Administrator'
  });
  console.log(`  ✓ Created admin: ${admin.username} (password: admin123)`);

  const examiner = authService.createUser({
    username: 'examiner1',
    email: 'examiner@examshield.com',
    password: 'examiner123',
    role: 'examiner',
    full_name: 'Dr. Priya Sharma'
  });
  console.log(`  ✓ Created examiner: ${examiner.username}`);

  const centerAdmin = authService.createUser({
    username: 'center_admin1',
    email: 'center@examshield.com',
    password: 'center123',
    role: 'center_admin',
    full_name: 'Rajesh Kumar'
  });
  console.log(`  ✓ Created center_admin: ${centerAdmin.username}`);

  // Create candidate users
  const candidateUsers = [];
  const candidateNames = [
    'Aarav Patel', 'Diya Singh', 'Vihaan Gupta', 'Ananya Reddy', 'Arjun Mehta',
    'Ishita Joshi', 'Reyansh Das', 'Saanvi Nair', 'Kabir Mishra', 'Myra Bhat',
    'Aditya Sharma', 'Priya Kumar', 'Rohan Verma', 'Sneha Iyer', 'Vivaan Malhotra'
  ];
  for (let i = 0; i < candidateNames.length; i++) {
    const user = authService.createUser({
      username: `candidate${i + 1}`,
      email: `candidate${i + 1}@example.com`,
      password: 'candidate123',
      role: 'candidate',
      full_name: candidateNames[i]
    });
    candidateUsers.push(user);
  }
  console.log(`  ✓ Created ${candidateUsers.length} candidates`);

  // === 2. CREATE EXAMS ===

  // Exam 1: Online MCQ exam (JEE-style)
  const exam1 = examService.createExam({
    title: 'National Engineering Entrance Exam 2026 — Set A',
    description: 'Computer-based MCQ examination covering Physics, Chemistry, and Mathematics',
    mode: 'ONLINE',
    duration_minutes: 180,
    scheduled_at: '2026-08-25T09:00:00Z',
    passing_marks: 40,
    instructions: 'Each question carries 4 marks. Negative marking of 1 mark for wrong answers.'
  }, admin.id);
  console.log(`  ✓ Created exam: ${exam1.title}`);

  // Exam 2: Offline descriptive (UPSC-style)
  const exam2 = examService.createExam({
    title: 'Civil Services Descriptive Paper — General Studies',
    description: 'Pen-and-paper descriptive examination',
    mode: 'OFFLINE',
    duration_minutes: 180,
    scheduled_at: '2026-08-26T10:00:00Z',
    passing_marks: 50,
    instructions: 'Answer any 5 out of 8 questions. Each carries 20 marks.'
  }, admin.id);
  console.log(`  ✓ Created exam: ${exam2.title}`);

  // Exam 3: Hybrid exam
  const exam3 = examService.createExam({
    title: 'Chartered Accountancy Final — Paper 1',
    description: 'Hybrid examination with MCQ and descriptive sections',
    mode: 'HYBRID',
    duration_minutes: 240,
    scheduled_at: '2026-08-27T09:00:00Z',
    passing_marks: 60,
    instructions: 'Section A: Online MCQ. Section B: Offline descriptive.'
  }, admin.id);
  console.log(`  ✓ Created exam: ${exam3.title}`);

  // === 3. ADD QUESTIONS (Exam 1 — Online) ===
  const physicsQuestions = [
    { type: 'MCQ', content: 'A body of mass 2 kg is thrown vertically upward with an initial velocity of 20 m/s. What is the maximum height reached? (g = 10 m/s²)', options: ['10 m', '20 m', '30 m', '40 m'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The dimensional formula of Planck\'s constant is:', options: ['[ML²T⁻¹]', '[ML²T⁻²]', '[MLT⁻¹]', '[ML²T⁻³]'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Two bodies of masses m₁ and m₂ are moving with velocities v₁ and v₂. The velocity of center of mass is:', options: ['(m₁v₁+m₂v₂)/(m₁+m₂)', '(m₁v₂+m₂v₁)/(m₁+m₂)', 'v₁+v₂', '(v₁+v₂)/2'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The resistance of a wire is R. If it is stretched to double its length, its new resistance will be:', options: ['R', '2R', '4R', 'R/2'], correct_answer: 'C', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The angle of minimum deviation for a prism of refractive index √2 is:', options: ['30°', '45°', '60°', '90°'], correct_answer: 'A', marks: 4, negative_marks: 1 },
  ];

  const chemistryQuestions = [
    { type: 'MCQ', content: 'The IUPAC name of CH₃CH=CHCH₃ is:', options: ['2-Butene', '1-Butene', '2-Butyne', 'Propene'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Which of the following has the highest lattice energy?', options: ['NaCl', 'MgO', 'CaO', 'KCl'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The hybridization of carbon in methanol is:', options: ['sp', 'sp²', 'sp³', 'sp³d'], correct_answer: 'C', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'Which quantum number determines the shape of an orbital?', options: ['n', 'l', 'ml', 'ms'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The pH of a 0.01 M HCl solution is:', options: ['1', '2', '3', '4'], correct_answer: 'B', marks: 4, negative_marks: 1 },
  ];

  const mathQuestions = [
    { type: 'MCQ', content: 'The value of ∫₀¹ x²dx is:', options: ['1/2', '1/3', '1/4', '1'], correct_answer: 'B', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'If f(x) = x³ - 3x + 2, then f\'(1) equals:', options: ['0', '1', '2', '3'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The rank of a 3×3 identity matrix is:', options: ['1', '2', '3', '0'], correct_answer: 'C', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The number of ways to arrange the letters of MISSISSIPPI is:', options: ['34650', '39600', '34800', '36000'], correct_answer: 'A', marks: 4, negative_marks: 1 },
    { type: 'MCQ', content: 'The eccentricity of the ellipse x²/25 + y²/16 = 1 is:', options: ['3/5', '4/5', '1/5', '2/5'], correct_answer: 'A', marks: 4, negative_marks: 1 },
  ];

  const allQuestions = [...physicsQuestions, ...chemistryQuestions, ...mathQuestions];
  questionService.addQuestions(exam1.id, allQuestions, examiner.id);
  console.log(`  ✓ Added ${allQuestions.length} questions to Exam 1`);

  // Add questions to Exam 2 (descriptive)
  const descriptiveQuestions = [
    { type: 'DESCRIPTIVE', content: 'Discuss the impact of digital technology on governance in India. (250 words)', marks: 20 },
    { type: 'DESCRIPTIVE', content: 'Examine the challenges of urbanization in developing countries. (250 words)', marks: 20 },
    { type: 'DESCRIPTIVE', content: 'Analyze the role of judiciary in protecting fundamental rights. (250 words)', marks: 20 },
    { type: 'DESCRIPTIVE', content: 'Evaluate India\'s foreign policy in the context of changing global order. (250 words)', marks: 20 },
    { type: 'DESCRIPTIVE', content: 'Discuss the importance of renewable energy for sustainable development. (250 words)', marks: 20 },
  ];
  questionService.addQuestions(exam2.id, descriptiveQuestions, examiner.id);
  console.log(`  ✓ Added ${descriptiveQuestions.length} descriptive questions to Exam 2`);

  // === 4. PUBLISH EXAMS AND GENERATE PAPERS ===
  examService.publishExam(exam1.id, admin.id);
  console.log('  ✓ Exam 1 published');

  examService.publishExam(exam2.id, admin.id);
  console.log('  ✓ Exam 2 published');

  // === 5. GENERATE SECURE PAPERS (before starting) ===
  const paper1 = paperService.generateSecurePaper(exam1.id, examiner.id, { set_code: 'A', center_id: 'CENTER-001' });
  const paper2 = paperService.generateSecurePaper(exam1.id, examiner.id, { set_code: 'B', center_id: 'CENTER-002', shuffle: true });
  console.log(`  ✓ Generated papers: ${paper1.id}, ${paper2.id}`);

  const paper3 = paperService.generateSecurePaper(exam2.id, examiner.id, { center_id: 'CENTER-001' });
  console.log(`  ✓ Generated paper for Exam 2: ${paper3.id}`);

  // Start Exam 1 (after papers generated)
  examService.startExam(exam1.id, admin.id);
  console.log('  ✓ Exam 1 started');

  // === 6. REGISTER CANDIDATES ===
  const candidates = [];
  for (let i = 0; i < candidateUsers.length; i++) {
    const centerId = i < 8 ? 'CENTER-001' : 'CENTER-002';
    const paperId = i < 8 ? paper1.id : paper2.id;
    const candidateId = uuidv4();

    db.prepare(`
      INSERT INTO candidates (id, user_id, exam_id, center_id, paper_instance_id, roll_number, status)
      VALUES (?, ?, ?, ?, ?, ?, 'PRESENT')
    `).run(candidateId, candidateUsers[i].id, exam1.id, centerId, paperId, `2026EE${String(i + 1).padStart(4, '0')}`);

    candidates.push({ id: candidateId, userId: candidateUsers[i].id, centerId });
  }
  console.log(`  ✓ Registered ${candidates.length} candidates`);

  // === 7. ISSUE PAPERS ===
  paperService.issuePaper(paper1.id, { center_id: 'CENTER-001', issued_to: 'Center Coordinator — Delhi' }, admin.id);
  paperService.issuePaper(paper2.id, { center_id: 'CENTER-002', issued_to: 'Center Coordinator — Mumbai' }, admin.id);
  console.log('  ✓ Papers issued to centers');

  // === 8. SIMULATE SUBMISSIONS WITH ANOMALIES ===

  // Get question IDs
  const questionRows = db.prepare('SELECT id, correct_answer FROM questions WHERE exam_id = ? ORDER BY order_index').all(exam1.id);

  // Normal candidates (varied answers)
  for (let i = 0; i < 10; i++) {
    const cand = candidates[i];
    const answers = questionRows.map((q, qIdx) => {
      const isCorrect = Math.random() < 0.5; // ~50% accuracy
      const answer = isCorrect ? q.correct_answer : ['A', 'B', 'C', 'D'][Math.floor(Math.random() * 4)];
      return {
        question_id: q.id,
        answer,
        time_taken_seconds: Math.floor(30 + Math.random() * 300) // 30-330 seconds per question
      };
    });
    submissionService.submitExam(cand.id, exam1.id, answers, cand.userId);
  }
  console.log('  ✓ Simulated normal submissions for 10 candidates');

  // ANOMALY 1: Candidates 11 and 12 — identical answer sequences (copying)
  const cheatingAnswers = questionRows.map(q => ({
    question_id: q.id,
    answer: q.correct_answer, // Both answer perfectly
    time_taken_seconds: Math.floor(20 + Math.random() * 60)
  }));
  submissionService.submitExam(candidates[10].id, exam1.id, cheatingAnswers, candidates[10].userId);
  submissionService.submitExam(candidates[11].id, exam1.id, cheatingAnswers, candidates[11].userId);
  console.log('  ✓ Planted ANOMALY: Candidates 11-12 have identical answers');

  // ANOMALY 2: Candidate 13 — impossibly fast timing
  const speedAnswers = questionRows.map(q => ({
    question_id: q.id,
    answer: ['A', 'B', 'C', 'D'][Math.floor(Math.random() * 4)],
    time_taken_seconds: Math.floor(1 + Math.random() * 3) // 1-3 seconds per question!
  }));
  submissionService.submitExam(candidates[12].id, exam1.id, speedAnswers, candidates[12].userId);
  console.log('  ✓ Planted ANOMALY: Candidate 13 has impossibly fast timing');

  // ANOMALY 3: Candidates 14-15 — high similarity (>90% same answers)
  const baseAnswers = questionRows.map(q => {
    return {
      question_id: q.id,
      answer: q.correct_answer,
      time_taken_seconds: Math.floor(60 + Math.random() * 180)
    };
  });
  submissionService.submitExam(candidates[13].id, exam1.id, baseAnswers, candidates[13].userId);
  // Candidate 15: 93% similar (change only 1 answer out of 15)
  const similarAnswers = baseAnswers.map((a, idx) => {
    if (idx === 2) return { ...a, answer: 'D' }; // Change just one
    return { ...a };
  });
  submissionService.submitExam(candidates[14].id, exam1.id, similarAnswers, candidates[14].userId);
  console.log('  ✓ Planted ANOMALY: Candidates 14-15 have >93% answer similarity');

  // === 9. ANSWER SHEET REGISTRATION (Exam 2 — Offline) ===
  const sheet1 = submissionService.registerAnswerSheet({
    exam_id: exam2.id,
    candidate_id: null, // Will be linked after scan
    paper_instance_id: paper3.id,
    metadata: { center: 'CENTER-001', seat_number: 'A-15' }
  }, centerAdmin.id);
  console.log(`  ✓ Registered answer sheet: ${sheet1.barcode}`);

  const sheet2 = submissionService.registerAnswerSheet({
    exam_id: exam2.id,
    metadata: { center: 'CENTER-001', seat_number: 'A-16' }
  }, centerAdmin.id);

  // Simulate scanning
  submissionService.scanAnswerSheet(sheet1.id, {
    scan_url: 'https://storage.examshield.com/scans/sheet1.pdf',
    verified_by: centerAdmin.id
  }, centerAdmin.id);
  console.log('  ✓ Scanned answer sheet 1');

  // === 10. COMPLETE EXAM 1 ===
  examService.completeExam(exam1.id, admin.id);
  console.log('  ✓ Exam 1 completed');

  // === SUMMARY ===
  console.log('\n  ═══════════════════════════════════════════');
  console.log('  🎯 SEED DATA SUMMARY');
  console.log('  ═══════════════════════════════════════════');
  console.log(`  Users:       ${1 + 1 + 1 + candidateUsers.length} (1 admin, 1 examiner, 1 center_admin, ${candidateUsers.length} candidates)`);
  console.log(`  Exams:       3 (ONLINE, OFFLINE, HYBRID)`);
  console.log(`  Questions:   ${allQuestions.length + descriptiveQuestions.length}`);
  console.log(`  Papers:      3 (with unique fingerprints)`);
  console.log(`  Candidates:  ${candidates.length}`);
  console.log(`  Submissions: ${candidates.length} × ${questionRows.length} = ${candidates.length * questionRows.length}`);
  console.log(`  Anomalies:   3 planted (identical answers, fast timing, high similarity)`);
  console.log('  ═══════════════════════════════════════════');
  console.log('\n  📋 LOGIN CREDENTIALS:');
  console.log('  ─────────────────────');
  console.log('  Admin:        admin / admin123');
  console.log('  Examiner:     examiner1 / examiner123');
  console.log('  Center Admin: center_admin1 / center123');
  console.log('  Candidates:   candidate1-15 / candidate123');
  console.log('\n  🔍 DEMO FLOW:');
  console.log('  1. Login as admin');
  console.log('  2. GET /api/dashboard/summary');
  console.log(`  3. GET /api/exams/${exam1.id}`);
  console.log(`  4. GET /api/exams/${exam1.id}/questions`);
  console.log(`  5. GET /api/papers/${paper1.id}/trace`);
  console.log(`  6. POST /api/exams/${exam1.id}/analyze`);
  console.log(`  7. GET /api/exams/${exam1.id}/anomalies`);
  console.log(`  8. GET /api/exams/${exam1.id}/audit-log`);
  console.log('\n  ✅ Seed complete!\n');

  closeDb();
}

seed();
