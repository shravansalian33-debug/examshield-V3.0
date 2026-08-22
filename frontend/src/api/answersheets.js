import { apiRequest } from './client';

export const answersheetsApi = {
  register: async (sheetData) => {
    return apiRequest('/answersheets/register', {
      method: 'POST',
      body: sheetData
    });
  },

  scan: async (sheetId, scanData) => {
    return apiRequest(`/answersheets/${sheetId}/scan`, {
      method: 'POST',
      body: scanData
    });
  }
};
