import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { C } from '../../constants/Colors';

export default function Settings() {
  const [apiUrl, setApiUrl] = useState('');
  const [user,   setUser]   = useState<any>(null);
  const [saved,  setSaved]  = useState(false);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const u   = await AsyncStorage.getItem('ts_user');
      const url = await AsyncStorage.getItem('ts_api_url');
      if (u)   setUser(JSON.parse(u));
      setApiUrl(url || 'http://192.168.1.100:5000/api');
    })();
  }, []);

  const save = async () => {
    await AsyncStorage.setItem('ts_api_url', apiUrl.trim());
    setSaved(true); setTimeout(() => setSaved(false), 2000);
  };

  const logout = () => {
    Alert.alert('Logout', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: async () => {
        await AsyncStorage.multiRemove(['ts_token', 'ts_user']);
        router.replace('/(auth)/login');
      }}
    ]);
  };

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      <Text style={s.title}>Settings</Text>

      {user && (
        <View>
          <Text style={s.sec}>Account</Text>
          <View style={s.card}>
            <View style={s.avatar}><Text style={s.avatarTxt}>{user.name?.[0]?.toUpperCase()}</Text></View>
            <View>
              <Text style={s.uname}>{user.name}</Text>
              <Text style={s.uemail}>{user.email}</Text>
            </View>
          </View>
        </View>
      )}

      <Text style={s.sec}>Server</Text>
      <View style={s.inputCard}>
        <Text style={s.label}>Backend URL</Text>
        <TextInput style={s.input} value={apiUrl} onChangeText={setApiUrl}
          placeholder="http://192.168.x.x:5000/api" placeholderTextColor={C.textMute}
          autoCapitalize="none" autoCorrect={false} />
        <Text style={s.hint}>Use your PC's LAN IP — not localhost. Run{' '}
          <Text style={{ color: C.purple }}>ipconfig</Text> in PowerShell to find it.</Text>
      </View>
      <TouchableOpacity style={s.saveBtn} onPress={save} activeOpacity={0.85}>
        <Text style={s.saveTxt}>{saved ? '✓ Saved!' : 'Save settings'}</Text>
      </TouchableOpacity>

      <Text style={s.sec}>About</Text>
      <View style={s.infoCard}>
        {[['Version','1.0.0'],['SDK','Expo SDK 54'],['Features','6 AI detection modes'],['Backend','Node.js + Python FastAPI']].map(([k,v]) => (
          <View key={k} style={s.infoRow}>
            <Text style={s.infoK}>{k}</Text>
            <Text style={s.infoV}>{v}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity style={s.logoutBtn} onPress={logout} activeOpacity={0.85}>
        <Text style={s.logoutTxt}>Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:      { flex: 1, backgroundColor: C.bg },
  content:   { padding: 20, paddingTop: 56, paddingBottom: 40 },
  title:     { fontSize: 24, fontWeight: '700', color: C.white, marginBottom: 24 },
  sec:       { fontSize: 10, color: C.textMute, letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 10, marginTop: 4 },
  card:      { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, gap: 14, marginBottom: 20 },
  avatar:    { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(124,106,255,0.15)', borderWidth: 1, borderColor: 'rgba(124,106,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 20, color: C.purple, fontWeight: '700' },
  uname:     { fontSize: 16, fontWeight: '600', color: C.white, marginBottom: 2 },
  uemail:    { fontSize: 13, color: C.textMute },
  inputCard: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 10, gap: 8 },
  label:     { fontSize: 11, color: C.textMute, letterSpacing: 0.5 },
  input:     { backgroundColor: C.bg3, borderWidth: 1, borderColor: C.border, borderRadius: 8, padding: 12, fontSize: 13, color: C.white },
  hint:      { fontSize: 11, color: C.textMute, lineHeight: 16 },
  saveBtn:   { backgroundColor: C.purple, borderRadius: 12, padding: 14, alignItems: 'center', marginBottom: 24 },
  saveTxt:   { color: '#fff', fontSize: 14, fontWeight: '700' },
  infoCard:  { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, overflow: 'hidden', marginBottom: 24 },
  infoRow:   { flexDirection: 'row', justifyContent: 'space-between', padding: 12, borderBottomWidth: 1, borderBottomColor: C.border },
  infoK:     { fontSize: 13, color: C.textMute },
  infoV:     { fontSize: 13, color: C.textSub },
  logoutBtn: { backgroundColor: 'rgba(255,78,106,0.1)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,78,106,0.3)', padding: 15, alignItems: 'center' },
  logoutTxt: { color: C.red, fontSize: 15, fontWeight: '700' },
});
