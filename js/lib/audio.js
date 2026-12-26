const setKoreanVoice = (voice) => { koreanVoice = voice; };

let audioContext = null;

const getAudioContext = () => {
              if (!audioContext) {
                try {
                  audioContext = new (window.AudioContext || window.webkitAudioContext)();
                } catch {}
              }
              return audioContext;
};

const playTone = (P, I, F, M = 0.2) => {
              let x = getAudioContext();
              if (!x) return;
              if (x.state === "suspended") x.resume();

              let q = x.createOscillator(),
                      ie = x.createGain();
              q.type = I;
              q.frequency.value = P;
              ie.gain.setValueAtTime(0.0001, x.currentTime);
              ie.gain.exponentialRampToValueAtTime(M, x.currentTime + 0.01);
              ie.gain.exponentialRampToValueAtTime(0.0001, x.currentTime + F);
              q.connect(ie);
              ie.connect(x.destination);
              q.start();
              q.stop(x.currentTime + F);
};

const playSfx = (P) => {
              if (P === "correct") {
                playTone(880, "sine", 0.15, 0.25);
                setTimeout(() => playTone(1320, "sine", 0.2, 0.25), 80);
              }
              if (P === "wrong") playTone(180, "sawtooth", 0.3, 0.2);
              if (P === "slash") {
                playTone(600, "square", 0.08, 0.15);
                setTimeout(() => playTone(1200, "square", 0.07, 0.12), 30);
              }
              if (P === "hit") playTone(90, "triangle", 0.25, 0.3);
              if (P === "level") {
                playTone(440, "sine", 0.2, 0.2);
                setTimeout(() => playTone(660, "sine", 0.2, 0.2), 120);
                setTimeout(() => playTone(880, "sine", 0.4, 0.25), 240);
              }
              if (P === "boss") {
                playTone(110, "sawtooth", 0.6, 0.3);
                setTimeout(() => playTone(55, "sawtooth", 0.8, 0.3), 200);
              }
            };

/* ─── TTS ─── */
let koreanVoice = null;

const speakKorean = (text) => {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (!text) return;

  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "ko-KR";
  utterance.rate = 0.9;
  utterance.pitch = 1;

  if (koreanVoice) utterance.voice = koreanVoice;
  if (synth.speaking || synth.pending) synth.cancel();
  synth.speak(utterance);
};

export { setKoreanVoice, audioContext, getAudioContext, playTone, playSfx, koreanVoice, speakKorean };
