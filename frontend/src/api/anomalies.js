import { apiRequest } from './client';

export const anomaliesApi = {
  getAnomalies: async (examId) => {
    return apiRequest(`/exams/${examId}/anomalies`);
  },

  analyze: async (examId) => {
    return apiRequest(`/exams/${examId}/analyze`, {
      method: 'POST'
    });
  }
};
