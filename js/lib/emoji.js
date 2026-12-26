/* ─── Эмодзи ─── */
let EMOJI_MAP = {};

// will be populated after fetch

async function loadEmojiMap() {
  try {
    const res = await fetch(
            "./korean_emoji_map.json"
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    EMOJI_MAP = await res.json();
    console.log("Emoji map loaded:", Object.keys(EMOJI_MAP).length, "entries");
  } catch (e) {
    console.error("❌ Failed to load emoji map:", e);
    EMOJI_MAP = {};
  }
}

const generateEmojis = (ko, maxCount = 5) => {
  const val = EMOJI_MAP[ko];
  if (Array.isArray(val)) return val.slice(0, maxCount);
  if (typeof val === "string" && val) return [val];
  return ["?"];
};

export { EMOJI_MAP, loadEmojiMap, generateEmojis };
