import { apiRequest } from './client';

export const questionsApi = {
  addQuestions: async (examId, questions) => {
    return apiRequest(`/exams/${examId}/questions`, {
      method: 'POST',
      body: { questions }
    });
  },

  getQuestions: async (examId) => {
    return apiRequest(`/exams/${examId}/questions`);
  },

  generateSecurePaper: async (examId, options = {}) => {
    return apiRequest(`/exams/${examId}/generate-secure-paper`, {
      method: 'POST',
      body: options
    });
  }
};
