import { apiRequest } from './client';

export const papersApi = {
  getById: async (paperId) => {
    return apiRequest(`/papers/${paperId}`);
  },

  issue: async (paperId, issueData) => {
    return apiRequest(`/papers/${paperId}/issue`, {
      method: 'POST',
      body: issueData
    });
  },

  trace: async (paperId) => {
    return apiRequest(`/papers/${paperId}/trace`);
  }
};
