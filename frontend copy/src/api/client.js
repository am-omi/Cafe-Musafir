import axios from 'axios';
import { getToken } from '../utils/session';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api'
});

client.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const getData = (url, params) => client.get(url, { params }).then(({ data }) => data);

/** Reads the server's message from a failed request. */
export const getErrorMessage = (error, fallback) => error.response?.data?.error || fallback;

export default client;
