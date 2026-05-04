import axios from 'axios';

// Base URL from environment variable — never hardcode in source
const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000, // 10-second timeout — prevents hanging requests
  withCredentials: false,
});

// ── Request interceptor: attach JWT ─────────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('nexum_token');
    if (token) {
      // Basic sanity: only attach if it looks like a JWT (3 dot-separated parts)
      if (token.split('.').length === 3) {
        config.headers.Authorization = `Bearer ${token}`;
      } else {
        // Corrupted token — clear it
        localStorage.removeItem('nexum_token');
        localStorage.removeItem('nexum_user');
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor: generic error handling ─────────────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const status = error.response.status;

      // 401 — token expired or invalid → force logout
      if (status === 401) {
        const currentPath = window.location.pathname;
        // Only redirect if not already on auth/landing pages
        if (!['/auth', '/', '/rules'].includes(currentPath)) {
          localStorage.removeItem('nexum_token');
          localStorage.removeItem('nexum_user');
          window.location.href = '/auth';
        }
      }

      // 429 — rate limited
      if (status === 429) {
        error.isRateLimited = true;
      }

      // Do NOT expose raw server error body to console in production
      if (import.meta.env.PROD) {
        error.response.data = {
          error: error.response.data?.error || 'An error occurred',
          error_ar: error.response.data?.error_ar || 'حدث خطأ',
        };
      }
    }
    return Promise.reject(error);
  }
);

// ── Auth
export const authAPI = {
  register: (data) => api.post('/api/auth/register', data),
  login:    (data) => api.post('/api/auth/login', data),
};

// ── Users
export const usersAPI = {
  getMe:         ()     => api.get('/api/users/me'),
  updateMe:      (data) => api.put('/api/users/me', data),
  getUser:       (id)   => api.get(`/api/users/${encodeURIComponent(id)}`),
  getProfile:    (username) => api.get(`/api/users/profile/${encodeURIComponent(username)}`),
  getPublicUsers: ()    => api.get('/api/users/public'),
};

// ── Posts
export const postsAPI = {
  getAll: ()              => api.get('/api/posts'),
  getUserPosts: (username) => api.get(`/api/posts/user/${encodeURIComponent(username)}`),
  create: (data)          => api.post('/api/posts', data),
  react:  (postId, data)  => api.post(`/api/posts/${encodeURIComponent(postId)}/react`, data),
};

export const messagesAPI = {
  send:    (data)   => api.post('/api/messages', data),
  getRoom: (roomId) => api.get(`/api/messages/room/${encodeURIComponent(roomId)}`),
  getUser: (userId) => api.get(`/api/messages/user/${encodeURIComponent(userId)}`),
  getConversations: () => api.get('/api/messages/conversations'),
};

// ── Rooms
export const roomsAPI = {
  getAll: ()     => api.get('/api/rooms'),
  create: (data) => api.post('/api/rooms', data),
};

// ── Events
export const eventsAPI = {
  getAll: () => api.get('/api/events'),
};

// ── Connections
export const connectionsAPI = {
  follow: (data) => api.post('/api/connections/follow', data),
};

export default api;
