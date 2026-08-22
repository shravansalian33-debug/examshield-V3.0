import { apiRequest } from './client';

export const examsApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.append('status', params.status);
    if (params.mode) query.append('mode', params.mode);
    if (params.limit) query.append('limit', params.limit);
    if (params.offset) query.append('offset', params.offset);

    const queryString = query.toString();
    return apiRequest(`/exams${queryString ? `?${queryString}` : ''}`);
  },

  getById: async (id) => {
    return apiRequest(`/exams/${id}`);
  },

  create: async (examData) => {
    return apiRequest('/exams', {
      method: 'POST',
      body: examData
    });
  },

  publish: async (id) => {
    return apiRequest(`/exams/${id}/publish`, {
      method: 'POST'
    });
  },

  start: async (id) => {
    return apiRequest(`/exams/${id}/start`, {
      method: 'POST'
    });
  },

  complete: async (id) => {
    return apiRequest(`/exams/${id}/complete`, {
      method: 'POST'
    });
  },

  submit: async (id, submissionData) => {
    return apiRequest(`/exams/${id}/submit`, {
      method: 'POST',
      body: submissionData
    });
  },

  // Paper set generation (admin)
  generatePaperSets: async (id) => {
    return apiRequest(`/exams/${id}/generate-sets`, {
      method: 'POST'
    });
  },

  // Paper allocation to students (admin)
  allocatePapers: async (id) => {
    return apiRequest(`/exams/${id}/allocate`, {
      method: 'POST'
    });
  },

  // Get student's allocated paper
  getMyPaper: async (id) => {
    return apiRequest(`/exams/${id}/my-paper`);
  },

  // Get all allocations (admin)
  getAllocations: async (id) => {
    return apiRequest(`/exams/${id}/allocations`);
  },

  // OTP management
  generateOTP: async (id, invigilatorId) => {
    return apiRequest(`/exams/${id}/generate-otp`, {
      method: 'POST',
      body: { invigilator_id: invigilatorId }
    });
  },

  verifyOTP: async (id, otpCode) => {
    return apiRequest(`/exams/${id}/verify-otp`, {
      method: 'POST',
      body: { otp_code: otpCode }
    });
  },

  // Secure exam mode
  getCandidateAttempt: async (id) => {
    return apiRequest(`/exams/${id}/candidate`);
  },

  recordViolation: async (id, payload) => {
    return apiRequest(`/exams/${id}/violations`, {
      method: 'POST',
      body: payload
    });
  },

  getViolations: async (id, candidateId) => {
    return apiRequest(`/exams/${id}/violations?candidate_id=${candidateId}`);
  },

  getCandidates: async (id) => {
    return apiRequest(`/exams/${id}/candidates`);
  }
};
