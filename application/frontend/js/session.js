// Keadaan sementara antarlayar. Hilang saat halaman dimuat ulang.
export const session = {
  mode: 'soal', // soal | bebas | kalibrasi
  deckKey: null,
  deck: [],
  index: 0,
  slow: false,
  item: null,
  recording: null,
  result: null,
  sentence: null,
};

export function setRecording(recording) {
  if (session.recording) URL.revokeObjectURL(session.recording.url);
  Object.assign(session, { recording, result: null, sentence: null });
}

export const practiceLink = () => (Number(session.deckKey) ? `#/soal?nada=${session.deckKey}` : '#/soal');
