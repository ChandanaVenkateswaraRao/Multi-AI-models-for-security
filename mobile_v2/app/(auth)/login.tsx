import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';
import { C } from '../../constants/Colors';

export default function Login() {
  const [email, setEmail]     = useState('');
  const [pass,  setPass]      = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const submit = async () => {
    if (!email.trim() || !pass.trim()) { Alert.alert('Error', 'Fill in all fields'); return; }
    setLoading(true);
    try {
      const { data } = await client.post('/auth/login', { email: email.trim(), password: pass });
      await AsyncStorage.setItem('ts_token', data.token);
      await AsyncStorage.setItem('ts_user',  JSON.stringify(data.user));
      router.replace('/(tabs)');
    } catch (e: any) {
      Alert.alert('Login failed', e.response?.data?.message || 'Check credentials and server URL in Settings');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <View style={s.logo}>
          <View style={s.logoBox}><Text style={s.logoIcon}>◈</Text></View>
          <Text style={s.brand}>TruthShield AI</Text>
          <Text style={s.tag}>Verify. Protect. Trust.</Text>
        </View>

        <Text style={s.label}>Email</Text>
        <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={C.textMute} autoCapitalize="none" keyboardType="email-address" />

        <Text style={s.label}>Password</Text>
        <TextInput style={s.input} value={pass} onChangeText={setPass} placeholder="Password" placeholderTextColor={C.textMute} secureTextEntry />

        <TouchableOpacity style={[s.btn, loading && { opacity: 0.5 }]} onPress={submit} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Sign in →</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={s.link} onPress={() => router.push('/(auth)/register')}>
          <Text style={s.linkTxt}>No account? <Text style={{ color: C.purple }}>Register</Text></Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap:    { flexGrow: 1, justifyContent: 'center', padding: 28 },
  logo:    { alignItems: 'center', marginBottom: 40 },
  logoBox: { width: 68, height: 68, borderRadius: 20, backgroundColor: 'rgba(124,106,255,0.12)', borderWidth: 1, borderColor: 'rgba(124,106,255,0.3)', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  logoIcon:{ fontSize: 28, color: C.purple },
  brand:   { fontSize: 24, fontWeight: '700', color: C.white, marginBottom: 4 },
  tag:     { fontSize: 13, color: C.textMute },
  label:   { fontSize: 12, color: C.textMute, marginBottom: 4, marginTop: 14 },
  input:   { backgroundColor: C.bg3, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 14, fontSize: 15, color: C.white },
  btn:     { backgroundColor: C.purple, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 22 },
  btnTxt:  { color: '#fff', fontSize: 15, fontWeight: '700' },
  link:    { alignItems: 'center', marginTop: 18 },
  linkTxt: { fontSize: 13, color: C.textMute },
});
