import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import client from '../../api/client';
import { usePoll } from '../../hooks/usePoll';
import VerdictCard from '../../components/VerdictCard';
import { C } from '../../constants/Colors';

export default function Detect() {
  const [file,      setFile]      = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [mode,      setMode]      = useState<'api' | 'custom'>('api');
  const [uploading, setUploading] = useState(false);
  const { result, status, startPolling, reset } = usePoll();

  const pick = async (src: 'camera' | 'gallery') => {
    reset(); setFile(null);
    const res = await (src === 'camera' ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync)({
      mediaTypes: ['images', 'videos'] as any,
      quality: 0.85,
    });
    if (!res.canceled) setFile(res.assets[0]);
  };

  const analyze = async () => {
    if (!file) { Alert.alert('No file', 'Pick an image or video first'); return; }
    setUploading(true);
    try {
      const ext     = file.uri.split('.').pop() || 'jpg';
      const isVideo = file.type === 'video' || ['mp4','mov','avi','webm'].includes(ext.toLowerCase());
      const form    = new FormData();
      form.append('file', { uri: file.uri, name: `media.${ext}`, type: isVideo ? `video/${ext}` : `image/${ext}` } as any);
      form.append('media_type', isVideo ? 'video' : 'image');
      form.append('mode', mode);
      const { data } = await client.post('/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } });
      startPolling(data.analysisId);
    } catch (e: any) {
      Alert.alert('Upload failed', e.response?.data?.message || e.message);
    } finally { setUploading(false); }
  };

  const busy = uploading || status === 'pending';

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      <Text style={s.title}>Deepfake detector</Text>
      <Text style={s.sub}>Upload an image or video to check for manipulation</Text>

      {/* Mode toggle */}
      <View style={s.modeRow}>
        {([{ id: 'api', l: '◈ HuggingFace API', d: 'General ViT model' }, { id: 'custom', l: '⚙ My trained model', d: 'ResNet50 + LSTM' }] as const).map(m => (
          <TouchableOpacity key={m.id} style={[s.modeCard, mode === m.id && s.modeActive]} onPress={() => { setMode(m.id); reset(); }} activeOpacity={0.8}>
            <Text style={[s.modeL, mode === m.id && { color: C.purple }]}>{m.l}</Text>
            <Text style={s.modeD}>{m.d}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Pick buttons */}
      <View style={s.pickRow}>
        {([{ src: 'gallery' as const, icon: '🖼', label: 'Gallery' }, { src: 'camera' as const, icon: '📷', label: 'Camera' }]).map(p => (
          <TouchableOpacity key={p.src} style={s.pickBtn} onPress={() => pick(p.src)} activeOpacity={0.8}>
            <Text style={{ fontSize: 28 }}>{p.icon}</Text>
            <Text style={s.pickL}>{p.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Preview */}
      {file && (
        <View style={s.preview}>
          {file.type !== 'video'
            ? <Image source={{ uri: file.uri }} style={s.img} resizeMode="contain" />
            : <View style={s.vidPreview}>
                <Text style={{ fontSize: 36, color: C.purple }}>▶</Text>
                <Text style={s.vidName}>{file.uri.split('/').pop()}</Text>
              </View>
          }
        </View>
      )}

      {/* Analyze button */}
      {file && !busy && status !== 'completed' && (
        <TouchableOpacity style={s.analyzeBtn} onPress={analyze} activeOpacity={0.85}>
          <Text style={s.analyzeTxt}>Analyze with {mode === 'custom' ? 'trained model' : 'HuggingFace API'} →</Text>
        </TouchableOpacity>
      )}

      {busy && (
        <View style={s.loadBox}>
          <ActivityIndicator color={C.purple} size="large" />
          <Text style={s.loadTxt}>{uploading ? 'Uploading...' : 'AI analyzing… (15–30s)'}</Text>
        </View>
      )}

      {status === 'failed' && (
        <TouchableOpacity style={s.errBox} onPress={reset}>
          <Text style={s.errTxt}>Analysis failed — tap to retry</Text>
        </TouchableOpacity>
      )}

      {status === 'completed' && result && (
        <View style={s.resultCard}>
          <View style={s.resultHeader}>
            <Text style={s.resultLabel}>Result</Text>
            <TouchableOpacity onPress={() => { reset(); setFile(null); }}>
              <Text style={{ fontSize: 12, color: C.textMute }}>Clear</Text>
            </TouchableOpacity>
          </View>
          <VerdictCard result={result} feature="deepfake" />
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: C.bg },
  content:     { padding: 20, paddingTop: 56, paddingBottom: 40 },
  title:       { fontSize: 24, fontWeight: '700', color: C.white, marginBottom: 4 },
  sub:         { fontSize: 13, color: C.textMute, marginBottom: 20 },
  modeRow:     { flexDirection: 'row', gap: 10, marginBottom: 18 },
  modeCard:    { flex: 1, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 12 },
  modeActive:  { borderColor: 'rgba(124,106,255,0.5)', backgroundColor: 'rgba(124,106,255,0.07)' },
  modeL:       { fontSize: 12, fontWeight: '600', color: C.textMute, marginBottom: 2 },
  modeD:       { fontSize: 10, color: C.textMute },
  pickRow:     { flexDirection: 'row', gap: 12, marginBottom: 18 },
  pickBtn:     { flex: 1, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 18, alignItems: 'center', gap: 6 },
  pickL:       { fontSize: 12, color: C.textSub },
  preview:     { borderRadius: 12, overflow: 'hidden', marginBottom: 16, backgroundColor: C.bg3, borderWidth: 1, borderColor: C.border },
  img:         { width: '100%', height: 220 },
  vidPreview:  { padding: 28, alignItems: 'center', gap: 8 },
  vidName:     { fontSize: 12, color: C.textSub },
  analyzeBtn:  { backgroundColor: C.purple, borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 16 },
  analyzeTxt:  { color: '#fff', fontSize: 14, fontWeight: '700' },
  loadBox:     { alignItems: 'center', gap: 14, padding: 30, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, marginBottom: 16 },
  loadTxt:     { fontSize: 12, color: C.textMute, textAlign: 'center' },
  errBox:      { backgroundColor: 'rgba(255,78,106,0.07)', borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,78,106,0.2)', padding: 16, alignItems: 'center', marginBottom: 16 },
  errTxt:      { fontSize: 13, color: C.red },
  resultCard:  { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16 },
  resultHeader:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  resultLabel: { fontSize: 12, fontWeight: '700', color: C.white },
});
