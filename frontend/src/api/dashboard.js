import { apiRequest } from './client';

export const dashboardApi = {
  getSummary: async () => {
    return apiRequest('/dashboard/summary');
  }
};
