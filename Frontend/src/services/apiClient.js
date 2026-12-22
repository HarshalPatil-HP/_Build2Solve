import axios from 'axios';

const configured = import.meta.env.DEV ? import.meta.env.VITE_API_BASE_URL : undefined;
const local = !configured || /^http:\/\/(?:localhost|127\.0\.0\.1):5000\/api\/?$/.test(configured);
const API_BASE_URL = import.meta.env.PROD || local ? '/api' : configured;

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 180000, // 3 minutes timeout for OCR + Cloudinary multi-image scans
});

// Request interceptor to attach JWT token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle errors globally
apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      if (status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (window.location.pathname !== '/auth' && window.location.pathname !== '/') {
          window.location.href = '/auth';
        }
      }
      return Promise.reject(data || { message: error.message || 'An error occurred' });
    }
    return Promise.reject({ message: error.message || 'Network error, please check connection' });
  }
);

export default apiClient;
