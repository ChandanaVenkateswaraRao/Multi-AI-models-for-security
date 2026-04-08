import React from 'react';
import { View, Text, StyleSheet, Image, ScrollView } from 'react-native';
import { C, VERDICT } from '../constants/Colors';

export default function VerdictCard({ result, feature }: { result: any; feature?: string }) {
  if (!result) return null;

  const key = (result.verdict || 'uncertain').toLowerCase();
  const vm  = VERDICT[key] || VERDICT.uncertain;
  const conf = result.confidence_score != null ? `${Number(result.confidence_score).toFixed(1)}%` : null;

  const FL: Record<string, string> = {
    deepfake: 'Deepfake detection', fake_news: 'Fake news',
    hate_speech: 'Hate speech', fake_job: 'Job fraud',
    document: 'Document forgery', video_summary: 'Video summary',
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      {feature && <Text style={s.flabel}>{FL[feature] || feature}</Text>}

      <View style={[s.vbox, { backgroundColor: vm.bg, borderColor: vm.border }]}>
        <View style={[s.dot, { backgroundColor: vm.color }]} />
        <Text style={[s.vlabel, { color: vm.color }]}>{vm.label}</Text>
        {conf && <Text style={s.conf}>{conf}</Text>}
        {result.risk_level && (
          <Text style={[s.risk, { color: vm.color }]}>{result.risk_level.toUpperCase()}</Text>
        )}
      </View>

      {result.confidence_score != null && (
        <View style={s.barWrap}>
          <View style={[s.bar, { width: `${Math.min(100, Number(result.confidence_score))}%` as any, backgroundColor: vm.color }]} />
        </View>
      )}

      <View style={s.metrics}>
        {result.facial_score      != null && <Metric l="Facial"      v={`${Number(result.facial_score).toFixed(1)}%`} />}
        {result.temporal_score    != null && <Metric l="Temporal"     v={`${Number(result.temporal_score).toFixed(1)}%`} />}
        {result.credibility_score != null && <Metric l="Credibility"  v={`${result.credibility_score}%`} />}
        {result.severity && result.severity !== 'none' && <Metric l="Severity" v={result.severity} />}
      </View>

      {result.explanation && <Section title="Explanation"><Text style={s.body}>{result.explanation}</Text></Section>}
      {result.summary     && <Section title="Summary"><Text style={s.body}>{result.summary}</Text></Section>}

      {result.key_points?.length > 0 && (
        <Section title="Key points">
          {result.key_points.map((p: string, i: number) => <Flag key={i} text={p} color={C.purple} />)}
        </Section>
      )}

      {(result.red_flags?.length > 0 || result.specific_phrases?.length > 0) && (
        <Section title="Red flags">
          {(result.red_flags || result.specific_phrases || []).slice(0, 5).map((f: string, i: number) => (
            <Flag key={i} text={f} color={C.red} />
          ))}
        </Section>
      )}

      {result.tampering_indicators?.length > 0 && (
        <Section title="Tampering indicators">
          {result.tampering_indicators.map((t: string, i: number) => <Flag key={i} text={t} color={C.red} />)}
        </Section>
      )}

      {result.frame_scores?.length > 0 && (
        <Section title="Frame scores">
          <View style={s.chips}>
            {result.frame_scores.map((sc: number, i: number) => (
              <View key={i} style={[s.chip, { borderColor: sc > 55 ? 'rgba(255,78,106,0.3)' : 'rgba(61,232,160,0.2)', backgroundColor: sc > 55 ? 'rgba(255,78,106,0.1)' : 'rgba(61,232,160,0.08)' }]}>
                <Text style={[s.chipTxt, { color: sc > 55 ? C.red : C.teal }]}>F{i + 1}: {sc}%</Text>
              </View>
            ))}
          </View>
        </Section>
      )}

      {result.heatmap_path?.startsWith('data:') && (
        <Section title="GradCAM heatmap">
          <Image source={{ uri: result.heatmap_path }} style={s.heatmap} resizeMode="contain" />
          <Text style={s.heatNote}>Red/yellow = regions that triggered detection</Text>
        </Section>
      )}
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.stitle}>{title}</Text>
      {children}
    </View>
  );
}

function Flag({ text, color }: { text: string; color: string }) {
  return (
    <View style={s.flag}>
      <View style={[s.flagDot, { backgroundColor: color }]} />
      <Text style={s.flagTxt}>{text}</Text>
    </View>
  );
}

function Metric({ l, v }: { l: string; v: string }) {
  return (
    <View style={s.metric}>
      <Text style={s.ml}>{l}</Text>
      <Text style={s.mv}>{v}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  flabel:  { fontSize: 10, letterSpacing: 1.2, color: 'rgba(255,255,255,0.28)', marginBottom: 8, textTransform: 'uppercase' },
  vbox:    { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 8, gap: 8 },
  dot:     { width: 8, height: 8, borderRadius: 4 },
  vlabel:  { fontSize: 13, fontWeight: '700', letterSpacing: 0.8, flex: 1 },
  conf:    { fontSize: 12, color: 'rgba(255,255,255,0.35)' },
  risk:    { fontSize: 10, fontWeight: '700' },
  barWrap: { height: 3, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 2, marginBottom: 12, overflow: 'hidden' },
  bar:     { height: 3, borderRadius: 2 },
  metrics: { flexDirection: 'row', gap: 8, marginBottom: 12, flexWrap: 'wrap' },
  metric:  { backgroundColor: '#131325', borderRadius: 8, padding: 10, flex: 1, minWidth: 80 },
  ml:      { fontSize: 10, color: 'rgba(255,255,255,0.28)', marginBottom: 2 },
  mv:      { fontSize: 14, fontWeight: '600', color: '#fff' },
  section: { marginBottom: 14 },
  stitle:  { fontSize: 10, color: 'rgba(255,255,255,0.28)', letterSpacing: 0.8, marginBottom: 6, textTransform: 'uppercase' },
  body:    { fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 20 },
  flag:    { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 5 },
  flagDot: { width: 5, height: 5, borderRadius: 3, marginTop: 6, flexShrink: 0 },
  flagTxt: { fontSize: 12, color: 'rgba(255,255,255,0.5)', flex: 1, lineHeight: 18 },
  chips:   { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip:    { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  chipTxt: { fontSize: 10 },
  heatmap: { width: '100%', height: 200, borderRadius: 8, marginTop: 6 },
  heatNote:{ fontSize: 10, color: 'rgba(255,255,255,0.28)', marginTop: 4 },
});
