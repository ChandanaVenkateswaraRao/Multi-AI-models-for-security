import { useState, useRef } from 'react';
import client from '../api/client';

export type PollStatus = 'idle' | 'pending' | 'completed' | 'failed';

export function usePoll() {
  const [result, setResult] = useState<any>(null);
  const [status, setStatus] = useState<PollStatus>('idle');
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const startPolling = (analysisId: string) => {
    setStatus('pending');
    setResult(null);
    let attempts = 0;
    timer.current = setInterval(async () => {
      attempts++;
      try {
        const { data } = await client.get(`/analysis/${analysisId}`);
        if (data.status === 'completed') {
          clearInterval(timer.current!);
          setResult(data.result);
          setStatus('completed');
        } else if (data.status === 'failed' || attempts >= 40) {
          clearInterval(timer.current!);
          setStatus('failed');
        }
      } catch {
        if (attempts >= 40) { clearInterval(timer.current!); setStatus('failed'); }
      }
    }, 2500);
  };

  const reset = () => {
    if (timer.current) clearInterval(timer.current);
    setResult(null);
    setStatus('idle');
  };

  return { result, status, startPolling, reset };
}
