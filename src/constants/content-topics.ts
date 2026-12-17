/**
 * "Ne tutuyor?" konu sözlüğü: içerikler bu konulara göre gruplanır.
 *
 * Terimler sadeleştirilmiş yazılır (küçük harf, Türkçe harfsiz: "guncelleme").
 * Eşleşme kelime başındandır ("aurora" → "Aurora'nın"); 4 harf ve kısası
 * kelimenin tamamı olmalıdır ("fut" futbolu yakalamaz). Yeni konu bir satırdır;
 * kullanılmış `key` değiştirilmez.
 */

export type TopicGroup = 'oyuncu' | 'takim' | 'turnuva' | 'tema';

export interface ContentTopic {
  key: string;
  label: string;
  group: TopicGroup;
  terms: readonly string[];
}

export const TOPIC_GROUP_LABELS: Record<TopicGroup, string> = {
  oyuncu: 'Oyuncu',
  takim: 'Takım',
  turnuva: 'Turnuva',
  tema: 'Tema',
};

export const CONTENT_TOPICS: readonly ContentTopic[] = [
  { key: 'xantares', label: 'XANTARES', group: 'oyuncu', terms: ['xantares'] },
  { key: 'woxic', label: 'woxic', group: 'oyuncu', terms: ['woxic'] },
  { key: 'imorr', label: 'imoRR', group: 'oyuncu', terms: ['imorr'] },
  { key: 'wicadia', label: 'Wicadia', group: 'oyuncu', terms: ['wicadia'] },
  { key: 'maj3r', label: 'MAJ3R', group: 'oyuncu', terms: ['maj3r'] },
  { key: 'calyx', label: 'Calyx', group: 'oyuncu', terms: ['calyx'] },

  { key: 'aurora', label: 'Aurora', group: 'takim', terms: ['aurora'] },
  { key: 'eternal-fire', label: 'Eternal Fire', group: 'takim', terms: ['eternal fire', 'eternalfire'] },
  { key: 'fut', label: 'FUT', group: 'takim', terms: ['fut', 'futesports'] },
  { key: 'bbl', label: 'BBL', group: 'takim', terms: ['bbl'] },
  { key: 'navi', label: 'NAVI', group: 'takim', terms: ['navi', 'natus vincere'] },
  { key: 'vitality', label: 'Vitality', group: 'takim', terms: ['vitality'] },

  { key: 'major', label: 'Major', group: 'turnuva', terms: ['major'] },
  { key: 'iem', label: 'IEM', group: 'turnuva', terms: ['iem'] },
  { key: 'blast', label: 'BLAST', group: 'turnuva', terms: ['blast'] },
  { key: 'pgl', label: 'PGL', group: 'turnuva', terms: ['pgl'] },
  { key: 'pro-league', label: 'ESL Pro League', group: 'turnuva', terms: ['pro league', 'epl'] },
  { key: 'starladder', label: 'StarLadder', group: 'turnuva', terms: ['starladder', 'starseries'] },
  { key: 'ewc', label: 'Esports World Cup', group: 'turnuva', terms: ['world cup', 'ewc'] },

  { key: 'nostalji', label: 'Nostalji / CS tarihi', group: 'tema', terms: ['nostalji', 'bir zamanlar', 'eskiden', 'tarihi', 'efsane', 'gaming paradise', 'yil once'] },
  { key: 'ya-olsaydi', label: '"Ya olsaydı?"', group: 'tema', terms: ['olsaydi', 'gerceklesmeyen'] },
  { key: 'transfer', label: 'Transfer / kadro', group: 'tema', terms: ['transfer', 'kadroya', 'kadrosuna', 'ayrildi', 'imzaladi'] },
  { key: 'guncelleme', label: 'Oyun güncellemesi', group: 'tema', terms: ['guncelleme', 'valve', 'patch'] },
  { key: 'istatistik', label: 'İstatistik / rating', group: 'tema', terms: ['istatistik', 'rating', 'hltv'] },
  { key: 'para', label: 'Para / kazanç', group: 'tema', terms: ['kazanc', 'maas', 'odul', 'vergi'] },
];
