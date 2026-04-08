import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import client from '../../api/client';
import { C, FEATURES } from '../../constants/Colors';

export default function Home() {
  const [user,  setUser]  = useState<any>(null);
  const [stats, setStats] = useState({ total: 0, fakes: 0, today: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();

  const load = async () => {
    const u = await AsyncStorage.getItem('ts_user');
    if (u) setUser(JSON.parse(u));
    try {
      const { data } = await client.get('/analysis/history');
      const list = data.analyses || data || [];
      const fakes = list.filter((a: any) => ['fake','harmful','suspicious','forged'].includes(a.result?.verdict)).length;
      const tod   = new Date().toDateString();
      const today = list.filter((a: any) => new Date(a.createdAt).toDateString() === tod).length;
      setStats({ total: list.length, fakes, today });
    } catch {}
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={C.purple} />}>

      <View style={s.header}>
        <View>
          <Text style={s.greeting}>Welcome back</Text>
          <Text style={s.name}>{user?.name || 'User'}</Text>
        </View>
        <View style={s.badge}><Text style={{ fontSize: 22, color: C.purple }}>◈</Text></View>
      </View>

      <View style={s.statsRow}>
        {[{ l: 'Total scans', v: stats.total, c: C.purple }, { l: 'Fakes found', v: stats.fakes, c: C.red }, { l: 'Today', v: stats.today, c: C.teal }].map(st => (
          <View key={st.l} style={s.stat}>
            <Text style={[s.statV, { color: st.c }]}>{st.v}</Text>
            <Text style={s.statL}>{st.l}</Text>
          </View>
        ))}
      </View>

      <Text style={s.secTitle}>Detection features</Text>
      <View style={s.grid}>
        {FEATURES.map(f => (
          <TouchableOpacity key={f.id} style={s.card} activeOpacity={0.75}
            onPress={() => f.id === 'deepfake' ? router.push('/(tabs)/detect') : router.push({ pathname: '/(tabs)/analyze', params: { type: f.id } })}>
            <View style={[s.iconWrap, { backgroundColor: f.color + '18', borderColor: f.color + '35' }]}>
              <Text style={{ fontSize: 20 }}>{f.icon}</Text>
            </View>
            <Text style={s.cardLabel}>{f.label}</Text>
            <Text style={s.cardDesc}>{f.desc}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.banner}>
        <Text style={s.bannerTitle}>◈ TruthShield AI</Text>
        <Text style={s.bannerBody}>AI-powered protection from deepfakes, misinformation, fake jobs and hate speech.</Text>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: C.bg },
  content:    { padding: 20, paddingTop: 56, paddingBottom: 30 },
  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 22 },
  greeting:   { fontSize: 13, color: C.textMute },
  name:       { fontSize: 22, fontWeight: '700', color: C.white, marginTop: 2 },
  badge:      { width: 44, height: 44, backgroundColor: 'rgba(124,106,255,0.1)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(124,106,255,0.25)', alignItems: 'center', justifyContent: 'center' },
  statsRow:   { flexDirection: 'row', gap: 10, marginBottom: 24 },
  stat:       { flex: 1, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, alignItems: 'center' },
  statV:      { fontSize: 26, fontWeight: '700', marginBottom: 4 },
  statL:      { fontSize: 10, color: C.textMute },
  secTitle:   { fontSize: 11, color: C.textMute, letterSpacing: 1, marginBottom: 12, textTransform: 'uppercase' },
  grid:       { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  card:       { width: '47%', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14 },
  iconWrap:   { width: 40, height: 40, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  cardLabel:  { fontSize: 13, fontWeight: '600', color: C.white, marginBottom: 2 },
  cardDesc:   { fontSize: 11, color: C.textMute },
  banner:     { backgroundColor: 'rgba(124,106,255,0.06)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(124,106,255,0.15)', padding: 16 },
  bannerTitle:{ fontSize: 13, fontWeight: '700', color: C.purple, marginBottom: 6 },
  bannerBody: { fontSize: 12, color: C.textMute, lineHeight: 18 },
});
