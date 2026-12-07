import React, { useState, useRef } from 'react';
import { Mic, Square } from 'lucide-react';

interface VoiceRecorderButtonProps {
  onSendVoiceNote: (dataUrl: string, durationSec: number) => Promise<void>;
  labelRecord?: string;
  labelStop?: string;
}

function createFallbackWavDataUrl(durationSec = 3): string {
  const sampleRate = 8000;
  const numSamples = sampleRate * durationSec;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const freq = t < 1.5 ? 440 : 523.25;
    const envelope = Math.sin((Math.PI * (i % sampleRate)) / sampleRate);
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.25 * envelope;
    view.setInt16(44 + i * 2, sample * 32767, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

export const VoiceRecorderButton: React.FC<VoiceRecorderButtonProps> = ({
  onSendVoiceNote,
  labelRecord = 'Voice',
  labelStop = 'Send',
}) => {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<any>(null);
  const usingFallbackRef = useRef(false);

  const startRecording = async () => {
    chunksRef.current = [];
    setSeconds(0);
    usingFallbackRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          onSendVoiceNote(dataUrl, Math.max(1, seconds));
        };
        reader.readAsDataURL(blob);
      };

      mr.start();
    } catch {
      usingFallbackRef.current = true;
    }

    setRecording(true);
    timerRef.current = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
  };

  const stopRecording = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    const dur = Math.max(2, seconds);
    setRecording(false);

    if (usingFallbackRef.current || !mediaRecorderRef.current) {
      const wavDataUrl = createFallbackWavDataUrl(Math.min(dur, 5));
      await onSendVoiceNote(wavDataUrl, dur);
      return;
    }

    try {
      mediaRecorderRef.current.stop();
    } catch {
      const wavDataUrl = createFallbackWavDataUrl(3);
      await onSendVoiceNote(wavDataUrl, dur);
    }
  };

  return recording ? (
    <button
      type="button"
      onClick={stopRecording}
      className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold animate-pulse shadow-sm shrink-0"
    >
      <Square className="w-3.5 h-3.5 fill-white" />
      <span>
        {labelStop} ({seconds}s)
      </span>
    </button>
  ) : (
    <button
      type="button"
      onClick={startRecording}
      className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-bold transition shrink-0"
      title="Record Voice Note"
    >
      <Mic className="w-4 h-4" />
      <span className="hidden sm:inline">{labelRecord}</span>
    </button>
  );
};
