// Shared types for BAND - multiplayer jam session

export type InstrumentType = 'drums' | 'bass' | 'synth' | 'guitar' | 'ai';

export type Genre = 'jazz' | 'funk' | 'lofi' | 'edm' | 'afrobeats';

export interface GenreConfig {
  genre: Genre;
  bpm: number;
  key: string;
  scale: string;
  notes: number[]; // MIDI note numbers in the scale
}

// Events sent over PartySocket
export type BandEvent =
  | NoteOnEvent
  | NoteOffEvent
  | ControlChangeEvent
  | GenreChangeEvent
  | PlayerJoinEvent
  | PlayerLeaveEvent
  | SyncEvent
  | ScoreRequestEvent
  | ScoreResultEvent
  | SFXResultEvent
  | MCAudioEvent
  | AbletonExportEvent
  | HumRecordingEvent
  | AudienceClapEvent
  | AudienceStateEvent
  | RemixRequestEvent
  | RemixStatusEvent
  | RemixResultEvent;

export interface NoteOnEvent {
  type: 'note_on';
  instrument: InstrumentType;
  note: number | string; // MIDI number or drum name
  velocity: number; // 0-127
  timestamp: number;
  playerId: string;
}

export interface NoteOffEvent {
  type: 'note_off';
  instrument: InstrumentType;
  note: number | string;
  timestamp: number;
  playerId: string;
}

export interface ControlChangeEvent {
  type: 'control_change';
  instrument: InstrumentType;
  control: string; // 'filter' | 'reverb' | 'attack' | 'delay'
  value: number; // 0-127
  playerId: string;
}

export interface GenreChangeEvent {
  type: 'genre_change';
  genre: Genre;
  bpm: number;
  key: string;
  scale: string;
  notes: number[];
}

export interface PlayerJoinEvent {
  type: 'player_join';
  playerId: string;
  instrument: InstrumentType;
  name: string;
}

export interface PlayerLeaveEvent {
  type: 'player_leave';
  playerId: string;
}

export interface SyncEvent {
  type: 'sync';
  bpm: number;
  beat: number;
  serverTime: number;
}

export interface ScoreRequestEvent {
  type: 'score_request';
  playerId: string;
  audioBase64?: string; // WAV audio for GPT-4o-audio-preview scoring
}

export interface ScoreResultEvent {
  type: 'score_result';
  overallScore: number;
  vibeDescription: string;
  oneLiner: string;
  instruments: Record<string, { score: number; feedback: string }>;
  spokenFeedback: string;
  ttsAudioBase64?: string; // ElevenLabs TTS audio
}

export interface SFXResultEvent {
  type: 'sfx_result';
  audioBase64: string;
  trigger: 'genre_change' | 'score_reaction';
}

export interface MCAudioEvent {
  type: 'mc_audio';
  audioBase64: string;
  text: string;
}

export interface AbletonExportEvent {
  type: 'ableton_export';
  recording: any; // SessionRecording data
}

export interface HumRecordingEvent {
  type: 'hum_recording';
  audioBase64: string;
  playerId: string;
  mode: 'pitch' | 'voice_change';
}

export interface AudienceClapEvent {
  type: 'audience_clap';
  intensity: number; // 1=tap, 2=double, 3=rapid
}

export interface AudienceStateEvent {
  type: 'audience_state';
  clapBurst: number;
  totalAudience: number;
  energyLevel: number; // 0-100
}

export interface RemixRequestEvent {
  type: 'remix_request';
  scoreData: {
    overallScore: number;
    vibeDescription: string;
    oneLiner: string;
    instruments: Record<string, { score: number; feedback: string }>;
  };
  genre: string;
  bpm: number;
  key: string;
  scale: string;
  playerInstruments: string[];
}

export interface RemixStatusEvent {
  type: 'remix_status';
  status: 'generating';
}

export interface RemixResultEvent {
  type: 'remix_result';
  audioBase64?: string;
  prompt?: string;
  status: 'complete' | 'error';
  error?: string;
}

// Room state managed by server
export interface RoomState {
  genre: Genre;
  bpm: number;
  key: string;
  scale: string;
  notes: number[];
  players: Record<string, { instrument: InstrumentType; name: string }>;
  isPlaying: boolean;
  beatCount: number;
}
