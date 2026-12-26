const audio = (id) => new URL(`../assets/audio/${id}.wav`, import.meta.url).href;

// tone   = nada kamus
// spoken = nada yang diucapkan setelah tone sandhi (dipakai untuk penilaian)
const single = (id, h, p, tone, meaning, file) => ({
  id, meaning, audio: audio(file), syllables: [{ h, p, tone, spoken: tone, spokenPinyin: p }],
});
const pair = (id, meaning, syllables, note) => ({
  id, meaning, note,
  syllables: syllables.map(([h, p, tone, spoken = tone, spokenPinyin = p]) => ({ h, p, tone, spoken, spokenPinyin })),
});

// Audio kata tunggal: rekaman penutur asli MCAE-Monosyllable (penutur 2, validation).
export const ITEMS = [
  single('ma1', '妈', 'mā', 1, 'Ibu', '201058'),
  single('shu1', '书', 'shū', 1, 'Buku', '201319'),
  single('mao1', '猫', 'māo', 1, 'Kucing', '201065'),
  single('cha2', '茶', 'chá', 2, 'Teh', '202297'),
  single('ren2', '人', 'rén', 2, 'Orang', '202342'),
  single('yu2', '鱼', 'yú', 2, 'Ikan', '202006'),
  single('ma3', '马', 'mǎ', 3, 'Kuda', '203058'),
  single('shui3', '水', 'shuǐ', 3, 'Air', '203322'),
  single('gou3', '狗', 'gǒu', 3, 'Anjing', '203185'),
  single('ba4', '爸', 'bà', 4, 'Ayah', '204025'),
  single('da4', '大', 'dà', 4, 'Besar', '204086'),
  single('ma4', '骂', 'mà', 4, 'Memarahi', '204058'),
  pair('nihao', 'Halo', [['你', 'nǐ', 3, 2, 'ní'], ['好', 'hǎo', 3]],
    ['Tone sandhi:', 'dua nada 3 berurutan, yang pertama dibaca nada 2. Diucapkan', 'ní hǎo.']),
  pair('zaijian', 'Sampai jumpa', [['再', 'zài', 4], ['见', 'jiàn', 4]]),
  pair('laoshi', 'Guru', [['老', 'lǎo', 3], ['师', 'shī', 1]]),
  pair('zhongguo', 'Tiongkok', [['中', 'zhōng', 1], ['国', 'guó', 2]]),
];

const MAIN_DECK = ['ma1', 'shui3', 'nihao', 'cha2', 'zaijian', 'da4', 'laoshi', 'ren2', 'zhongguo', 'mao1'];
const byId = new Map(ITEMS.map((item) => [item.id, item]));

export const buildDeck = (tone) =>
  tone
    ? ITEMS.filter((item) => item.syllables.length === 1 && item.syllables[0].tone === tone)
    : MAIN_DECK.map((id) => byId.get(id));

// Latihan mendengar: enam suku kata, masing-masing punya keempat nada, dari dua penutur dataset.
const LISTENING = {
  mao: ['māo', 'máo', 'mǎo', 'mào'],
  qing: ['qīng', 'qíng', 'qǐng', 'qìng'],
  fei: ['fēi', 'féi', 'fěi', 'fèi'],
  ji: ['jī', 'jí', 'jǐ', 'jì'],
  tong: ['tōng', 'tóng', 'tǒng', 'tòng'],
  xiang: ['xiāng', 'xiáng', 'xiǎng', 'xiàng'],
};
const LISTENING_LENGTH = 10;

const shuffle = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export function listeningDeck() {
  const clips = Object.entries(LISTENING).flatMap(([base, pinyin]) =>
    [1, 2].flatMap((speaker) => [1, 2, 3, 4].map((tone) => ({ base, pinyin, speaker, tone }))));
  return shuffle(clips).slice(0, LISTENING_LENGTH);
}
export const listeningClip = ({ base, speaker }, tone) => audio(`dengar/${base}${tone}-${speaker}`);

export const HAN_NUMBERS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
export const TONES = {
  1: { han: '一声', pinyin: 'yī shēng', mark: 'ā', path: 'M3 7 H21', how: 'datar dan tinggi. Tahan suara sama rata sampai selesai.' },
  2: { han: '二声', pinyin: 'èr shēng', mark: 'á', path: 'M3 18 L21 6', how: 'naik dari tengah ke tinggi, seperti saat bertanya “Apa?”.' },
  3: { han: '三声', pinyin: 'sān shēng', mark: 'ǎ', path: 'M3 9 Q10 22 21 6', how: 'turun sampai rendah, tahan sebentar, baru naik sedikit.' },
  4: { han: '四声', pinyin: 'sì shēng', mark: 'à', path: 'M3 5 L21 19', how: 'turun cepat dan tegas dari tinggi ke rendah.' },
};

// Hanzi umum dengan bunyi sama di nada 1-4, untuk menunjukkan akibat salah nada. null: tidak ada yang umum.
const TWINS = {
  ma: ['妈 ibu', '麻 rami', '马 kuda', '骂 memarahi'],
  shu: ['书 buku', '熟 matang', '鼠 tikus', '树 pohon'],
  mao: ['猫 kucing', '毛 bulu', null, '帽 topi'],
  cha: ['插 menancapkan', '茶 teh', null, '差 kurang'],
  ren: [null, '人 orang', '忍 menahan', '认 mengenali'],
  yu: [null, '鱼 ikan', '雨 hujan', '玉 giok'],
  shui: [null, '谁 siapa', '水 air', '睡 tidur'],
  gou: ['沟 parit', null, '狗 anjing', '够 cukup'],
  ba: ['八 delapan', '拔 mencabut', '把 memegang', '爸 ayah'],
  da: ['搭 menumpang', '答 menjawab', '打 memukul', '大 besar'],
  ni: [null, '泥 lumpur', '你 kamu', '腻 bosan'],
  hao: [null, '毫 bulu halus', '好 baik', '号 nomor'],
  zai: ['灾 bencana', null, '宰 menyembelih', '再 lagi'],
  jian: ['尖 runcing', null, '剪 menggunting', '见 bertemu'],
  lao: ['捞 menciduk', '劳 bekerja', '老 tua', '涝 banjir'],
  shi: ['师 guru', '十 sepuluh', '使 menggunakan', '是 adalah'],
  zhong: ['中 tengah', null, '种 jenis', '重 berat'],
  guo: ['锅 wajan', '国 negara', '果 buah', '过 melewati'],
  wo: ['窝 sarang', null, '我 saya', '握 menggenggam'],
  xiang: ['香 harum', '详 rinci', '想 ingin', '向 menuju'],
  mai: [null, '埋 mengubur', '买 membeli', '卖 menjual'],
  ka: ['咖 kopi', null, '卡 kartu', null],
  fei: ['飞 terbang', '肥 gemuk', '匪 bandit', '费 biaya'],
};
const MARKS = ['', '\u0304', '\u0301', '\u030c', '\u0300'];
const ANY_MARK = /[\u0304\u0301\u030c\u0300]/;

/** Suku kata yang sama dengan nada lain: { pinyin, h, meaning }; h null bila tidak ada hanzi umum. */
export function toneTwin(syllable, tone) {
  const plain = syllable.p.normalize('NFD');
  const pinyin = plain.replace(ANY_MARK, MARKS[tone]).normalize('NFC');
  const [h = null, ...words] = TWINS[plain.replace(ANY_MARK, '').normalize('NFC')]?.[tone - 1]?.split(' ') ?? [];
  return { pinyin, h: tone === syllable.tone ? syllable.h : h, meaning: words.join(' ') };
}

const HEARD = {
  1: 'Suara Anda terdengar datar',
  2: 'Suara Anda langsung naik',
  3: 'Suara Anda turun lalu naik',
  4: 'Suara Anda langsung turun',
};

export const toneTip = (expected, predicted) =>
  `Nada ${expected} ${TONES[expected].how}` +
  (HEARD[predicted] && predicted !== expected ? ` ${HEARD[predicted]}, jadi terdengar seperti nada ${predicted}.` : '');

// ---- Data contoh sesuai Figma. Selalu ditampilkan dengan label "Contoh". ----
export const SAMPLE_SCORE = {
  item: byId.get('nihao'),
  result: {
    score: 85,
    syllables: [
      { expected: 2, predicted: 2, correct: true },
      { expected: 3, predicted: 2, correct: false },
    ],
  },
  spokenTones: [2, 2],
};

export const SAMPLE_SENTENCE = {
  text: '我想买咖啡',
  meaning: 'Saya ingin membeli kopi',
  syllables: [
    { h: '我', p: 'wǒ', tone: 3, spoken: 2, spokenPinyin: 'wó' },
    { h: '想', p: 'xiǎng', tone: 3, spoken: 2, spokenPinyin: 'xiáng' },
    { h: '买', p: 'mǎi', tone: 3, spoken: 3, spokenPinyin: 'mǎi' },
    { h: '咖', p: 'kā', tone: 1, spoken: 1, spokenPinyin: 'kā' },
    { h: '啡', p: 'fēi', tone: 1, spoken: 1, spokenPinyin: 'fēi' },
  ],
  result: {
    score: 91,
    syllables: [
      { expected: 2, predicted: 2, correct: true },
      { expected: 2, predicted: 4, correct: false },
      { expected: 3, predicted: 3, correct: true },
      { expected: 1, predicted: 1, correct: true },
      { expected: 1, predicted: 1, correct: true },
    ],
  },
};

export const SAMPLE_STATS = {
  accuracy: 76, total: 340, streak: 7,
  matrix: [[92, 3, 1, 4], [4, 70, 22, 4], [3, 31, 55, 11], [6, 2, 4, 88]],
  history: [
    { text: '你好', pinyin: 'ní hǎo', when: 'Hari ini', mode: 'Mode Soal', score: 85 },
    { text: '我想买咖啡', pinyin: 'wó xiáng mǎi kāfēi', when: 'Hari ini', mode: 'Mode Bebas', score: 91 },
    { text: '再见', pinyin: 'zàijiàn', when: 'Kemarin', mode: 'Mode Soal', score: 100 },
  ],
};
