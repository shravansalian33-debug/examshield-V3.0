import { apiRequest } from './client';

export const authApi = {
  login: async (username, password) => {
    return apiRequest('/auth/login', {
      method: 'POST',
      body: { username, password }
    });
  },

  logout: async () => {
    return apiRequest('/auth/logout', {
      method: 'POST'
    });
  },

  getMe: async () => {
    return apiRequest('/auth/me');
  }
};
