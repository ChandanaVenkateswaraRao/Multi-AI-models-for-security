import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';
import { C } from '../../constants/Colors';

export default function Register() {
  const [name,  setName]  = useState('');
  const [email, setEmail] = useState('');
  const [pass,  setPass]  = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const submit = async () => {
    if (!name.trim() || !email.trim() || !pass.trim()) { Alert.alert('Error', 'Fill in all fields'); return; }
    if (pass.length < 6) { Alert.alert('Error', 'Password must be at least 6 characters'); return; }
    setLoading(true);
    try {
      const { data } = await client.post('/auth/register', { name: name.trim(), email: email.trim(), password: pass });
      await AsyncStorage.setItem('ts_token', data.token);
      await AsyncStorage.setItem('ts_user',  JSON.stringify(data.user));
      router.replace('/(tabs)');
    } catch (e: any) {
      Alert.alert('Registration failed', e.response?.data?.message || 'Try again');
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Create account</Text>
        <Text style={s.sub}>Join TruthShield AI</Text>

        {[
          { l: 'Full name', v: name,  fn: setName,  ph: 'Your name',        kb: 'default'       as const, sec: false },
          { l: 'Email',     v: email, fn: setEmail, ph: 'you@example.com',  kb: 'email-address' as const, sec: false },
          { l: 'Password',  v: pass,  fn: setPass,  ph: 'Min 6 characters', kb: 'default'       as const, sec: true  },
        ].map(f => (
          <View key={f.l}>
            <Text style={s.label}>{f.l}</Text>
            <TextInput style={s.input} value={f.v} onChangeText={f.fn} placeholder={f.ph} placeholderTextColor={C.textMute} keyboardType={f.kb} secureTextEntry={f.sec} autoCapitalize={f.l === 'Full name' ? 'words' : 'none'} />
          </View>
        ))}

        <TouchableOpacity style={[s.btn, loading && { opacity: 0.5 }]} onPress={submit} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Create account →</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={s.link} onPress={() => router.back()}>
          <Text style={s.linkTxt}>Have an account? <Text style={{ color: C.purple }}>Sign in</Text></Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap:   { flexGrow: 1, justifyContent: 'center', padding: 28 },
  title:  { fontSize: 26, fontWeight: '700', color: C.white, marginBottom: 4 },
  sub:    { fontSize: 14, color: C.textMute, marginBottom: 20 },
  label:  { fontSize: 12, color: C.textMute, marginBottom: 4, marginTop: 12 },
  input:  { backgroundColor: C.bg3, borderWidth: 1, borderColor: C.border, borderRadius: 10, padding: 14, fontSize: 15, color: C.white },
  btn:    { backgroundColor: C.purple, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 22 },
  btnTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  link:   { alignItems: 'center', marginTop: 18 },
  linkTxt:{ fontSize: 13, color: C.textMute },
});
