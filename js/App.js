import * as React from "https://esm.sh/react@18.3.1";
import { jsxs } from "https://esm.sh/react@18.3.1/jsx-runtime";
import { jsx } from "https://esm.sh/react@18.3.1/jsx-runtime";
import { todayLocal, dailyCode, hashString, randomItem, pickByProgress, shuffle } from "./lib/utils.js";
import { vocabWords, vocabTranslations, FALLBACK_TRANSLATIONS, toQuestion, loadVocabulary } from "./game/vocabulary.js";
import { LOCATIONS, MONSTER_COLORS, VICTORY_QUOTES, GAME_OVER_QUOTES, MODES } from "./data/content.js";
import { rankFromIdx, generateMonsterIcon, generateMonsterName, monsterGlow } from "./game/monsters.js";
import { speakKorean, setKoreanVoice, playSfx } from "./lib/audio.js";
import { useJson } from "./lib/useJson.js";
import { loadEmojiMap, generateEmojis } from "./lib/emoji.js";
import { PERIOD_META, PERIOD_THEMES } from "./data/content.js";
import { RANK_IMG, buildRankImg, MONSTER_POOL, RANK_FORMULA } from "./data/monsters.js";

/* ═══════════════════════════════════════════════════════════ */
/* ГЛАВНЫЙ КОМПОНЕНТ                                           */
/* ═══════════════════════════════════════════════════════════ */

function App() {
  const onGamePassed = async () => {
    try {
      const date = todayLocal();
      const code = await dailyCode(date);
      setDailyCodeState(code);
      if (navigator.clipboard) {
        navigator.clipboard.writeText(code).catch(() => {});
      }
    } catch (e) {
      console.error("Ошибка при получении кода:", e);
      setDailyCodeState("Ошибка получения кода");
    }
  };
  /* ─────────── СОСТОЯНИЯ ─────────── */
  let [screen, setScreen] = React.useState("onboard"),     // экран: onboard | playing | paused | victory | gameover
          [answerMode, setAnswerMode] = React.useState("choice"),      // режим: choice | input
          [level, setLevel] = React.useState(1),             // level
          [hp, setHp] = React.useState(100),           // hp
          [maxHp, setMaxHp] = React.useState(100),           // maxHp
          [xp, setXp] = React.useState(0),             // xp
          [xpMax, setXpMax] = React.useState(100),           // xpMax
          [kills, setKills] = React.useState(0),             // kills
          [correctCount, setCorrectCount] = React.useState(0),             // correct answers
          [wrongCount, setWrongCount] = React.useState(0),             // wrong answers
          [bossKills, setBossKills] = React.useState(0),             // bossKills
          [swordTier, setSwordTier] = React.useState(0),             // swordTier
          [combo, setCombo] = React.useState(0),             // combo
          [maxCombo, setMaxCombo] = React.useState(0),            // maxCombo
          [monster, setMonster] = React.useState(null),         // текущий монстр
          [answers, setAnswers] = React.useState([]),          // варианты ответа
          [inputText, setInputText] = React.useState(""),          // ввод текста
          [feedback, setFeedback] = React.useState(null),        // feedback: correct | wrong
          [shaking, setShaking] = React.useState(false),       // shake
          [slashing, setSlashing] = React.useState(false),       // slash
          [damageNumbers, setDamageNumbers] = React.useState([]),          // damage numbers
          [playerX, setPlayerX] = React.useState(20),          // playerX
          [monsterX, setMonsterX] = React.useState(130),         // monsterX
          [hanjaDict, setHanjaDict] = React.useState({}),
          [selectedLocation, setSelectedLocation] = React.useState(null),
          [fullDict, setFullDict] = React.useState({}),
          [voiceList, setVoiceList] = React.useState([]),
          [prevWord, setPrevWord] = React.useState(null),
          [wordStats, setWordStats] = React.useState({}),
          [dictLoaded, setDictLoaded] = React.useState(false),
          [shownEmojis, setShownEmojis] = React.useState([]),
          [gameMode, setGameMode] = React.useState("word"),
          [sentences, setSentences] = React.useState([]),
          [mapStep, setMapStep] = React.useState("modes"),
          [deathQuote, setDeathQuote] = React.useState("Очень жаль..."),
          [victoryQuote, setVictoryQuote] = React.useState("Ты прошел игру!"),
          [sentencesLoaded, setSentencesLoaded] = React.useState(false),
          [dailyCodeState, setDailyCodeState] = React.useState(""),
          [historicMap,      setHistoricMap]      = React.useState({}),
          [historicLoaded,   setHistoricLoaded]   = React.useState(false),
          [selectedPeriod,   setSelectedPeriod]   = React.useState(null),
          [attacking, setAttacking] = React.useState(false),       // attackAnim
          [questionStartedAt, setQuestionStartedAt] = React.useState(0),           // lastCorrectAt
          [learnedWords] = React.useState(() => new Set()), // set of learned words
          [musicMuted, setMusicMuted] = React.useState(() => localStorage.getItem("musicMuted") !== "1"),
          musicRef = React.useRef(null),
          monsterIdRef = React.useRef(0),                   // monster id counter
          damageIdRef = React.useRef(0),                   // damage id counter
          hintWordsRef = React.useRef(new Set()), // hints used
          /* ─────────── MEMO ─────────── */
          vocabulary = React.useMemo(() => {
            return vocabWords.map((F) => {
              let M = vocabTranslations[F] || FALLBACK_TRANSLATIONS[hashString(F) % FALLBACK_TRANSLATIONS.length];
              return { ko: F, ru: M, len: F.length };
            });
          }, [dictLoaded, selectedLocation]),

          currentLocation = React.useMemo(() => {
            const period = PERIOD_META[selectedLocation];
            if (period) {
              const theme = PERIOD_THEMES[selectedLocation] || {};
              return {
                id: selectedLocation,
                name: period.label,
                bgImage: theme.bgImage || period.bgImage || LOCATIONS[0].bgImage,
              };
            }
            return LOCATIONS.find(l => l.id === selectedLocation) || LOCATIONS[0];
          }, [selectedLocation]),

          monsterImgMap = React.useMemo(() => {
            const theme = PERIOD_THEMES[selectedLocation] || {};
            return theme.monsterBase
                ? buildRankImg(theme.monsterBase, theme.monsterExt || "svg")
                : RANK_IMG;
          }, [selectedLocation]),

          /* ─────────── ВЫБОР СЛОВА ─────────── */
          pickWord = (progress) => {
          const isSentence = gameMode === "sentence";
          // 25% шанс повторить слово с ошибкой
          if (Math.random() < 0.25) {
            const failed = (key) => wordStats[key]?.wrong > 0;
            const pool = isSentence ? sentences.filter(x => failed(x.target_word)) : vocabulary.filter(x => failed(x.ko));
            if (pool.length) return isSentence ? toQuestion(randomItem(pool)) : randomItem(pool);
          }
          return (isSentence && pickSentence(progress)) || pickByProgress(vocabulary, progress);
          },
          /* ─────────── ГЕНЕРАЦИЯ МОНСТРА ─────────── */
          createMonster = (P) => {
            let I = (P + 1) % 50 === 0,
                    F = !I && (P + 1) % 10 === 0,
                    M = pickWord(P);

            let rank = rankFromIdx(P);
            if (F) {
              rank = {
                weakest: "weak", weak: "lesser", lesser: "mid",
                mid: "greater", greater: "strong", strong: "elite",
                elite: "champion", champion: "champion"
              }[rank] || rank;
            }
            if (I) rank = "boss";
            const q = generateMonsterIcon(rank, monsterImgMap);
            const ie = generateMonsterName(rank);

            // Цвет: для боссов используем фиксированный, для остальных — по длине слова
            const de = I
                    ? "bg-red-900"
                    : MONSTER_COLORS[Math.min(Math.floor(M.len / 1.2), MONSTER_COLORS.length - 1)];

            let ze = 70 + level * 6 + (F ? 50 : 0) + (I ? 130 : 0),
                    H = 1;

            if (F) { H = 2; ze += 30; }
            if (I) { H = 5; }

            monsterIdRef.current++;

            return {
              id: monsterIdRef.current,
              word: M,
              hp: ze,
              maxHp: ze,
              emoji: q,
              name: ie,
              isBoss: I,
              isMiniBoss: F,
              requiredHits: H,
              hitsDone: 0,
              color: de
            };
          },

          pickSentence = (progress) => {
            if (!sentences.length) return null;
            // Предложения выбранной локации, если они есть
            const locWords = new Set(Object.keys(fullDict[selectedLocation] || {}));
            const filtered = sentences.filter(x => locWords.has(x.target_word));
            const picked = pickByProgress(filtered.length ? filtered : sentences, progress);
            return picked ? toQuestion(picked) : null;
            },
          /* ─────────── СТАТИСТИКА ─────────── */
          topWords = (dir = "easy", n = 3) => {
          const SPEED_CAP_MS = 10000;  // 10 сек = «очень медленно», speedScore = 0

          const arr = Object.entries(wordStats)
                  .map(([ko, s]) => {
                    const correct = s.correct || 0;
                    const wrong = s.wrong || 0;
                    const total = correct + wrong;
                    if (total < 1 ) return null;

                    const acc = correct / total;
                    if (acc <= 0 ) return null;
                    const avgTime = (s.totalTime || 0) / total;
                    // быстрее = лучше: 0 сек → 1.0, 10+ сек → 0.0
                    const speedScore = Math.max(0, 1 - avgTime / SPEED_CAP_MS);
                    // 50% точность + 50% скорость
                    const score = 0.5 * acc + 0.5 * speedScore;

                    return { ko, correct, wrong, total, acc, avgTime, score };
                  })
                  .filter(Boolean);

          arr.sort((a, b) =>
                  dir === "easy" ? b.score - a.score : a.score - b.score
          );

          return arr.slice(0, n);
        },

          /* ─────────── НОВОЕ СЛОВО ─────────── */
          pickNewWord = (P) => {
            if (gameMode === "sentence") {
              let w, i = 0;
              do { w = pickWord(kills); } while (w && w.ko === P.ko && ++i < 10);
              if (w) speakKorean(w.ko);
              setShownEmojis([]);
              if (monster) setPrevWord(monster.word);
              return w || P;
            }
            let w, i = 0;
            do {
              w = pickWord(kills);
            } while (w.ru === P.ru && ++i < 10);
            speakKorean(w.ko);
            setShownEmojis([]);
            if (monster) setPrevWord(monster.word);
            return w;
          },

          /* ─────────── ВАРИАНТЫ ОТВЕТА ─────────── */
          buildAnswers = (question) => {
          if (question.isSentence && Array.isArray(question.options)) return shuffle(question.options).map(o => o.text);
          const long = question.ko.endsWith("다") && question.ko.length >= 2 ? question.ko.slice(-2) : question.ko.slice(-1);
          const others = vocabulary.filter(x => x.ru !== question.ru);
          const picked = new Set([question.ru]);
          // сначала похожие по окончанию, потом любые
          for (const pool of [others.filter(x => x.ko.endsWith(long)), others.filter(x => x.ko.endsWith(question.ko.slice(-1))), others]) {
            for (const x of shuffle(pool)) { if (picked.size >= 4) break; picked.add(x.ru); }
          }
          return shuffle([...picked]);
          },
          /* ─────────── СПАВН МОНСТРА ─────────── */
          spawnMonster = (P) => {
            setMonsterX(130);
            setTimeout(() => setMonsterX(75), 500);
            let I = createMonster(P);
            if (monster) setPrevWord(monster.word);
            setMonster(I);
            setAnswers(buildAnswers(I.word));
            setQuestionStartedAt(performance.now());
            setInputText("");
            setFeedback(null);
            hintWordsRef.current.clear();
            speakKorean(I.word.ko);
          };

  /* ─────────── ЭФФЕКТЫ ─────────── */
  React.useEffect(() => {
    if (gameMode === "sentence" && answerMode !== "choice") setAnswerMode("choice");
  }, [gameMode, answerMode]);

  // Сброс эмодзи при смене монстра
  React.useEffect(() => {
    setShownEmojis([]);
  }, [monster?.id]);

  useJson("./korean_russian_detailed_map.json", setFullDict, setDictLoaded);
  useJson("./kor_sentences.json", setSentences, setSentencesLoaded);
  useJson("./hanja_explanations.json", setHanjaDict);
  useJson("./korean_tussian_historic_map.json", setHistoricMap, setHistoricLoaded);
  React.useEffect(() => { loadEmojiMap(); }, []);

  // Загрузка голосов
  React.useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => {
      const ko = window.speechSynthesis
              .getVoices()
              .filter((v) => v.lang.toLowerCase().startsWith("ko"))
              .reverse();
      setVoiceList(ko);
      if (ko.length > 0) setKoreanVoice(ko[0]);
    };
    load();
    window.speechSynthesis.onvoiceschanged = load;
  }, []);

  // Стартовый спавн монстра
  React.useEffect(() => {
    if (screen !== "playing") return;
    if (!monster) spawnMonster(kills);
  }, [screen]);

  // Клавиатура
  React.useEffect(() => {
    const P = (I) => {
      if (screen !== "playing" || !monster) return;
      if (I.key === "ArrowLeft" || I.key === "a" || I.key === "A")
        setPlayerX((F) => Math.max(5, F - 4));
      if (I.key === "ArrowRight" || I.key === "d" || I.key === "D")
        setPlayerX((F) => Math.min(45, F + 4));
      if (I.key === " ") I.preventDefault();
      if (answerMode === "choice") {
        const F = parseInt(I.key);
        if (!I.repeat && F >= 1 && F <= 4) {
          const M = answers[F - 1];
          if (M) handleAnswer(M);
        }
      }
      if (answerMode === "choice") {

        // e / у — эмодзи (en / ru layout)
        if (I.key === "e" || I.key === "E" || I.key === "у" || I.key === "У") {
          const key = monster.word.targetWord || monster.word.ko;
          setShownEmojis(generateEmojis(key));
          hintWordsRef.current.add(monster.word.ko);
        }

        // v / м — озвучка (не считается подсказкой!)
        if (I.key === "v" || I.key === "V" || I.key === "м" || I.key === "М") {
          speakKorean(monster.word.ko);
        }

        // i / ш — картинки Google/Naver
        if (I.key === "i" || I.key === "I" || I.key === "ш" || I.key === "Ш") {
          window.open(
                  "https://search.naver.com/search.naver?where=image&query=" + encodeURIComponent(monster.word.ko),
                  "_blank", "noopener,noreferrer"
          );
          hintWordsRef.current.add(monster.word.ko);
        }
      }
    };
    window.addEventListener("keydown", P);
    return () => window.removeEventListener("keydown", P);
  }, [screen, answers, answerMode, inputText, monster]);

  React.useEffect(() => {
    localStorage.setItem("musicMuted", musicMuted ? "1" : "0");
  }, [musicMuted]);

  React.useEffect(() => {
    const src = PERIOD_THEMES[selectedLocation]?.bgMusic;

    if (!src) {
      if (musicRef.current) {
        musicRef.current.pause();
        musicRef.current = null;
      }
      return;
    }

    if (!musicRef.current || musicRef.current.dataset.src !== src) {
      if (musicRef.current) musicRef.current.pause();
      const audio = new Audio(src);
      audio.loop = true;
      audio.volume = 0.4;
      audio.dataset.src = src;
      musicRef.current = audio;
    }

    const audio = musicRef.current;
    if (screen === "playing" && !musicMuted) {
      audio.play().catch(err =>
          console.warn("🎵 Autoplay blocked:", err.message)
      );
    } else {
      audio.pause();
    }
  }, [selectedLocation, screen, musicMuted]);

    // Play only during active gameplay; pause on pause / victory / gameover / menus
    const audio = musicRef.current;
    if (screen === "playing") {
      audio.play().catch(err =>
          console.warn("🎵 Autoplay blocked (will retry on next user gesture):", err.message)
      );
    } else {
      audio.pause();
    }
  }, [selectedLocation, screen, musicMuted]);

  let showDamage = (P, I, F = 70) => {
    damageIdRef.current++;
    const M = { id: damageIdRef.current, x: F, y: 50 + (Math.random() * 20 - 10), value: P, crit: I };
    setDamageNumbers((x) => [...x, M]);
    setTimeout(() => setDamageNumbers((x) => x.filter((q) => q.id !== M.id)), 900);
  };

  const handleModeSelect = (mode) => {
    if (!mode.available) return;
    if (mode.id === "history") {
      setMapStep("periods");          // ← new step
      return;
    }
    setGameMode(mode.id === "arena" ? "word" : "word");
    setMapStep("locations");
  };

  const sentenceByWord = React.useMemo(
      () => new Map([...sentences].reverse().map(x => [x.target_word, x])), [sentences]);

    const selectPeriod = (key) => {
    const periodData = historicMap[key];
    if (!periodData) return;
    loadVocabulary(periodData);
    setSelectedPeriod(key);
    setSelectedLocation(key); // фон по умолчанию
    setGameMode("word");      // history is word-only for now
    setMapStep("modes");
    restart();
  };

  const recordAnswer = (isCorrect) => {
    const key = monster.word.targetWord || monster.word.ko;
    const elapsed = performance.now() - questionStartedAt;
    setWordStats((stats) => {
      const prev = stats[key] || { correct: 0, wrong: 0, totalTime: 0 };
      return { ...stats, [key]: {
        correct: prev.correct + (isCorrect ? 1 : 0),
        wrong: prev.wrong + (isCorrect ? 0 : 1),
        totalTime: (prev.totalTime || 0) + elapsed,
      } };
    });
  };

  /* ─────────── ОТВЕТ ИГРОКА ─────────── */
  let handleAnswer = (P) => {
    if (!monster || feedback) return;

    const critTime = monster.word.isSentence ? 10 : 5;
    const M = (performance.now() - questionStartedAt) / 1000 < critTime;

    if (P.trim().toLowerCase() === monster.word.ru.trim().toLowerCase()) {
      /* ─── ВЕРНЫЙ ОТВЕТ ─── */
      let q = 22 + level * 4 + swordTier * 12 + combo * 2,
              ie = M ? q * 2 : q,
              de = monster.hp - ie;

      setFeedback("correct");
      recordAnswer(true);
      setAttacking(true);
      setSlashing(true);
      playSfx("slash");
      setTimeout(() => playSfx("correct"), 80);
      showDamage(`${M ? "CRIT! " : ""}-${Math.floor(ie)}`, M, monsterX);
      setCombo((ze) => {
        const H = ze + 1;
        setMaxCombo((Pe) => Math.max(Pe, H));
        return H;
      });
      learnedWords.add(monster.word.ko);

      setTimeout(() => {
        const killThreshold = monster.maxHp * 0.15;

        if (de <= killThreshold) {
          /* ─── МОНСТР УБИТ ─── */
          const baseXP = 25 + (monster.isBoss ? 80 : 0) + (monster.isMiniBoss ? 30 : 0) + (M ? 10 : 0);
          const hintedCount = Math.min(hintWordsRef.current.size, monster.requiredHits);
          const hintPenalty = hintedCount > 0
                  ? Math.max(0.5, 1 - 0.5 * (hintedCount / monster.requiredHits))
                  : 1;
          const ze = Math.floor(baseXP * hintPenalty);
          setXp((H) => {
            const Pe = H + ze;
            if (Pe >= xpMax) {
              setLevel((Le) => Le + 1);
              setMaxHp((Le) => Le + 12);
              setHp((Le) => Math.min(maxHp + 12, Le + 100));
              setXpMax((Le) => Le + Math.floor(Le * 0.25) + 40);
              playSfx("level");
              showDamage("LEVEL UP!", true, playerX);
              return Pe - xpMax;
            }
            return Pe;
          });

          setKills((H) => {
            const Pe = H + 1;
            if (monster.isBoss) setBossKills((Le) => Le + 1), setSwordTier((Le) => Math.min(2, Le + 1));
            if (Pe > 149) {
              setVictoryQuote(randomItem(VICTORY_QUOTES));
              setScreen("victory");
            } else {
              spawnMonster(Pe)
            }
            return Pe;
          });

          setCorrectCount((H) => H + 1);

          for (let H = 0; H < 6; H++) {
            setTimeout(
                    () => showDamage(["💥", "✨", "💫"][H % 3], false, monsterX + Math.random() * 10 - 5),
                    H * 60
            );
          }
        } else {
          /* ─── МОНСТР ВЫЖИЛ ─── */
          const nextWord = pickNewWord(monster.word);
          setMonster({ ...monster, hp: de, hitsDone: monster.hitsDone + 1, word: nextWord });
          setAnswers(buildAnswers(nextWord));
          setQuestionStartedAt(performance.now());
        }

        setAttacking(false);
        setSlashing(false);
        if (de > killThreshold) setFeedback(null);
      }, 260);

    } else {
      /* ─── НЕВЕРНЫЙ ОТВЕТ ─── */
      setFeedback("wrong");
      recordAnswer(false);
      setShaking(true);
      playSfx("wrong");
      playSfx("hit");
      setCombo(0);
      setWrongCount((ie) => ie + 1);

      let q = 10 + Math.floor(monster.word.len * 1.8) + (monster.isBoss ? 18 : 0) + (monster.isMiniBoss ? 8 : 0);

      setHp((ie) => {
        const de = ie - q;
        if (de <= 0) {
          setDeathQuote(randomItem(GAME_OVER_QUOTES));
          setScreen("gameover");
          return 0;
        }
        return de;
      });

      showDamage(`-${q}`, false, playerX);

      if (monster.isBoss || monster.isMiniBoss) setMonster({ ...monster, hitsDone: 0 });

      setTimeout(() => {
        setFeedback(null);
        setShaking(false);
        setAnswers(buildAnswers(monster.word));
        setQuestionStartedAt(performance.now());
        setInputText("");
      }, 650);
    }
  };

  /* ─────────── ОТПРАВКА ВВОДА ─────────── */
  let submitInput = () => {
    if (!monster || !inputText.trim()) return;
    handleAnswer(inputText.trim());
    setInputText("");
  };

  /* ─────────── РЕСТАРТ ─────────── */
  let restart = () => {
    setMonsterX(130);
    setLevel(1);
    setMaxHp(100);
    setHp(100);
    setXp(0);
    setXpMax(100);
    setKills(0);
    setCorrectCount(0);
    setWrongCount(0);
    setBossKills(0);
    setSwordTier(0);
    setCombo(0);
    setMaxCombo(0);
    setMonster(null);
    setPrevWord(null);
    setPlayerX(20);
    learnedWords.clear();
    setWordStats({});
    hintWordsRef.current.clear();
    setVictoryQuote("Ты прошел игру!");
    setDeathQuote("Очень жаль...");
    setScreen("playing");
  };

  /* ─────────── DERIVED ─────────── */
  let totalAnswers = correctCount + wrongCount,
          accuracy = totalAnswers ? Math.round((correctCount / totalAnswers) * 100) : 0,
          miniBossProgress = kills % 10,
          bossProgress = kills % 50;

  /* ─────────── РЕНДЕР ─────────── */
  return jsxs("div", {
    className: "min-h-screen w-full bg-black text-white flex flex-col items-center select-none font-d2 overflow-hidden",
    children: [

      /* Верхняя панель: логотип + HP + XP + пауза */
      jsxs("div", {
        className: "w-full max-w-[900px] px-3 md:px-6 py-3 flex flex-wrap gap-2 md:gap-3 items-center justify-between z-20",
        children: [
          jsxs("div", { className: "flex items-center gap-3", children: [
              jsx("div", { className: "text-[11px] md:text-xs leading-none tracking-widest opacity-70", children: "K-WORD SLAYER" }),
              jsxs("div", {
                className: "hidden md:flex items-center gap-2 text-[10px] px-2 py-1 rounded bg-white/10 border border-white/20",
                children: [
                  "LV ", level
                ]
              })
            ]}),
          jsxs("div", { className: "flex flex-1 md:flex-none gap-2 md:gap-3 items-center", children: [
              PERIOD_THEMES[selectedLocation]?.bgMusic && jsx("button", {
                onClick: () => setMusicMuted((m) => !m),
                title: musicMuted ? "Включить музыку" : "Выключить музыку",
                className: "ml-1 md:ml-2 px-3 py-1.5 rounded bg-white text-black text-xs font-bold hover:bg-zinc-200 pixel-btn",
                children: musicMuted ? "🔇" : "🔊",
              }),
              jsx("button", {
                onClick: () => setScreen((P) => P === "paused" ? "playing" : "paused"),
                className: "ml-1 md:ml-2 px-3 py-1.5 rounded bg-white text-black text-xs font-bold hover:bg-zinc-200 pixel-btn",
                children: "⏸",
              }),
            ]}),
        ]
      }),

      /* Сцена */
      jsxs("div", {
        className: `relative w-full max-w-[900px] mt-3 mx-3 md:mx-6 rounded-[18px] overflow-hidden border-[3px] border-zinc-800 bg-gradient-to-b ${shaking ? "animate-shake" : ""} shadow-[0_20px_80px_rgba(0,0,0,0.8)]`,
        style: { height: "min(56vh,520px)" },
        children: [
          jsxs("div", {
            className: "absolute inset-0 pointer-events-none",
            children: [
              jsxs("div", {
                className: "absolute inset-0 opacity-80",
                children: [
                  /* SVG-фон */
                  jsxs("div", {
                    className: "absolute inset-0 pointer-events-none select-none overflow-hidden",
                    style: {
                      height: "80%",
                      backgroundImage: currentLocation.bgImage ? `url("${currentLocation.bgImage}")` : "none",
                      backgroundSize: "auto 100%",
                      backgroundRepeat: "repeat-x",
                      animation: "bgScroll 12000s linear infinite",
                      animationPlayState: screen === "playing" ? "running" : "paused",
                    }
                  }),
                ]
              }),
              /* Земля */
              jsxs("div", {
                className: "absolute bottom-0 left-0 right-0 h-[20%] bg-gradient-to-t from-black via-zinc-900 to-zinc-800 border-white/10",
                children: [
                  jsx("div", { className: "absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.04)_50%,transparent_100%)] animate-[pulseGlow_2s_infinite]" }),
                  jsx("div", {
                    key: questionStartedAt || 0,
                    className: "absolute top-0 left-0 w-full h-[4px] bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500 shadow-[0_0_10px_rgba(34,211,238,0.6)]",
                    style: {
                      animation: `critTimer ${monster?.word?.isSentence ? 10 : 5}s linear forwards`,
 transformOrigin: "left",
                      animationPlayState: screen === "playing" ? "running" : "paused",
                    }
                  }),
                  /* Предыдущее слово */
                  prevWord && jsxs("div", {
                    className: "mt-1 px-2.5 py-1 rounded text-white/60 select-text flex flex-col gap-0.5",
                    children: prevWord.isSentence
                            ? [
                              // ── Строка 1: Предложение ──
                              jsxs("div", { className: "flex items-center gap-2 text-[14px] w-full min-w-0", children: [
                                  jsx("span", { className: "opacity-60 shrink-0", children: "⏮" }),
                                  jsx("span", { className: "font-kr shrink-0", children: prevWord.ko }),
                                  jsx("span", { className: "opacity-50 shrink-0", children: "—" }),
                                  jsx("span", {
                                    className: "flex-1 min-w-0",
                                    style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
                                    children: prevWord.ru
                                  })
                                ]}),

                              // ── Строка 2: Целевое слово ──
                              jsxs("div", { className: "flex items-center gap-2 text-[14px] opacity-70 pl-[14px] w-full min-w-0", children: [
                                  jsx("span", { className: "font-kr shrink-0", children: prevWord.targetWord }),
                                  jsx("span", { className: "opacity-50 shrink-0", children: "—" }),
                                  jsx("span", {
                                    className: "flex-1 min-w-0",
                                    style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
                                    children: vocabTranslations[prevWord.targetWord] || ""
                                  })
                                ]}),

                              // ── Строка 3: Объяснение ханча (если есть) ──
                              hanjaDict[prevWord.targetWord] && jsx("div", {
                                className: "mt-1 pl-[22px] text-[14px] leading-tight w-full min-w-0",
                                style: {
                                  color: "rgba(253, 230, 138, 0.7)",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis"
                                },
                                children: hanjaDict[prevWord.targetWord]
                              })
                            ]
                            : [
                              // ── Строка 1: Обычное слово ──
                              jsxs("div", { className: "flex items-center gap-2 text-[14px] w-full min-w-0", children: [
                                  jsx("span", { className: "opacity-60 shrink-0", children: "⏮" }),
                                  jsx("span", { className: "font-kr shrink-0", children: prevWord.ko }),
                                  jsx("span", { className: "opacity-50 shrink-0", children: "—" }),
                                  jsx("span", {
                                    className: "flex-1 min-w-0",
                                    style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
                                    children: prevWord.ru
                                  })
                                ]}),

                              // ── Строка 2: Объяснение ханча (если есть) ──
                              hanjaDict[prevWord.ko] && jsx("div", {
                                className: "mt-1 pl-[22px] text-[14px] leading-tight w-full min-w-0",
                                style: {
                                  color: "rgba(253, 230, 138, 0.7)",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis"
                                },
                                children: hanjaDict[prevWord.ko]
                              }),

                              // ── Строка 3: Предложение с этим словом (если есть) ──
                              (() => {
                                const s = sentenceByWord.get(prevWord.ko);
                                if (!s) return null;
                                return jsx("div", {
                                  className: "mt-3 pl-[22px] text-[14px] leading-tight text-white/40 italic font-kr w-full min-w-0",
                                  style: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
                                  children: s.sentence_ko
                                });
                              })()
                            ]
                  }),

                ]
              })
            ]
          }),

          /* Игрок */
          jsxs("div", {
            className: "absolute bottom-[20%] z-10 transition-all duration-200 ease-out",
            style: { left: `${playerX}%` },
            children: [
              jsxs("div", {
                className: `relative ${attacking ? "translate-x-4 scale-110" : ""} transition-transform duration-150`,
                children: [
                  jsxs("div", {
                    className: `relative animate-bob drop-shadow-[0_10px_15px_rgba(0,0,0,0.8)] ${attacking ? "scale-110" : ""}`,
                    style: { width: "90px", height: "130px" },
                    children: [
                      jsx("div", {
                        className: "absolute -inset-8 pointer-events-none animate-pulse",
                        style: {
                          background: "radial-gradient(circle, rgba(34,211,238,0.45) 0%, rgba(34,211,238,0) 70%)",
                        }
                      }),
                      jsxs("div", {
                        className: `relative animate-bob ${attacking ? "scale-110" : ""}`,
                        style: { width: "90px", height: "130px" },
                        children: [
                          jsx("img", {
                            src: "./pictures/hero.svg",
                            alt: "Hero",
                            className: "w-full h-full object-contain absolute -bottom-2",
                            // Комбинируем 3 тени: свечение ближнее, свечение дальнее, чёрная тень на землю
                            style: {
                              filter: "drop-shadow(0 0 6px rgba(255,255,255,0.6)) drop-shadow(0 0 15px rgba(34,211,238,0.6)) drop-shadow(0 10px 12px rgba(0,0,0,0.8))",
                            },
                            onError: (e) => {
                              e.target.style.display = 'none';
                              e.target.nextSibling.style.display = 'flex';
                            }
                          }),
                          jsx("div", {
                            style: { display: "none" },
                            className: "absolute -bottom-2 w-full h-full flex items-center justify-center text-[56px] md:text-[72px] leading-none",
                            children: "🧙‍♂️"
                          }),
                        ]
                      }),
                    ]
                  }),
                  // Shadow on the ground
                  jsx("div", { className: "absolute -bottom-1 left-1/2 -translate-x-1/2 w-16 h-3 bg-black/60 rounded-full blur-[3px]" }),
                  // Health bar above the player
                  jsx("div", {
                    className: "absolute left-1/2 -translate-x-1/2 w-[68px] h-[6px] bg-black border border-white/30 rounded overflow-hidden",
                    style: { top:"-1.5rem" },
                    children: jsx("div", { className: "h-full bg-green-400 transition-all duration-300", style: { width: `${hp / maxHp * 100}%` } })
                  }),
                  jsx("div", {
                    className: "absolute left-1/2 -translate-x-1/2 w-[68px] h-[6px] bg-black border border-white/30 rounded overflow-hidden",
                    style: { top:"-1.1rem" },
                    children: jsx("div", { className: "h-full bg-blue-400 transition-all duration-300", style: { width: `${xp / xpMax * 100}%` } })
                  })
                ]
              }),
              /* Эффект удара */
              slashing && jsxs("div", {
                className: "absolute top-1/2 left-[80%] -translate-y-1/2 pointer-events-none",
                children: [
                  jsx("div", {
                    className: "w-[120px] h-[6px] bg-gradient-to-r from-transparent via-white to-cyan-200 rounded-full blur-[0.5px]",
                    style: { animation: "slashAnim 0.28s ease-out forwards" }
                  }),
                  jsx("div", {
                    className: "w-[90px] h-[2px] mt-1 bg-gradient-to-r from-transparent via-yellow-200 to-white rounded-full",
                    style: { animation: "slashAnim 0.28s ease-out 0.06s forwards" }
                  })
                ]
              })
            ]
          }),

          /* Монстр */
          monster && jsx("div", {
 key: monster.id,
            className: "absolute bottom-[20%] z-10 transition-all duration-200",
            style: { left: `${monsterX}%`, transform: "translateX(-50%)" },
            children: jsxs("div", {
              className: `relative ${feedback === "correct" ? "-translate-x-8 scale-90 opacity-80" : ""} transition-all duration-300`,
              children: [
                jsx("div", { className: "absolute -bottom-1 left-1/2 -translate-x-1/2 w-20 h-4 bg-black/70 rounded-full blur-[4px]" }),
                jsx("div",  {
                  className: `text-[64px] md:text-[84px] leading-none animate-bob drop-shadow-[0_8px_20px_rgba(0,0,0,0.9)] ${monster.isBoss ? "scale-[1.15]" : ""}`,
                  style: { filter: monster.isBoss ? "drop-shadow(0 0 18px rgba(255,0,0,0.6))" : "" },
                  children: jsxs("div", {
                    className: "flex items-center justify-center",
                    style: { maxHeight: "130px", width: "90px" },
                    children: [
                      // 1. The Enemy Image
                      jsx("img", {
                        src: monster.emoji,
                        alt: monster.name,
                        style: {
                          filter: monsterGlow(monster),
                        },
                        className: "w-full h-full object-contain",
                        onError: (e) => {
                          e.target.style.display = 'none';
                          e.target.nextSibling.style.display = 'flex';
                        }
                      }),
                      // 2. The Fallback Emoji (Centered)
                      jsx("div", {
                        style: {
                          display: "none",
                          filter: monsterGlow(monster),
                        },
                        className: "w-full h-full flex items-center justify-center text-[64px] md:text-[84px] leading-none",
                        children: monster.fallbackEmoji || "👾"
                      })
                    ]
                  })
                }),
                jsxs("div", {
                  className: "absolute -top-[52px] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 min-w-[120px]",
                  children: [
                    jsxs("div", {
                      className: `font-tiny5 text-[11px] px-2.5 py-0.5 rounded-full border ${
                              monster.isBoss
                                      ? "bg-black/90 border-red-500/50 animate-text-boss"
                                      : monster.isMiniBoss
                                              ? "bg-black/90 border-orange-500/50 animate-text-mini"
                                              : "bg-black/80 border-white/20 animate-text-normal"
                      }`,
                      children: [
                        monster.name, " ",
                        monster.isBoss ? "BOSS" : monster.isMiniBoss ? "⚠️ МИНИ-БОСС" : "",
                        " Lv.", Math.floor(kills / 5) + 1
                      ]
                    }),
                    jsx("div", {
                      className: "w-[110px] md:w-[140px] h-[8px] bg-black border border-white/20 rounded-full overflow-hidden",
                      children: jsx("div", {
                        className: `h-full transition-all duration-300 ${monster.isBoss ? "bg-gradient-to-r from-red-600 to-orange-400" : "bg-gradient-to-r from-emerald-400 to-lime-400"}`,
                        style: { width: `${monster.hp / monster.maxHp * 100}%` }
                      })
                    })
                  ]
                }),
                feedback === "correct" && jsx("div", { className: "absolute inset-0 bg-white/40 rounded-full blur-xl animate-[pulseGlow_0.2s]" })
              ]
            })
          }),

          /* Всплывающие цифры урона */
          damageNumbers.map((P) =>
                  jsx("div", {
                    key: P.id,
                    className: "absolute z-20 font-black text-[18px] md:text-[24px] pointer-events-none select-none",
                    style: {
                      left: `${P.x}%`,
                      top: `${P.y}%`,
                      animation: "floatUp 0.9s ease-out forwards",
                      color: P.crit ? "#fde047" : "#fff",
                      textShadow: P.crit ? "0 0 10px #facc15, 0 2px 0 #000" : "0 2px 0 #000"
                    },
                    children: P.value
                  })
          ),

          /* Баннер босса */
          monster?.isBoss && monsterX <= 70 && jsxs("div", {
            className: "absolute top-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded bg-red-600 text-white font-black tracking-widest text-[12px] md:text-sm border-2 border-yellow-300 shadow-[0_0_20px_rgba(255,0,0,0.8)] animate-bob",
            children: ["☠️ BOSS FIGHT: ", monster.name]
          })
        ]
      }),

      /* Нижняя часть: боевая панель */
      jsxs("div", {
        className: "w-full max-w-[900px] mt-3 md:mt-4 pb-6",
        children: [
          jsxs("div", {
            className: "rounded-[16px] bg-zinc-900/90 backdrop-blur border border-zinc-700 shadow-[0_10px_40px_rgba(0,0,0,0.6)] overflow-hidden",
            children: [
              /* Двухколоночная панель: слово слева, ответы справа */
              jsxs("div", { className: "grid md:grid-cols-[1.1fr_0.9fr] gap-0", children: [

                  /* Левая: корейское слово + кнопки */
                  jsxs("div", {
                    className: "p-4 md:p-6 flex flex-col justify-center border-b md:border-b-0 md:border-r border-white/10",
                    children: [
                      jsxs("div", { className: "flex items-center gap-2 mb-2", children: [
                          jsx("div", { className: "text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30 text-emerald-300", children: "KO" }),
                          jsxs("div", {
                            className: "text-[10px] opacity-50",
                            children: ["МОНСТР ", kills + 1, "/150 • ", currentLocation.name]
                          })
                        ]}),

                      jsx("div", {
                        className: `font-kr tracking-tight text-white ${
                                monster?.word.isSentence
                                        ? "text-[32px] md:text-[42px] leading-[1.3] max-w-full break-words"
                                        : "text-[42px] md:text-[64px] leading-[0.95]"
                        } drop-shadow-[0_2px_0_#000,0_0_20px_rgba(255,255,255,0.15)]`,
                        children: monster?.word.ko || "로딩..."
                      }),

                      // for sentence mode, show target word + length hint
                      monster?.word.isSentence && jsxs("div", {
                        className: "mt-1 flex items-center gap-2 text-[26px] opacity-60",
                        children: [
                          jsx("span", { className: "font-kr", children: `[${monster.word.targetWord}]` })
                        ]
                      }),

                      /* Кнопки действий */
                      jsxs("div", { className: "mt-3 flex gap-2 items-center flex-wrap", children: [
                          monster && jsx("button", {
                            onClick: () => {
                              const key = monster.word.targetWord || monster.word.ko;
                              setShownEmojis(generateEmojis(key));
                              hintWordsRef.current.add(monster.word.ko);
                            },
                            className: "text-[12px] px-2.5 py-1 rounded bg-violet-500/20 border border-violet-400/30 text-violet-200 hover:bg-violet-500/30 transition cursor-pointer",
                            children: "✨ Эмодзи (E)"
                          }),
                          monster && jsx("button", {
                            onClick: () => speakKorean(monster.word.ko),
                            className: "text-[12px] px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 hover:bg-cyan-500/30 transition cursor-pointer inline-flex items-center gap-1",
                            title: "Прослушать произношение",
                            children: ["🔊 Озвучить (V)"]
                          }),
                          combo >= 3 && jsxs("div", {
                            className: "text-[12px] px-2.5 py-1 rounded bg-yellow-500/20 border border-yellow-400/30 text-yellow-200 animate-pulse",
                            children: ["КОМБО x", combo, " — урон +", combo * 2]
                          })
                        ]}),

                      /* Показанные эмодзи */
                      shownEmojis.length > 0 && jsxs("div", {
                        className: "mt-3 flex gap-3 items-center text-[32px] select-none",
                        children: shownEmojis.map((e, i) =>
                                jsx("span", {
                                  key: i,
                                  style: { animation: "bob 0.7s ease-out" },
                                  children: e
                                })
                        )
                      }),

                      /* Прогресс до Босса */
                      jsxs("div", {
                        className: "mt-4 h-[6px] w-full bg-zinc-800 rounded-full overflow-hidden flex",
                        children: [
                          jsx("div", {
                            className: "h-full transition-all duration-300 animate-pulse",
                            style: {
                              width: `${(bossProgress / 50) * 100}%`,
                              // Задаем градиент (красный -> фиолетовый -> красный) через inline-стиль
                              background: "linear-gradient(to right, #dc2626, #9333ea, #dc2626)",
                              // Задаем свечение
                              boxShadow: "0 0 15px rgba(239, 68, 68, 0.6)"
                            }
                          })
                        ]
                      })
                    ]
                  }),

                  /* Правая: ответы */
                  jsxs("div", { className: "p-3 bg-black/20", children: [

                      answerMode === "choice"
                              ? jsx("div", {
                                className: "grid grid-cols-1 sm:grid-cols-2 gap-2.5",
                                children: answers.map((P, I) =>
                                        jsxs("button", {
                                          key: P + I,
                                          onClick: () => handleAnswer(P),
                                          className: `group relative text-left px-4 py-3.5 rounded-[12px] bg-zinc-800 hover:bg-zinc-700 border-zinc-700 hover:border-white/40 transition-all pixel-btn
                              ${feedback === "correct" && P === monster?.word.ru ? "!bg-emerald-600 !border-emerald-300 !text-white" : ""}
                              ${feedback === "wrong" && P !== monster?.word.ru && answers.includes(P) ? "opacity-50" : ""}`,
                                          children: [
                                            jsxs("div", { className: "flex items-center gap-3", children: [
                                                jsx("div", {
                                                  className: "w-7 h-7 rounded-full flex items-center justify-center text-[18px] font-black group-hover:bg-white group-hover:text-black transition",
                                                  children: I + 1
                                                }),
                                                jsx("div", { className: "text-[18px] md:text-[18px] font-bold leading-tight",
                                                          style: {
                                                            maxWidth: "70%"
                                                          },
                                                          children: P })
                                              ]}),
                                          ]
                                        })
                                )
                              })
                              : jsxs("div", { className: "flex flex-col gap-3", children: [] }),

                      /* Feedback */
                      jsxs("div", { className: "mt-3 h-[28px] flex items-center", children: [
                          feedback === "correct" && jsxs("div", {
                            className: "text-emerald-300 font-black text-[13px] tracking-widest animate-bob",
                            children: ["✓ ПОПАДАНИЕ! +", 10 + (monster?.word.len || 0) * 4, " XP ", performance.now() - questionStartedAt < 5000 && "⚡ КРИТ x2!"]
                          }),
                          feedback === "wrong" && jsx("div", {
                            className: "text-red-300 font-black text-[13px] tracking-widest",
                            children: "✗ ПРОМАХ! МОНСТР АТАКУЕТ!"
                          })
                        ]}),

                      /* Мобильные кнопки */
                      jsxs("div", { className: "mt-3 flex md:hidden gap-2", children: [
                          jsx("button", { onTouchStart: () => setPlayerX((P) => Math.max(5, P - 6)), className: "flex-1 py-3 rounded-[12px] bg-zinc-800 border border-zinc-700 text-xs font-bold", children: "◀️" }),
                          jsx("button", { onTouchStart: () => setPlayerX((P) => Math.min(45, P + 6)), className: "flex-1 py-3 rounded-[12px] bg-zinc-800 border border-zinc-700 text-xs font-bold", children: "▶️" })
                        ]})
                    ]})
                ]})
            ]
          }),


        ]
      }),

      /* ═══════════ ONBOARD ═══════════ */
      screen === "onboard" && jsx("div", {
        className: "fixed inset-0 z-50 bg-black/90 backdrop-blur-[6px] flex items-center justify-center p-4",
        children: jsxs("div", {
          className: "w-full max-w-[560px] rounded-[20px] bg-gradient-to-b from-zinc-900 to-black border-2 border-zinc-700 p-6 md:p-8 shadow-[0_30px_120px_rgba(0,0,0,0.9)]",
          children: [
            jsx("div", { className: "text-[11px] tracking-[0.3em] opacity-50 mb-3", children: "VER 1.4.3" }),
            jsxs("div", {
              className: "font-kr text-[36px] md:text-[48px] leading-[0.9] mb-3",
              children: ["K-word slayer"]
            }),
            jsxs("div", {
              className: "text-[14px] md:text-[15px] leading-relaxed mb-5",
              children: [
                /* Советы внизу */
                jsxs("div", {
                  className: "mt-3 flex flex-wrap gap-2 text-[14px] justify-center md:justify-start",
                  children: [
                    jsx("span", { children: "⚡ Ответ <5 сек = крит x2 урон." }),
                    jsx("span", { children: "🏆 Каждые 10 слов мини-босс, каждые 50 — Босс локации" }),
                    jsx("span", { children: "💡 Подсказки (E/I) снижают опыт за монстра — чем больше, тем меньше XP (макс. −50%)." })
                  ]
                })
              ]
            }),
            jsxs("div", { className: "grid gap-3 mb-5", children: [
                jsx("button", {
                  onClick: () => { setAnswerMode("choice"); setScreen("map_select"); setGameMode("word"); },
                  className: "py-3.5 rounded-[12px] bg-white text-black font-black text-[14px] hover:bg-zinc-200",
                  children: "Выбор слова"
                }),
                jsx("button", {
                  onClick: () => {
                    setAnswerMode("choice"); setScreen("map_select");
                    sentencesLoaded && setGameMode("sentence")
                    },
                  disabled: !sentencesLoaded,
                  children: sentencesLoaded ? "Предложения" : "Загрузка…",
                  className: "py-3.5 rounded-[12px] bg-white text-black font-black text-[14px] hover:bg-zinc-200",
                })
              ]}),
            voiceList.length > 1 && jsx("select", {
              onChange: (e) => {
                const v = voiceList.find((x) => x.name === e.target.value);
                if (v) { setKoreanVoice(v); console.log("🎙️", v.name); }
              },
              className: "w-full mt-4 mb-2 px-3 py-2 rounded-[12px] bg-zinc-800 border border-zinc-700 text-[12px] text-white",
              children: voiceList.map((v) => jsx("option", { key: v.name, value: v.name, children: v.name + " (" + v.lang + ")" }))
            }),
            jsx("div", {
              className: "text-[11px] opacity-40 text-center",
              children: "Словарь слов встроен. Прогресс в этой сессии. Управление: 1-4 для выбора."
            })
          ]
        })
      }),
      screen === "map_select" && jsx("div", {
        className: "fixed inset-0 z-50 bg-black/90 backdrop-blur-[6px] flex items-center justify-center p-4",
        children: jsxs("div", {
          className: "",
          children: [
            mapStep === "modes" && jsxs("div", { className: "absolute inset-0", children: [
                jsxs("div", {
                  className: "absolute top-1/2 gap-3 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-row flex-wrap items-center justify-center gap-4 z-10",
                  children: MODES.filter(mode => mode.available).map(mode => {
                    return jsx("button", {
                      key: mode.id,
                      className: "flex flex-col items-center gap-2 group transition-all cursor-pointer",
                      onClick: () => {
                        if (mode.id === "history") {
                          setMapStep("periods");
                        } else {
                          setMapStep("categories")
                        }
                      },
                      children: [
                        jsx("span", {
                          style: {
                            display: "block",
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            backgroundColor: "#22d3ee",
                            boxShadow: "0 0 20px #22d3ee",
                            flexShrink: 0,
                          }
                        }),
                        // Название режима
                        jsx("span", {
                          className: "px-5 py-2 rounded-full bg-black/80 backdrop-blur text-[14px] md:text-[16px] font-bold tracking-wide whitespace-nowrap border text-white border-cyan-500/50 group-hover:border-cyan-400 group-hover:scale-105 transition-transform",
                          children: mode.name
                        })
                      ]
                    });
                  })
                }),

                jsx("button", {
                  onClick: () => setScreen("onboard"),
                  style: { position: "absolute", top: "16px", left: "16px" },
                  className: "z-20 px-3 py-1.5 rounded bg-black/70 border border-white/20 text-white/70 hover:text-white transition text-[12px] font-bold",
                  children: "← В МЕНЮ"
                })
              ]}),

            mapStep === "periods" && jsxs("div", {
              className: "w-full max-w-[900px] px-3 md:px-6 mt-4 z-20",
              children: [
                // Header (static)
                jsxs("div", { className: "flex items-center justify-between mb-3", children: [
                    jsxs("div", { className: "flex items-center gap-2", children: [
                        jsx("span", { className: "text-2xl", children: "⏳" }),
                        jsx("span", { className: "text-[22px] md:text-[24px] font-black", children: "Выбери эпоху" }),
                      ]}),
                    jsx("button", {
                      onClick: () => setMapStep("modes"),
                      className: "px-3 py-1.5 rounded bg-white/10 border border-white/20 text-xs hover:bg-zinc-700",
                      children: "← Назад"
                    }),
                  ]}),

                // Scroll container — plain block, no flex
                jsxs("div", {
                  style: {
                    maxHeight: "50vh",
                    overflowY: "scroll",
                    overflowX: "hidden",
                    WebkitOverflowScrolling: "touch",
                    scrollbarWidth: "thin",
                    scrollbarColor: "rgba(255,255,255,0.25) transparent",
                  },
                  className: "pr-1",
                  children: [
                    jsxs("div", {
                      className: "grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pb-2",
                      children: Object.entries(PERIOD_META)
                          .filter(([key]) => !!PERIOD_THEMES[key])
                          .map(([key, meta]) => {
                        const period = historicMap[key];
                        const wordCount = period ? Object.keys(period).length : 0;
                        return jsxs("button", {
                          key,
                          disabled: !historicLoaded || !period,
                          onClick: () => selectPeriod(key),
                          className: "text-left p-4 rounded-[14px] bg-white/5 border border-white/20 hover:bg-white/10 hover:border-white/40 transition disabled:opacity-40 disabled:cursor-not-allowed",
                          children: [
                            jsx("div", { className: "text-[28px] mb-1", children: meta.icon }),
                            jsx("div", { className: "text-[16px] font-bold text-white", children: meta.label }),
                            jsx("div", { className: "text-[12px] text-white/60 mb-2", children: meta.ko }),
                            jsx("div", { className: "text-[11px] text-white/40", children: meta.era }),
                            jsx("div", { className: "text-[11px] text-emerald-300 mt-2", children: `${wordCount} слов` }),
                          ]
                        });
                      })
                    }),
                  ]
                }),
              ]
            }),

            mapStep === "categories" && jsx("div", {
              className: "absolute inset-0 bg-black/90 backdrop-blur-md overflow-y-auto",
              children: jsxs("div", {
                className: "w-full flex flex-col items-center justify-center px-4 py-10",
                style: { minHeight: "100%" },
                children: jsxs("div", {
                  className: "w-full max-w-[600px] flex flex-col items-center gap-6",
                  children: [
                    // Заголовок
                    jsxs("div", { className: "text-center", children: [
                        jsx("div", { className: "text-[11px] tracking-[0.3em] opacity-50 mb-2", children: "АРЕНА" }),
                        jsx("div", { className: "font-d2 text-[28px] md:text-[36px] text-cyan-300 drop-shadow-[0_2px_0_#000]", children: "Выбери категорию" })
                      ]}),

                    // Сетка категорий
                    jsxs("div", { className: "grid grid-cols-2 sm:grid-cols-2 gap-3 w-full", children:
                              LOCATIONS.map(loc => {
                                const count = fullDict[loc.id] ? Object.keys(fullDict[loc.id]).length : 0;
                                const isDefault = loc.id === "podcast_location" || loc.id === "school_location";

                                return jsx("button", {
                                  key: loc.id,
                                  onClick: () => {
                                    const locDict = fullDict[loc.id];
                                    if (!locDict) return;
                                    loadVocabulary(locDict, true);

setSelectedLocation(loc.id);
                                    setMapStep("modes");
                                    restart();
                                  },
                                  disabled: count === 0,
                                  className: `py-3 px-4 ${isDefault ? "bg-white/40" : "" } rounded-[12px] border-2 transition text-left relative group ${
                                          count === 0
                                                  ? "bg-zinc-900/50 border-zinc-800 opacity-50 cursor-not-allowed"
                                                  : "bg-zinc-800/80 border-zinc-700 hover:bg-zinc-700 hover:border-cyan-500/50"
                                  }`,
                                  children: [
                                    jsx("div", { className: `font-tiny5 text-[13px] mb-1 leading-tight text-white`, children: loc.name }),
                                    jsx("div", { className: "text-[10px] opacity-50", children: count > 0 ? `${count} слов` : "Недоступно пока" })
                                  ]
                                });
                              })
                    }),

                    // Кнопка "Назад к карте"
                    jsx("button", {
                      onClick: () => setMapStep("modes"),
                      className: "mt-4 px-6 py-2.5 rounded-[12px] bg-zinc-800 border border-zinc-600 text-white/70 hover:text-white hover:bg-zinc-700 transition font-bold text-[12px]",
                      children: "← Назад к выбору режима"
                    })
                  ]
                })
              })
            }),
            // jsx("img", {
            //   src: MAP_IMG,
            //   className: "block max-h-[80vh] max-w-full w-auto h-auto opacity-80",
            //   alt: "Map"
            // }),
          ]
        })
      }),
      /* ═══════════ PAUSED ═══════════ */
      screen === "paused" && jsx("div", {
        className: "fixed inset-0 z-40 bg-black/70 backdrop-blur flex items-center justify-center p-4",
        children: jsxs("div", {
          className: "w-full max-w-[420px] rounded-[18px] bg-zinc-900 border border-zinc-700 p-6 text-center",
          children: [
            jsx("div", { className: "text-[28px] font-black mb-2", children: "⏸️ ПАУЗА" }),
            /* Панель-статистика */
            jsxs("div", {
              className: "mb-3 w-full px-3 md:px-6 flex gap-2 md:gap-3 text-[10px] md:text-xs flex-wrap",
              children: [
                jsxs("div", { className: "px-2.5 py-1 rounded-full bg-white/10 border border-white/15", children: ["🗡️ Убито: ", kills] }),
                jsxs("div", { className: "px-2.5 py-1 rounded-full bg-white/10 border border-white/15", children: ["🎯 Точность: ", accuracy, "%"] }),
                jsxs("div", { className: "px-2.5 py-1 rounded-full bg-white/10 border border-white/15", children: ["🔥 Комбо: ", combo, " ", combo > 2 ? "⚡" : ""] }),
                jsxs("div", { className: "px-2.5 py-1 rounded-full bg-white/10 border border-white/15", children: ["👹 До мини-босса: ", 10 - miniBossProgress, "/10"] }),
                jsxs("div", { className: "px-2.5 py-1 rounded-full bg-gradient-to-r from-red-900/50 to-purple-900/50 border border-red-500/30", children: ["🏰 До Босса: ", 50 - bossProgress, "/50"] }),
                jsxs("div", { className: "px-2.5 py-1 rounded-full bg-white/10 border border-white/15", children: ["🌍 ", currentLocation.name] })
              ]
            }),

            jsxs("div", { className: "grid grid-cols-2 gap-3", children: [
                jsx("button", { onClick: () => setScreen("playing"), className: "py-3 rounded-[12px] bg-white text-black font-black", children: "ПРОДОЛЖИТЬ" }),
                jsx("button", { onClick: restart, className: "py-3 rounded-[12px] bg-zinc-800 border border-zinc-600 font-bold", children: "РЕСТАРТ" })
              ]})
          ]
        })
      }),

      /* ═══════════ VICTORY ═══════════ */
      screen === "victory" && jsx("div", {
        className: "fixed inset-0 z-50 bg-black/90 backdrop-blur flex items-center justify-center p-4",
        children: jsxs("div", {
          className: "w-full max-w-[560px] rounded-[20px] bg-gradient-to-b from-yellow-900/30 via-zinc-900 to-black border-2 border-yellow-400/40 p-6 md:p-8 text-center shadow-[0_30px_120px_rgba(250,204,21,0.25)]",
          children: [
            jsx("div", { className: "text-[64px] mb-2 animate-bob", children: "👑" }),
            jsx("div", { className: "text-[11px] tracking-[0.4em] opacity-60 mb-2", children: "ФИНАЛЬНАЯ ПОБЕДА" }),
            jsx("div", {
              className: "font-kr text-[36px] md:text-[48px] leading-[0.95] mb-3 text-yellow-200 drop-shadow-[0_2px_0_#000,0_0_30px_rgba(250,204,21,0.4)]",
              children: "Пожиратель Миров пал!"
            }),
            jsx("div", {
              className: "text-[14px] md:text-[16px] text-yellow-300/90 italic mt-1 mb-5 px-4 leading-relaxed font-d2 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]",
              children: `"${victoryQuote}"`
            }),

            // ... остальной код (статистика) ...
            jsxs("div", { className: "grid grid-cols-3 gap-3 mb-5", children: [
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-yellow-400/20 p-3", children: [
                    jsx("div", { className: "text-[22px] font-black text-yellow-200", children: kills }),
                    jsx("div", { className: "text-[10px] opacity-60", children: "УБИТО СЛОВ" })
                  ]}),
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-yellow-400/20 p-3", children: [
                    jsx("div", { className: "text-[22px] font-black text-yellow-200", children: [accuracy, "%"] }),
                    jsx("div", { className: "text-[10px] opacity-60", children: "ТОЧНОСТЬ" })
                  ]}),
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-yellow-400/20 p-3", children: [
                    jsx("div", { className: "text-[22px] font-black text-yellow-200", children: learnedWords.size }),
                    jsx("div", { className: "text-[10px] opacity-60", children: "ВЫУЧЕНО" })
                  ]})
              ]}),
            jsxs("div", { className: "grid grid-cols-2 gap-3 mb-6", children: [
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-white/10 p-3 text-left", children: [
                    jsx("div", { className: "text-[10px] opacity-60", children: "УРОВЕНЬ • МАКС КОМБО" }),
                    jsxs("div", { className: "text-[13px] mt-1 font-bold", children: ["Lv.", level, " • x", maxCombo] })
                  ]}),
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-white/10 p-3 text-left", children: [
                    jsx("div", { className: "text-[10px] opacity-60", children: "ФИНАЛЬНЫЙ КЛИНОК" }),
                    jsxs("div", { className: "text-[13px] mt-1 font-bold", children: ["⚔️ ", ["Меч", "Огненный Клинок", "Лазерный Клинок"][swordTier]] })
                  ]})
              ]}),
            jsx("button", {
              onClick: onGamePassed,
              className: "px-5 py-3.5 rounded-[12px] bg-zinc-800 border border-zinc-600 font-bold text-[14px]",
              children: "🔓"
            }),

            jsx("div", {
              className: "text-[14px] md:text-[16px] text-yellow-300/90 italic mt-1 mb-5 px-4 leading-relaxed font-d2 drop-shadow-[0_0_8px_rgba(250,204,21,0.5)]",
              children: dailyCodeState
            }),
          ]
        })
      }),

      /* ═══════════ GAMEOVER ═══════════ */
      screen === "gameover" && jsx("div", {
        className: "fixed inset-0 z-40 bg-black/85 backdrop-blur flex items-center justify-center p-4",
        children: jsxs("div", {
          className: "w-full max-w-[520px] rounded-[20px] bg-gradient-to-b from-red-950/40 to-black border-2 border-red-900/50 p-6 md:p-7",
          children: [

            jsxs("div", { className: "text-center", children: [
                jsx("div", { className: "text-[56px] mb-2", children: "💀" }),
                jsx("div", { className: "text-[32px] font-black tracking-tight text-red-500 drop-shadow-[0_2px_0_#000]", children: `"${deathQuote}"` })
              ]}),

            jsxs("div", { className: "mt-6 grid grid-cols-3 gap-3", children: [
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-white/10 p-3 text-center", children: [
                    jsx("div", { className: "text-[22px] font-black", children: kills }),
                    jsx("div", { className: "text-[10px] opacity-60", children: "УБИТО СЛОВ" })
                  ]}),
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-white/10 p-3 text-center", children: [
                    jsxs("div", { className: "text-[22px] font-black", children: [accuracy, "%"] }),
                    jsx("div", { className: "text-[10px] opacity-60", children: "ТОЧНОСТЬ" })
                  ]}),
                jsxs("div", { className: "rounded-[12px] bg-white/5 border border-white/10 p-3 text-center", children: [
                    jsx("div", { className: "text-[22px] font-black", children: bossKills }),
                    jsx("div", { className: "text-[10px] opacity-60", children: "БОССОВ" })
                  ]})
              ]}),

            jsxs("div", { className: "mt-3 grid gap-3", children: [

                /* Лёгкие слова */
                jsxs("div", {
                  className: "rounded-[12px] bg-emerald-500/10 border border-emerald-400/30 p-3",
                  children: [
                    jsx("div", { className: "text-[10px] uppercase tracking-widest text-emerald-300 mb-2", children: "Легко дались" }),
                    topWords("easy", 5).length === 0
                            ? jsx("div", { className: "text-[11px] opacity-40", children: "—" })
                            : topWords("easy", 5).map((word) =>
                                    jsxs("div", {
                                      key: word.ko,
                                      className: "flex justify-between items-baseline gap-2 mb-1 text-[11px]",
                                      children: [
                                        jsx("span", { className: "truncate flex-1", children: word.ko }),
                                        jsx("span", { className: "font-bold text-emerald-300 shrink-0", children: word.correct + "/" + word.total })
                                      ]
                                    })
                            )
                  ]
                })
              ]}),

            jsxs("div", { className: "mt-6 flex gap-3", children: [
                jsx("button", {
                  onClick: restart,
                  className: "flex-1 py-3.5 rounded-[12px] bg-white/10 border border-zinc-600 font-bold  text-[14px]",
                  children: "🔄 РЕСТАРТ — В БОЙ!"
                }),
                jsx("button", {
                  onClick: () => setScreen("onboard"),
                  className: "px-5 py-3.5 rounded-[12px] bg-zinc-800 border border-zinc-600 font-bold text-[14px]",
                  children: "МЕНЮ"
                })
              ]}),
          ]
        })
      })
    ]
  });
}

export { App };
