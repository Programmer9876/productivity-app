let context: AudioContext | undefined;

/** Browsers only allow sound after a click, so call this from a click handler. */
export function unlockChime(): void {
  if (typeof AudioContext === "undefined") return;
  context ??= new AudioContext();
  void context.resume();
}

/** Two soft notes. Silent if sound was never unlocked. */
export function playChime(): void {
  if (context?.state !== "running") return;
  for (const [index, frequency] of [660, 880].entries()) {
    const at = context.currentTime + index * 0.22;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.6);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.65);
  }
}
