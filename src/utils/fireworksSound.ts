
let fireworksAudio: HTMLAudioElement | null = null;

export async function enableFireworksAudio() {
  if (!fireworksAudio) {
    fireworksAudio = new Audio("/sounds/fireworks.mp3");
    fireworksAudio.preload = "auto";
    fireworksAudio.volume = 0.65;
  }

  // Unlock audio playback after user interaction.
  await fireworksAudio.play();
  fireworksAudio.pause();
  fireworksAudio.currentTime = 0;
}

export function playFireworkSound() {
  if (!fireworksAudio) return;

  // Allow overlapping fireworks without cutting off
  // the previous explosion.
  const sound = fireworksAudio.cloneNode(true) as HTMLAudioElement;

  sound.volume = 0.65;
  sound.play().catch((error) => {
    console.warn("Firework audio playback failed:", error);
  });
}
