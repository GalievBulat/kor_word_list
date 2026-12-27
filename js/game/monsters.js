import { RANK_IMG, MONSTER_POOL, RANK_FORMULA } from "../data/monsters.js";
import { randomItem } from "../lib/utils.js";

const monsterGlow = ({ isBoss, isMiniBoss }) => {
  if (isBoss) return "drop-shadow(0 0 6px rgba(239,68,68,0.9)) drop-shadow(0 0 18px rgba(239,68,68,0.5))";
  if (isMiniBoss) return "drop-shadow(0 0 6px rgba(249,115,22,0.9)) drop-shadow(0 0 18px rgba(249,115,22,0.5))";
  return "drop-shadow(rgba(255, 255, 255, 0.7) 0px 0px 6px) drop-shadow(rgba(255, 0, 72, 0.4) 0px 0px 15px)";
};

const generateMonsterIcon = (rank = "weakest", imgMap = RANK_IMG) => {
  const icons = imgMap[rank] || imgMap.weakest;
  return randomItem(icons);
};

const generateMonsterName = (rank = "weakest") => {
  const pool = MONSTER_POOL[rank] || MONSTER_POOL.weakest;
  const base = randomItem(pool.names);
  const modifier = pool.mods.length ? randomItem(pool.mods) : "";
  const title = pool.titles.length ? randomItem(pool.titles) : "";
  const formula = RANK_FORMULA[rank] || "base";

  switch (formula) {
    case "base":
      return base;
    case "mod_base":
      return modifier ? `${modifier} ${base}` : base;
    case "mod_base_title":
    default:
      if (modifier && title) return `${modifier} ${base}, ${title}`;
      if (modifier) return `${modifier} ${base}`;
      if (title) return `${base}, ${title}`;
      return base;
  }
};

const rankFromIdx = (P) => {
  if (P < 9) return "weakest";
  if (P < 29) return "weak";
  if (P < 49) return "lesser";
  if (P < 69) return "mid";
  if (P < 99) return "greater";
  if (P < 129) return "strong";
  if (P < 149) return "elite";
  return "champion";
};

export { monsterGlow, generateMonsterIcon, generateMonsterName, rankFromIdx };
