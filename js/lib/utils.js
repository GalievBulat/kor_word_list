const shuffle = (list) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Чем дальше игрок, тем дальше по списку выбираем
const pickByProgress = (list, progress, spread = 0.2) => {
  const center = Math.min(1 - spread, spread + progress / 150);
  const f = center + (Math.random() - 0.5) * 2 * spread;
  return list[Math.max(0, Math.min(list.length - 1, Math.floor(f * list.length)))];
};

const randomItem = (arr) =>
        arr[Math.floor(Math.random() * arr.length)];

const SECRET = "correct-horse-battery-staple";

async function dailyCode(dateStr) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey(
          "raw", enc.encode(SECRET),
          { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(dateStr));
  const hex = [...new Uint8Array(sig).slice(0, 8)]
          .map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return hex.match(/.{4}/g).join("-");
}

// Возвращает сегодняшнюю дату в формате YYYY-MM-DD
const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};



function hashString(e) {
  let n = 0;
  for (let t = 0; t < e.length; t++) n = (n * 31 + e.charCodeAt(t)) | 0;
  return Math.abs(n);
}

export { shuffle, pickByProgress, randomItem, SECRET, dailyCode, todayLocal, hashString };
