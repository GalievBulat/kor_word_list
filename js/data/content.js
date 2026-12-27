const LOCATIONS = [
              {
                name: "Площадь Застывших Часов",
                id: "time_location",
                bgImage: "./pictures/locations/clocks_location.svg"
              },
              {
                name: "Застава Последнего Следа",
                id: "police_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Переулок Выбитых Окон",
                id: "town_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Базар Алхимика",
                id: "market_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Лазарет Шрамов",
                id: "hospital_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Кузница Поступков",
                id: "workshop_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Станция Мёртвых Путей",
                id: "train_station_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Чертог Истлевших Страстей",
                id: "palace_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Палата Семи Печатей",
                id: "city_hall_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Архив Забытых Имён",
                id: "library_location",
                bgImage: "./pictures/locations/library_location.svg"
              },
              {
                name: "Гильдия Тёмных Договоров",
                id: "office_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Гавань Утопленников",
                id: "port_location",
                bgImage: "./pictures/locations/temple_background.svg"
              },
              {
                name: "Чертог Глашатаев",
                id: "podcast_location",
                bgImage: "./pictures/locations/podcast_location.svg"
              },
              {
                name: "Школа боли",
                id: "school_location",
                bgImage: "./pictures/locations/school_location.svg"
              }
            ];

const PERIOD_THEMES = {
    victorian_uk_location: {
        monsterBase: "./pictures/enemies/victorian",
        monsterExt:  "png",
        bgImage:     "./pictures/locations/victorian.png",
        bgMusic:     "./audio/victorian.mp3",
    },
    ussr_location: {
        monsterBase: "./pictures/enemies/ussr",
        monsterExt:  "png",
        bgImage:     "./pictures/locations/ussr.png",
        bgMusic:     "./audio/ussr.mp3",
    },
    korea_location: {
        monsterBase: "./pictures/enemies/default",
        monsterExt:  "svg",
        bgImage:     "./pictures/locations/temple_background.svg",
        bgMusic:     "./audio/korea.mp3",
    },
    russia_location: {
        monsterBase: "./pictures/enemies/russia",
        monsterExt:  "png",
        bgImage:     "./pictures/locations/russia.png",
        bgMusic:     "./audio/russia.mp3",
    },
};

const MONSTER_COLORS = ["bg-emerald-400", "bg-zinc-700", "bg-orange-600", "bg-stone-400", "bg-violet-600", "bg-red-600", "bg-lime-700"];

const MODES = [
  { id: "arena", name: "Арена", available: true },
  { id: "history", name: "Машина времени", available: true },
  { id: "crypt", name: "Склеп", available: false },
  { id: "lazarus", name: "Лазарет Шрамов", available: false },
  { id: "twin_words", name: "Двойные Слова", available: false },
  { id: "grammar", name: "Грамматика", available: false }
];

const GAME_OVER_QUOTES = [
  "Твоя кровь окропит эти земли. Ты будешь забыт.",
  "Ты останешься гнить в этой грязи со своими отсталыми идеями.",
  "Возвращайся в свинарник, там твое место.",
  "Ты будешь немедленно отправлен обратно в ту деревню, из которой приполз.",
  "Твой мозг сгнил задолго до того, как я вырвал твое сердце.",
  "Ты даже не смог прочитать слово из трех букв. Жалкое зрелище.",
  "Ты позоришь своих предков. И свою свинью.",
  "Мне даже не пришлось напрягаться, чтобы раздавить такую букашку.",
  "Мои псы уже точат клыки на твои кости.",
  "Черви в этой земле сегодня будут пировать.",
  "Ты пахнешь страхом, потом и навозом. Омерзительно.",
  "Еще одна бесполезная туша для моей кормушки.",
  "Я скормлю твои останки тем, кто хотя бы умеет сражаться.",
  "Ты думал, что твое жалкое знание спасет тебя? Смешно.",
  "Убирайся с моих глаз, пока я не решил стереть в порошок и твою память.",
  "Ты не воин. Ты просто мясо, которое умеет ходить.",
  "Слабость — это твоя единственная врожденная черта."
];

const VICTORY_QUOTES = [
  "Свет знаний разогнал вековую тьму. Наконец-то эти земли обрели покой.",
  "Я пришел не убивать, а освобождать. Твои мучения наконец-то закончились.",
  "Даже падшие заслуживают тишины. Пусть твоя бесконечная ночь сменится вечным сном.",
  "Тьма отступила. Я дарю тебе прощение и освобождение от этого проклятия.",
  "Твоя империя пала, но из её руин взойдёт новая жизнь. Без боли и страданий.",
  "Пепел твоих злодеяний станет удобрением для нового, светлого мира.",
  "Души, что ты поглотил, теперь свободны. Ты больше не причинишь никому вреда.",
  "Битва окончена. Сложи оружие, и пусть в этих землях воцарится долгожданная гармония.",
  "Насилие порождает лишь насилие. Но сегодня я положил конец этому порочному кругу.",
  "Ты был великим врагом. Но даже величайшее зло достойно смерти.",
  "Свет всегда побеждает тьму, если в сердце есть вера. Этот мир спасён.",
  "Спи спокойно. Твой кошмар наяву закончился, и я прослежу, чтобы он не вернулся.",
  "Кровь больше не прольётся. Своими знаниями ты помог мне спасти этот мир от самого себя."
];

/* ═══ REPLACE the PERIOD_META block with this ═══ */
const PERIOD_META = {
  medieval_location:     { label: "Высокое Средневековье", ko: "중세",     icon: "🏰", era: "X–XV вв.",       desc: "HIGH MIDDLE AGES" },
  reformation_location:  { label: "Реформация",            ko: "종교개혁", icon: "📜", era: "XVI–XVII вв.",   desc: "REFORMATION" },
  absolutism_location:   { label: "Абсолютизм",            ko: "절대왕정", icon: "👑", era: "XVII–XVIII вв.", desc: "ABSOLUTISM" },
  victorian_uk_location: { label: "Викторианская Британия",ko: "빅토리아", icon: "🎩", era: "XIX в.",         desc: "VICTORIAN ERA" },
  france_location:       { label: "Франция",               ko: "프랑스",   icon: "🗼", era: "1910–1920",      desc: "France" },
  sweden_location:       { label: "Швеция",                ko: "스웨덴",   icon: "❄️", era: "1920–1930",      desc: "Sweden" },
  ussr_location:         { label: "СССР",                  ko: "소련",     icon: "☭",  era: "1930–1940",      desc: "USSR INDUST." },
  germany_location:      { label: "Германия",              ko: "독일",     icon: "⚙️", era: "1940–1950",      desc: "Germany" },
  uk_location:           { label: "Великобритания",        ko: "영국",     icon: "🇬🇧", era: "1950–1960",      desc: "UK" },
  korea_location:        { label: "Корея",                 ko: "한국",     icon: "🇰🇷", era: "1960–1980",      desc: "KOREA" },
  usa_location:          { label: "США",                   ko: "미국",     icon: "🇺🇸", era: "1980–1990",      desc: "USA" },
  russia_location:       { label: "Россия",                ko: "러시아",   icon: "🇷🇺", era: "1990–2010",      desc: "Russia" },
  china_location:        { label: "Китай",                 ko: "중국",     icon: "🇨🇳", era: "2010–н.в.",      desc: "China" },
};

export { LOCATIONS, MONSTER_COLORS, MODES, GAME_OVER_QUOTES, VICTORY_QUOTES,
    PERIOD_META, PERIOD_THEMES };