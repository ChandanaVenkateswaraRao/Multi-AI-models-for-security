import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Change this to your PC's LAN IP ─────────────────────────────────────────
// Run `ipconfig` in PowerShell → find IPv4 Address (e.g. 192.168.1.x)
// DO NOT use localhost — your phone can't reach your PC via localhost
export let API_BASE = 'http://10.10.49.76:5000/api';

export const setApiBase = (url: string) => { API_BASE = url; };

const client = axios.create({ baseURL: API_BASE, timeout: 120000 });

client.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('ts_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Always use latest base URL (user may have changed it in settings)
  const saved = await AsyncStorage.getItem('ts_api_url');
  if (saved) config.baseURL = saved;
  return config;
});

client.interceptors.response.use(
  res => res,
  async (err) => {
    if (err.response?.status === 401) {
      await AsyncStorage.multiRemove(['ts_token', 'ts_user']);
    }
    return Promise.reject(err);
  }
);

export default client;
