/**
 * ExamShield End-to-End API Flow Test
 *
 * Tests the complete demo flow using the seeded data:
 * Login → Dashboard → Exams → Questions → Paper trace → Analyze → Anomalies → Audit
 *
 * Run: npm run verify  (with server running)
 */

const BASE = process.env.API_URL || 'http://localhost:3000';

async function request(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${BASE}${path}`, opts);
  const data = await res.json();
  return { status: res.status, data };
}

function assert(condition, message) {
  if (!condition) {
    console.error(`  ✗ FAIL: ${message}`);
    process.exitCode = 1;
  } else {
    console.log(`  ✓ ${message}`);
  }
}

async function run() {
  console.log('\n══════════════════════════════════════════');
  console.log(' ExamShield E2E API Flow Test');
  console.log('══════════════════════════════════════════\n');

  let token, examId, paperId;

  // 1. Health check
  {
    const { status, data } = await request('GET', '/api/health');
    assert(status === 200, `Health check: ${data.status}`);
  }

  // 2. Login as admin
  {
    const { status, data } = await request('POST', '/api/auth/login', {
      username: 'admin',
      password: 'admin123'
    });
    assert(status === 200, `Admin login: ${data.user?.role}`);
    assert(data.token, 'JWT token received');
    token = data.token;
  }

  // 3. Get profile
  {
    const { status, data } = await request('GET', '/api/auth/me', null, token);
    assert(status === 200, `Profile: ${data.user?.username} (${data.user?.role})`);
  }

  // 4. Dashboard summary
  {
    const { status, data } = await request('GET', '/api/dashboard/summary', null, token);
    assert(status === 200, `Dashboard: ${data.exams?.total} exams, ${data.candidates?.total} candidates`);
    assert(data.papers?.total > 0, `Papers: ${data.papers?.total}`);
    assert(data.submissions?.total > 0, `Submissions: ${data.submissions?.total}`);
  }

  // 5. List exams
  {
    const { status, data } = await request('GET', '/api/exams', null, token);
    assert(status === 200, `Listed ${data.exams?.length} exams`);
    examId = data.exams?.[0]?.id; // Most recent exam (HYBRID/DRAFT likely, but let's find the COMPLETED one)

    // Find the completed online exam
    const completedExam = data.exams?.find(e => e.status === 'COMPLETED');
    if (completedExam) examId = completedExam.id;
    assert(examId, `Exam ID: ${examId?.substring(0, 8)}...`);
  }

  // 6. Get exam details
  {
    const { status, data } = await request('GET', `/api/exams/${examId}`, null, token);
    assert(status === 200, `Exam: ${data.title} (${data.mode}/${data.status})`);
  }

  // 7. Get questions
  {
    const { status, data } = await request('GET', `/api/exams/${examId}/questions`, null, token);
    assert(status === 200, `Questions: ${data.count} loaded`);
    assert(data.questions?.[0]?.correct_answer, 'Admin can see correct answers');
  }

  // 8. Get questions as candidate (should hide answers)
  {
    const candLogin = await request('POST', '/api/auth/login', {
      username: 'candidate1',
      password: 'candidate123'
    });
    const candToken = candLogin.data.token;
    const { data } = await request('GET', `/api/exams/${examId}/questions`, null, candToken);
    assert(!data.questions?.[0]?.correct_answer, 'Candidate CANNOT see correct answers');
  }

  // 9. Get paper trace
  {
    // Find a paper for this exam
    const { data: examData } = await request('GET', `/api/exams/${examId}`, null, token);
    // We need to query papers — let's check the audit log for PAPER_GENERATED events
    const { status, data } = await request('GET', `/api/exams/${examId}/audit-log`, null, token);
    const paperEvent = data.events?.find(e => e.event_type === 'PAPER_GENERATED');
    paperId = paperEvent?.paper_id;
    assert(paperId, `Paper ID from audit: ${paperId}`);

    if (paperId) {
      const trace = await request('GET', `/api/papers/${paperId}/trace`, null, token);
      assert(trace.status === 200, `Paper trace: ${trace.data.timeline?.length} events`);
      assert(trace.data.paper?.fingerprint, `Fingerprint: ${trace.data.paper?.fingerprint?.substring(0, 16)}...`);

      // Check paper details
      const paperDetail = await request('GET', `/api/papers/${paperId}`, null, token);
      assert(paperDetail.status === 200, `Paper status: ${paperDetail.data.status}`);
    }
  }

  // 10. Run anomaly analysis
  {
    const { status, data } = await request('POST', `/api/exams/${examId}/analyze`, null, token);
    assert(status === 200, `Anomaly analysis: ${data.total_anomalies} anomalies found`);
    assert(data.summary?.critical > 0 || data.summary?.high > 0, `High/Critical anomalies detected`);

    if (data.anomalies?.length > 0) {
      console.log('\n  Detected anomalies:');
      for (const a of data.anomalies.slice(0, 5)) {
        console.log(`    [${a.severity}] ${a.type}: ${a.explanation?.substring(0, 80)}...`);
      }
      console.log('');
    }
  }

  // 11. Get anomalies
  {
    const { status, data } = await request('GET', `/api/exams/${examId}/anomalies`, null, token);
    assert(status === 200, `Anomalies retrieved: ${data.total}`);
    assert(data.anomalies?.every(a => a.signals && a.explanation), 'All anomalies have signals + explanation');
  }

  // 12. Audit log with chain integrity
  {
    const { status, data } = await request('GET', `/api/exams/${examId}/audit-log`, null, token);
    assert(status === 200, `Audit log: ${data.count} events`);
    assert(data.chain_integrity?.valid === true, `Audit chain integrity: VALID (${data.chain_integrity?.totalEvents} events)`);

    // Show event types
    const types = [...new Set(data.events?.map(e => e.event_type))];
    console.log(`  Event types: ${types.join(', ')}`);
  }

  // 13. Test authorization — candidate shouldn't access audit log
  {
    const candLogin = await request('POST', '/api/auth/login', {
      username: 'candidate1',
      password: 'candidate123'
    });
    const { status } = await request('GET', `/api/exams/${examId}/audit-log`, null, candLogin.data.token);
    assert(status === 403, `Authorization: candidate blocked from audit log (${status})`);
  }

  // 14. Test creating a new exam flow
  {
    const { status, data } = await request('POST', '/api/exams', {
      title: 'E2E Test Exam',
      description: 'Created by end-to-end test',
      mode: 'ONLINE',
      duration_minutes: 60
    }, token);
    assert(status === 201, `Created new exam: ${data.id?.substring(0, 8)}...`);

    const newExamId = data.id;

    // Add questions
    const qRes = await request('POST', `/api/exams/${newExamId}/questions`, {
      questions: [
        { type: 'MCQ', content: 'Test Q1', options: ['A', 'B', 'C', 'D'], correct_answer: 'A', marks: 4 },
        { type: 'MCQ', content: 'Test Q2', options: ['A', 'B', 'C', 'D'], correct_answer: 'B', marks: 4 }
      ]
    }, token);
    assert(qRes.status === 201, `Added ${qRes.data.count} questions`);

    // Generate paper
    const paperRes = await request('POST', `/api/exams/${newExamId}/generate-secure-paper`, {
      set_code: 'X',
      center_id: 'CENTER-TEST'
    }, token);
    assert(paperRes.status === 201, `Paper generated: ${paperRes.data.id}`);
    assert(paperRes.data.fingerprint, `Fingerprint: ${paperRes.data.fingerprint?.substring(0, 16)}...`);

    // Publish
    const pubRes = await request('POST', `/api/exams/${newExamId}/publish`, null, token);
    assert(pubRes.status === 200, `Published: ${pubRes.data.status}`);

    // Start
    const startRes = await request('POST', `/api/exams/${newExamId}/start`, null, token);
    assert(startRes.status === 200, `Started: ${startRes.data.status}`);
  }

  // 15. Test answer sheet registration (offline flow)
  {
    // Find exam2 (OFFLINE)
    const { data: allExams } = await request('GET', '/api/exams?mode=OFFLINE', null, token);
    if (allExams.exams?.length > 0) {
      const offlineExamId = allExams.exams[0].id;
      const sheetRes = await request('POST', '/api/answersheets/register', {
        exam_id: offlineExamId,
        metadata: { center: 'E2E-CENTER', seat: 'Z-99' }
      }, token);
      assert(sheetRes.status === 201, `Answer sheet registered: ${sheetRes.data.barcode}`);

      // Scan
      const scanRes = await request('POST', `/api/answersheets/${sheetRes.data.id}/scan`, {
        scan_url: 'https://storage.test.com/scan.pdf'
      }, token);
      assert(scanRes.status === 200, `Answer sheet scanned: ${scanRes.data.status}`);
    }
  }

  // 16. Test validation
  {
    const { status } = await request('POST', '/api/exams', { title: 'ab' }, token); // title too short
    assert(status === 400, `Validation: short title rejected (${status})`);
  }

  // 17. Test unauthenticated access
  {
    const { status } = await request('GET', '/api/exams');
    assert(status === 401, `Unauthenticated access blocked (${status})`);
  }

  // 18. Test invalid credentials
  {
    const { status } = await request('POST', '/api/auth/login', { username: 'admin', password: 'wrong' });
    assert(status === 401, `Invalid password rejected (${status})`);
  }

  console.log('\n══════════════════════════════════════════');
  console.log(' E2E Test Complete');
  console.log('══════════════════════════════════════════\n');
}

run().catch(err => {
  console.error('E2E test failed:', err);
  process.exitCode = 1;
});
