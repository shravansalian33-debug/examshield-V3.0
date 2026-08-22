import { apiRequest } from './client';

export const auditApi = {
  getAuditLog: async (examId, params = {}) => {
    const query = new URLSearchParams();
    if (params.limit) query.append('limit', params.limit);
    if (params.offset) query.append('offset', params.offset);

    const queryString = query.toString();
    return apiRequest(`/exams/${examId}/audit-log${queryString ? `?${queryString}` : ''}`);
  }
};
