/**
 * Unified API Client for ExamShield
 * Configured via VITE_API_URL or defaults to /api
 */

const API_BASE = import.meta.env.VITE_API_URL || '/api';

/**
 * Custom API Error wrapping backend error responses
 */
export class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message || 'API request failed');
    this.status = status;
    this.code = code || 'UNKNOWN_ERROR';
    this.details = details;
  }
}

/**
 * Base fetch wrapper with JWT bearer token auto-injection
 */
export async function apiRequest(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  
  const token = localStorage.getItem('examshield_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers
  };

  const config = {
    method: options.method || 'GET',
    headers,
    ...options
  };

  if (options.body && typeof options.body === 'object') {
    config.body = JSON.stringify(options.body);
  }

  try {
    const res = await fetch(url, config);
    
    // Handle 204 No Content
    if (res.status === 204) {
      return null;
    }

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const errPayload = data.error || {};
      throw new ApiError(
        res.status,
        errPayload.code || `HTTP_${res.status}`,
        errPayload.message || res.statusText,
        errPayload.details || null
      );
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Network or parse error
    throw new ApiError(0, 'NETWORK_ERROR', error.message || 'Unable to connect to ExamShield API Server');
  }
}
