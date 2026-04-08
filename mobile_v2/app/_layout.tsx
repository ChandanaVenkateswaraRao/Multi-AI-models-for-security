import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C } from '../constants/Colors';

export default function RootLayout() {
  const [ready,  setReady]  = useState(false);
  const [authed, setAuthed] = useState(false);
  const router   = useRouter();
  const segments = useSegments();

  useEffect(() => {
    AsyncStorage.getItem('ts_token').then(t => {
      setAuthed(!!t);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    const inAuth = segments[0] === '(auth)';
    if (!authed && !inAuth) router.replace('/(auth)/login');
    if ( authed &&  inAuth) router.replace('/(tabs)');
  }, [ready, authed]);

  if (!ready) return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator color={C.purple} />
    </View>
  );

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  );
}
