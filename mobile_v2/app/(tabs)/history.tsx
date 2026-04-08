import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, Alert } from 'react-native';
import { useFocusEffect } from 'expo-router';
import client from '../../api/client';
import { C, VERDICT } from '../../constants/Colors';

const TYPE_ICONS: Record<string, string> = {
  deepfake_image:'🎭', deepfake_video:'🎭', fake_news:'📰',
  hate_speech:'🛡', fake_job:'💼', document_forgery:'📄', video_summary:'▶',
};

function ago(d: string) {
  const ms = Date.now() - new Date(d).getTime();
  if (ms < 60000)    return 'just now';
  if (ms < 3600000)  return `${Math.floor(ms/60000)}m ago`;
  if (ms < 86400000) return `${Math.floor(ms/3600000)}h ago`;
  return new Date(d).toLocaleDateString();
}

export default function History() {
  const [items, setItems]           = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const { data } = await client.get('/analysis/history');
      // Safely extract array regardless of response shape
      let list: any[] = [];
      if (Array.isArray(data))              list = data;
      else if (Array.isArray(data?.analyses)) list = data.analyses;
      else if (Array.isArray(data?.data))     list = data.data;
      setItems(list);
    } catch {
      setItems([]);
    }
  };

  useFocusEffect(useCallback(() => { load(); }, []));

  const del = (id: string) => {
    Alert.alert('Delete', 'Remove this scan?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await client.delete(`/analysis/${id}`);
          setItems(prev => prev.filter(i => i._id !== id));
        } catch { Alert.alert('Error', 'Could not delete'); }
      }}
    ]);
  };

  return (
    <View style={s.root}>
      <View style={s.hdr}>
        <Text style={s.title}>History</Text>
        <Text style={s.count}>{items.length} scans</Text>
      </View>

      <ScrollView
        contentContainerStyle={s.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }}
            tintColor={C.purple}
          />
        }
      >
        {items.length === 0 && (
          <View style={s.empty}>
            <Text style={{ fontSize: 40, marginBottom: 8 }}>📋</Text>
            <Text style={s.emptyTxt}>No scans yet</Text>
            <Text style={s.emptySub}>Your history will appear here</Text>
          </View>
        )}

        {items.map((item) => {
          const v  = (item.result?.verdict || 'uncertain').toLowerCase();
          const vm = VERDICT[v] || VERDICT.uncertain;
          const preview = item.inputText
            ? item.inputText.substring(0, 65) + (item.inputText.length > 65 ? '…' : '')
            : item.originalName || '—';

          return (
            <TouchableOpacity
              key={item._id}
              style={s.card}
              onLongPress={() => del(item._id)}
              activeOpacity={0.8}
            >
              <View style={s.cardTop}>
                <Text style={s.typeL}>
                  {TYPE_ICONS[item.analysisType] || '◈'} {item.analysisType?.replace(/_/g, ' ')}
                </Text>
                <View style={[s.pill, { backgroundColor: vm.bg, borderColor: vm.border }]}>
                  <View style={[s.pillDot, { backgroundColor: vm.color }]} />
                  <Text style={[s.pillTxt, { color: vm.color }]}>{vm.label}</Text>
                  {item.result?.confidence_score != null && (
                    <Text style={[s.pillConf, { color: vm.color }]}>
                      {Number(item.result.confidence_score).toFixed(0)}%
                    </Text>
                  )}
                </View>
              </View>

              <Text style={s.preview} numberOfLines={2}>{preview}</Text>

              <View style={s.cardBtm}>
                <Text style={s.time}>{ago(item.createdAt)}</Text>
                <Text style={[s.status, item.status === 'completed' ? { color: C.teal } : { color: C.red }]}>
                  {item.status}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}

        {items.length > 0 && <Text style={s.hint}>Long press to delete</Text>}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root:      { flex: 1, backgroundColor: C.bg },
  hdr:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 56, paddingBottom: 10 },
  title:     { fontSize: 24, fontWeight: '700', color: C.white },
  count:     { fontSize: 12, color: C.textMute },
  content:   { padding: 16, paddingTop: 6, paddingBottom: 40 },
  empty:     { alignItems: 'center', paddingTop: 60 },
  emptyTxt:  { fontSize: 16, color: C.textMute },
  emptySub:  { fontSize: 13, color: C.textMute, opacity: 0.6, marginTop: 4 },
  card:      { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 10 },
  cardTop:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  typeL:     { fontSize: 12, color: C.textSub, textTransform: 'capitalize' },
  pill:      { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 20, borderWidth: 1 },
  pillDot:   { width: 6, height: 6, borderRadius: 3 },
  pillTxt:   { fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  pillConf:  { fontSize: 10, opacity: 0.7 },
  preview:   { fontSize: 13, color: C.textSub, lineHeight: 18, marginBottom: 10 },
  cardBtm:   { flexDirection: 'row', justifyContent: 'space-between' },
  time:      { fontSize: 11, color: C.textMute },
  status:    { fontSize: 10, letterSpacing: 0.5 },
  hint:      { textAlign: 'center', fontSize: 11, color: C.textMute, marginTop: 12 },
});