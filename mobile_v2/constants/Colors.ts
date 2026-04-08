export const C = {
  bg:       '#07070E',
  bg2:      '#0D0D1A',
  bg3:      '#131325',
  card:     '#111120',
  border:   'rgba(255,255,255,0.08)',
  purple:   '#7C6AFF',
  purpleL:  '#9D8FFF',
  teal:     '#3DE8A0',
  red:      '#FF4E6A',
  amber:    '#FFAA5F',
  blue:     '#378ADD',
  white:    '#FFFFFF',
  gray:     '#8A8899',
  textSub:  'rgba(255,255,255,0.5)',
  textMute: 'rgba(255,255,255,0.28)',
};

export const VERDICT: Record<string, { color: string; bg: string; border: string; label: string }> = {
  fake:       { color: '#FF4E6A', bg: 'rgba(255,78,106,0.1)',  border: 'rgba(255,78,106,0.25)',  label: 'FAKE'       },
  harmful:    { color: '#FF4E6A', bg: 'rgba(255,78,106,0.1)',  border: 'rgba(255,78,106,0.25)',  label: 'HARMFUL'    },
  suspicious: { color: '#FFAA5F', bg: 'rgba(255,170,95,0.1)',  border: 'rgba(255,170,95,0.25)',  label: 'SUSPICIOUS' },
  forged:     { color: '#FF4E6A', bg: 'rgba(255,78,106,0.1)',  border: 'rgba(255,78,106,0.25)',  label: 'FORGED'     },
  real:       { color: '#3DE8A0', bg: 'rgba(61,232,160,0.08)', border: 'rgba(61,232,160,0.2)',   label: 'REAL'       },
  authentic:  { color: '#3DE8A0', bg: 'rgba(61,232,160,0.08)', border: 'rgba(61,232,160,0.2)',   label: 'AUTHENTIC'  },
  safe:       { color: '#3DE8A0', bg: 'rgba(61,232,160,0.08)', border: 'rgba(61,232,160,0.2)',   label: 'SAFE'       },
  uncertain:  { color: '#FFAA5F', bg: 'rgba(255,170,95,0.08)', border: 'rgba(255,170,95,0.2)',   label: 'UNCERTAIN'  },
  borderline: { color: '#FFAA5F', bg: 'rgba(255,170,95,0.08)', border: 'rgba(255,170,95,0.2)',   label: 'BORDERLINE' },
};

export const FEATURES = [
  { id: 'deepfake',     label: 'Deepfake',      icon: '🎭', color: '#7C6AFF', desc: 'Image & video'  },
  { id: 'fake_news',    label: 'Fake news',     icon: '📰', color: '#FF4E6A', desc: 'Text & image'   },
  { id: 'hate_speech',  label: 'Hate speech',   icon: '🛡',  color: '#FFAA5F', desc: 'Text & video'   },
  { id: 'fake_job',     label: 'Fake job',      icon: '💼', color: '#378ADD', desc: 'Text & image'   },
  { id: 'document',     label: 'Doc forgery',   icon: '📄', color: '#3DE8A0', desc: 'Image scan'     },
  { id: 'video_summary',label: 'Video summary', icon: '▶',  color: '#9D8FFF', desc: 'Video upload'   },
];
