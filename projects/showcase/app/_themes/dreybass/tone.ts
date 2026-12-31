// The pitch of each column and of each row, in hertz.
const COLUMNS = [1209, 1336, 1477];
const ROWS = [697, 770, 852, 941];

/** The two notes of a telephone key, by its place on a pad of three columns. Short and quiet. */
export function sound(audio: AudioContext, key: number): void {
  const start = audio.currentTime;
  const volume = audio.createGain();
  volume.gain.setValueAtTime(0.05, start);
  volume.gain.setTargetAtTime(0, start + 0.11, 0.015);
  volume.connect(audio.destination);

  for (const pitch of [COLUMNS[key % 3], ROWS[Math.floor(key / 3)]]) {
    const note = audio.createOscillator();
    note.frequency.value = pitch;
    note.connect(volume);
    note.start(start);
    note.stop(start + 0.2);
  }
}
