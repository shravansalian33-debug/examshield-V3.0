import { apiRequest } from './client';

export const questionsApi = {
  addQuestions: async (examId, questions, encryptionPassword = null) => {
    return apiRequest(`/exams/${examId}/questions`, {
      method: 'POST',
      body: { questions, encryption_password: encryptionPassword }
    });
  },

  getQuestions: async (examId) => {
    return apiRequest(`/exams/${examId}/questions`);
  },

  getSubjects: async (examId) => {
    return apiRequest(`/exams/${examId}/subjects`);
  },

  generateSecurePaper: async (examId, options = {}) => {
    return apiRequest(`/exams/${examId}/generate-secure-paper`, {
      method: 'POST',
      body: options
    });
  }
};
