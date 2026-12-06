import { useCallback, useEffect, useRef, useState } from 'react'

// Grava áudio do microfone com o MediaRecorder do navegador, para transcrever
// depois (chat do companheiro). Um toque começa, outro para; para sozinho no
// limite de tempo. Devolve o áudio em base64 com o tipo, como a Edge Function
// companion-chat espera. Cada navegador grava num formato (webm, mp4…), então
// o áudio é convertido para WAV mono de 16 kHz, que o Gemini aceita sempre;
// se a conversão falhar, vai o original.

export const MAX_RECORDING_SECONDS = 60

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
const WAV_RATE = 16_000

export type RecorderError = 'denied' | 'unavailable'
export interface RecordedAudio {
  audio: string
  mimeType: string
}

export function canRecordAudio() {
  return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
}

function pickMimeType() {
  return MIME_TYPES.find((type) => MediaRecorder.isTypeSupported?.(type)) ?? ''
}

// Decodifica o áudio gravado e regrava em WAV PCM 16 bits, mono, 16 kHz.
async function toWav(blob: Blob): Promise<Blob> {
  const decoder = new AudioContext()
  let decoded: AudioBuffer
  try {
    decoded = await decoder.decodeAudioData(await blob.arrayBuffer())
  } finally {
    void decoder.close()
  }
  const frames = Math.max(1, Math.ceil(decoded.duration * WAV_RATE))
  const offline = new OfflineAudioContext(1, frames, WAV_RATE)
  const source = offline.createBufferSource()
  source.buffer = decoded
  source.connect(offline.destination)
  source.start()
  const samples = (await offline.startRendering()).getChannelData(0)
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const write = (offset: number, text: string) => [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)))
  write(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  write(8, 'WAVE')
  write(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, WAV_RATE, true)
  view.setUint32(28, WAV_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  write(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((sample, index) => view.setInt16(44 + index * 2, Math.max(-1, Math.min(1, sample)) * 0x7fff, true))
  return new Blob([view], { type: 'audio/wav' })
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export function useAudioRecorder(onRecorded: (audio: RecordedAudio) => void, onError: (error: RecorderError) => void) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const discard = useRef(false)
  const callbacks = useRef({ onRecorded, onError })
  useEffect(() => {
    callbacks.current = { onRecorded, onError }
  })

  const release = useCallback(() => {
    window.clearInterval(timer.current)
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    recorder.current = null
    setRecording(false)
  }, [])

  const stop = useCallback(() => {
    if (recorder.current?.state === 'recording') recorder.current.stop()
  }, [])

  const start = useCallback(async () => {
    if (recorder.current || !canRecordAudio()) return
    let media: MediaStream
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (error) {
      const name = error instanceof DOMException ? error.name : ''
      callbacks.current.onError(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable')
      return
    }
    const mimeType = pickMimeType()
    const instance = mimeType ? new MediaRecorder(media, { mimeType }) : new MediaRecorder(media)
    const chunks: Blob[] = []
    instance.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data)
    }
    instance.onstop = async () => {
      release()
      if (discard.current || chunks.length === 0) return
      const recorded = new Blob(chunks, { type: instance.mimeType || mimeType || 'audio/webm' })
      const blob = await toWav(recorded).catch(() => recorded)
      try {
        callbacks.current.onRecorded({ audio: await toBase64(blob), mimeType: blob.type })
      } catch {
        callbacks.current.onError('unavailable')
      }
    }
    stream.current = media
    recorder.current = instance
    discard.current = false
    setSeconds(0)
    setRecording(true)
    instance.start()
    const startedAt = Date.now()
    timer.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000)
      setSeconds(elapsed)
      if (elapsed >= MAX_RECORDING_SECONDS) stop()
    }, 250)
  }, [release, stop])

  // Saiu da tela gravando: descarta e solta o microfone.
  useEffect(
    () => () => {
      discard.current = true
      if (recorder.current?.state === 'recording') recorder.current.stop()
      else release()
    },
    [release],
  )

  return { recording, seconds, start, stop }
}
