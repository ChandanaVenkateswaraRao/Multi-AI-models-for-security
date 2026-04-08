import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import client from '../../api/client';
import { usePoll } from '../../hooks/usePoll';
import VerdictCard from '../../components/VerdictCard';
import { C } from '../../constants/Colors';

const FEATS = [
  { id: 'fake_news',    icon: '📰', label: 'Fake news',    color: '#FF4E6A', hasText: true,  hasImage: true,  imgEp: '/analyze/fake-news/image',  ph: 'Paste news article, headline or claim...' },
  { id: 'hate_speech',  icon: '🛡',  label: 'Hate speech',  color: '#FFAA5F', hasText: true,  hasImage: false, imgEp: null,                        ph: 'Paste comment or message...' },
  { id: 'fake_job',     icon: '💼', label: 'Fake job',     color: '#378ADD', hasText: true,  hasImage: true,  imgEp: '/analyze/fake-job/image',    ph: 'Paste job title, description, salary, contact...' },
  { id: 'document',     icon: '📄', label: 'Doc forgery',  color: '#3DE8A0', hasText: false, hasImage: true,  imgEp: '/analyze/document',          ph: null },
  { id: 'video_summary',icon: '▶',  label: 'Video summary',color: '#9D8FFF', hasText: false, hasImage: true,  imgEp: '/analyze/video-summary',     ph: null },
];

export default function Analyze() {
  const params = useLocalSearchParams<{ type?: string }>();
  const [activeId, setActiveId] = useState(params.type || 'fake_news');
  const [text, setText]         = useState('');
  const [tab,  setTab]          = useState<'text' | 'image'>('text');
  const [uploading, setUploading] = useState(false);
  const { result, status, startPolling, reset } = usePoll();

  const feat = FEATS.find(f => f.id === activeId) || FEATS[0];

  const analyzeText = async () => {
    if (text.trim().length < 10) { Alert.alert('Too short', 'Enter at least 10 characters'); return; }
    reset(); setUploading(true);
    try {
      const { data } = await client.post('/analyze/text', { text: text.trim(), analysisType: feat.id });
      startPolling(data.analysisId);
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || e.message);
    } finally { setUploading(false); }
  };

  const analyzeImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: (feat.id === 'video_summary' ? ['videos'] : ['images', 'videos']) as any,
      quality: 0.85,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    reset(); setUploading(true);
    try {
      const ext     = asset.uri.split('.').pop() || 'jpg';
      const isVideo = feat.id === 'video_summary' || asset.type === 'video';
      const form    = new FormData();
      form.append('file', { uri: asset.uri, name: `file.${ext}`, type: isVideo ? `video/${ext}` : `image/${ext}` } as any);
      const { data } = await client.post(feat.imgEp!, form, { headers: { 'Content-Type': 'multipart/form-data' } });
      startPolling(data.analysisId);
    } catch (e: any) {
      Alert.alert('Upload failed', e.response?.data?.message || e.message);
    } finally { setUploading(false); }
  };

  const busy = uploading || status === 'pending';

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Analyze content</Text>

      {/* Feature chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
        {FEATS.map(f => (
          <TouchableOpacity key={f.id}
            style={[s.chip, activeId === f.id && { borderColor: f.color + '80', backgroundColor: f.color + '14' }]}
            onPress={() => { setActiveId(f.id); reset(); setText(''); setTab(f.hasText ? 'text' : 'image'); }}
            activeOpacity={0.8}>
            <Text style={{ fontSize: 14 }}>{f.icon}</Text>
            <Text style={[s.chipL, activeId === f.id && { color: f.color }]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Tab toggle */}
      {feat.hasText && feat.hasImage && (
        <View style={s.tabRow}>
          {(['text', 'image'] as const).map(t => (
            <TouchableOpacity key={t} style={[s.tabBtn, tab === t && s.tabActive]} onPress={() => { setTab(t); reset(); }}>
              <Text style={[s.tabTxt, tab === t && { color: C.purple }]}>{t === 'text' ? '✏ Text' : '🖼 Image'}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Text input */}
      {tab === 'text' && feat.hasText && (
        <View style={{ gap: 8 }}>
          <TextInput style={s.textarea} value={text} onChangeText={setText}
            placeholder={feat.ph || 'Enter text...'} placeholderTextColor={C.textMute}
            multiline numberOfLines={6} textAlignVertical="top" />
          <Text style={s.charCount}>{text.length} chars</Text>
          <TouchableOpacity style={[s.btn, { backgroundColor: feat.color }, (busy || text.length < 10) && { opacity: 0.45 }]}
            onPress={analyzeText} disabled={busy || text.length < 10} activeOpacity={0.85}>
            {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>Analyze text →</Text>}
          </TouchableOpacity>
        </View>
      )}

      {/* Image/video picker */}
      {(tab === 'image' || !feat.hasText) && feat.hasImage && (
        <TouchableOpacity style={[s.imgPicker, busy && { opacity: 0.45 }]} onPress={analyzeImage} disabled={busy} activeOpacity={0.8}>
          {busy
            ? <ActivityIndicator color={C.purple} />
            : <>
                <Text style={{ fontSize: 36 }}>{feat.id === 'video_summary' ? '▶' : '🖼'}</Text>
                <Text style={s.imgPickerL}>{feat.id === 'video_summary' ? 'Pick video from gallery' : 'Pick image from gallery'}</Text>
              </>
          }
        </TouchableOpacity>
      )}

      {/* Polling */}
      {status === 'pending' && !uploading && (
        <View style={s.polling}>
          <ActivityIndicator color={feat.color} />
          <Text style={s.pollingTxt}>AI analyzing… (15–30s)</Text>
        </View>
      )}

      {status === 'failed' && (
        <TouchableOpacity style={s.errBox} onPress={reset}>
          <Text style={s.errTxt}>Failed — tap to retry</Text>
        </TouchableOpacity>
      )}

      {status === 'completed' && result && (
        <View style={s.resultCard}>
          <View style={s.rHeader}>
            <Text style={s.rLabel}>Result</Text>
            <TouchableOpacity onPress={() => { reset(); setText(''); }}>
              <Text style={{ fontSize: 12, color: C.textMute }}>Clear</Text>
            </TouchableOpacity>
          </View>
          <VerdictCard result={result} feature={feat.id} />
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:       { flex: 1, backgroundColor: C.bg },
  content:    { padding: 20, paddingTop: 56, paddingBottom: 40 },
  title:      { fontSize: 24, fontWeight: '700', color: C.white, marginBottom: 14 },
  chip:       { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.border, marginRight: 8 },
  chipL:      { fontSize: 12, color: C.textMute },
  tabRow:     { flexDirection: 'row', backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.border, padding: 4, marginBottom: 14, gap: 4 },
  tabBtn:     { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  tabActive:  { backgroundColor: 'rgba(124,106,255,0.15)' },
  tabTxt:     { fontSize: 12, color: C.textMute },
  textarea:   { backgroundColor: C.bg3, borderWidth: 1, borderColor: C.border, borderRadius: 12, padding: 14, fontSize: 14, color: C.white, minHeight: 140 },
  charCount:  { fontSize: 11, color: C.textMute, textAlign: 'right' },
  btn:        { borderRadius: 12, padding: 15, alignItems: 'center' },
  btnTxt:     { color: '#fff', fontSize: 14, fontWeight: '700' },
  imgPicker:  { backgroundColor: C.card, borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(124,106,255,0.3)', borderStyle: 'dashed', padding: 36, alignItems: 'center', gap: 10 },
  imgPickerL: { fontSize: 13, color: C.textMute },
  polling:    { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 16, marginTop: 12 },
  pollingTxt: { fontSize: 12, color: C.textMute },
  errBox:     { backgroundColor: 'rgba(255,78,106,0.07)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,78,106,0.2)', padding: 16, alignItems: 'center', marginTop: 12 },
  errTxt:     { fontSize: 13, color: C.red },
  resultCard: { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, marginTop: 14 },
  rHeader:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  rLabel:     { fontSize: 12, fontWeight: '700', color: C.white },
});
