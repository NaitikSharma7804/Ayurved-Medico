import { PamchApiClient } from '@pamch/api-client';
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'pamch_access_token';
const REFRESH_KEY = 'pamch_refresh_token';

export async function saveTokens(accessToken: string, refreshToken: string) {
  await SecureStore.setItemAsync(ACCESS_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_KEY, refreshToken);
}

export async function clearTokens() {
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}

export const mobileApi = new PamchApiClient({
  baseUrl: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api/v1',
  mode: 'bearer',
  getAccessToken: () => SecureStore.getItemAsync(ACCESS_KEY),
});
