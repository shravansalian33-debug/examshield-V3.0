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
