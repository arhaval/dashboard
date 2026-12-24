/**
 * "Sen kur" serisinin soruları. Yeni soru buraya bir satırdır; `id` bir kez
 * kullanıldıktan sonra değişmez (kullanılan soru bir daha önerilmez).
 *
 * Soruda bilgi iddiası olmaz (tarih, skor, "en çok" gibi): yanlış çıkarsa hesap
 * güven kaybeder. Yalnız takipçinin cevaplayacağı şey sorulur.
 */

export type QuestionGroup = 'kur' | 'sec' | 'anlat';

export interface XQuestion {
  id: string;
  group: QuestionGroup;
  title: string;
  text: string;
  /** Tweet'in yanına ne konur. */
  visual: string;
  /** Yalnız yıl sonunda (15 Aralık – 10 Ocak) sorulur. */
  yearEnd?: boolean;
}

export const X_QUESTIONS: XQuestion[] = [
  // Kadro kurma
  { id: 'turk-besli', group: 'kur', title: 'Türk beşlini kur', text: 'Türk oyunculardan 5 kişilik kadronu kur.\n\nTek şart: her takımdan en fazla 2 oyuncu.', visual: '8-10 Türk oyuncunun fotoğrafı, tek görselde' },
  { id: 'butce-15', group: 'kur', title: '15 dolarla kadro kur', text: '15 doların var, 5 oyuncu seçiyorsun.\n\nKadronu yaz, en iyisini seçelim. 👇', visual: '5\'ten 1\'e dolar yazılı oyuncu tablosu, her satırda 4-5 oyuncu' },
  { id: 'bir-turk-dort-yabanci', group: 'kur', title: '1 Türk + 4 yabancı', text: '1 Türk oyuncu + 4 yabancı oyuncu.\n\nMajor kazanacak kadroyu kur.', visual: 'Ortada boş 5 oyuncu silüeti' },
  { id: 'eski-yeni', group: 'kur', title: 'Eski ve yeni kuşak bir arada', text: 'Eski kuşaktan 2, yeni kuşaktan 3 Türk oyuncu seç.\n\nBu kadro bugün ne yapardı?', visual: 'Solda eski, sağda yeni kuşaktan oyuncular' },
  { id: 'kaptan-sec', group: 'kur', title: 'Kaptanı sen seç', text: 'Kadro hazır, tek eksik kaptan.\n\nMaç içi lider olarak kimi alırdın?', visual: '4 oyuncu fotoğrafı + soru işaretli 5. kutu' },
  { id: 'awp-sec', group: 'kur', title: 'AWP kimde olsun', text: 'Final haritası, 12-12.\n\nAWP\'yi hangi Türk oyuncuya verirsin?', visual: 'AWP görseli ya da AWP\'li bir oyuncu karesi' },
  { id: 'clutch-1v2', group: 'kur', title: '1v2\'de kime güvenirsin', text: '1v2 kaldın, bomba kurulu.\n\nTakımında kimin hayatta kalmasını isterdin?', visual: '1v2 anından bir ekran görüntüsü' },
  { id: 'koc-sec', group: 'kur', title: 'Bir koç seç', text: 'Türk takımlarından birine koç atıyorsun.\n\nHangi takım, hangi koç?', visual: 'Türk takımlarının logoları yan yana' },
  { id: 'tek-transfer', group: 'kur', title: 'Tek transfer hakkın var', text: 'Aurora\'nın yönetimi sende ve tek transfer hakkın var.\n\nKimi alırdın, kimin yerine?', visual: 'Aurora kadrosu, bir kutu boş' },
  { id: 'ef-tek-transfer', group: 'kur', title: 'Eternal Fire için tek transfer', text: 'Eternal Fire\'ın yönetimi sende ve tek transfer hakkın var.\n\nKimi alırdın, kimin yerine?', visual: 'Eternal Fire kadrosu, bir kutu boş' },
  // Seçim
  { id: 'hangi-harita-sil', group: 'sec', title: 'Bir haritayı sil', text: 'Havuzdan bir haritayı sonsuza kadar silebiliyorsun.\n\nHangisi gider?', visual: '7 haritanın küçük görselleri' },
  { id: 'hangi-harita-don', group: 'sec', title: 'Hangi harita geri dönsün', text: 'Eski haritalardan birini havuza geri getiriyorsun.\n\nHangisi?', visual: '4 eski harita görseli' },
  { id: 'tek-silah', group: 'sec', title: 'Tek silahla oyna', text: 'Bundan sonra tek bir silahla oynayacaksın.\n\nAK, M4, AWP yok. Hangisini seçerdin?', visual: '6-8 silahlık seçim tablosu' },
  { id: 'major-mu-dort-kupa-mi', group: 'sec', title: '1 Major mu, 4 kupa mı', text: 'Bir Türk takımı için hangisini seçerdin?\n\nA) 1 Major\nB) 4 büyük turnuva kupası', visual: 'Major kupası ile 4 kupa karşı karşıya' },
  { id: 'erken-kalk', group: 'sec', title: 'Maç için kaçta kalkarsın', text: 'Türk takımının finali sabah 05.00\'te.\n\nKalkar mısın, uyumadan mı beklersin?', visual: 'Gece yayın izlenen bir masa karesi' },
  { id: 'bicak-sec', group: 'sec', title: 'Bıçağını seç', text: 'Bedava bir bıçak alıyorsun ama satamıyorsun.\n\nHangisi?', visual: '6 bıçaklı seçim tablosu' },
  { id: 'cs-surum', group: 'sec', title: 'Hangi CS', text: 'Bir günlüğüne eski bir CS\'e dönebiliyorsun.\n\n1.6 mı, Source mu, GO mu?', visual: 'Üç oyunun menü ekranı yan yana' },
  { id: 'format-sec', group: 'sec', title: 'BO1 mi BO3 mü', text: 'Sürpriz mi istersin, hak edenin kazanmasını mı?\n\nBO1 mi, BO3 mü?', visual: 'BO1 – BO3 karşılaştırma görseli' },
  { id: 'silah-duzelt', group: 'sec', title: 'Valve\'den tek istek', text: 'Valve\'den CS2 için yalnız bir şey isteyebiliyorsun.\n\nNe istersin?', visual: 'CS2 logosu ve boş bir istek kutusu' },
  { id: 'para-biriktir', group: 'sec', title: 'Eco mu force mu', text: 'Skor 11-12, takımda ortalama 2.400 dolar var.\n\nForce mu, eco mu?', visual: 'Satın alma ekranı' },
  // Anlatma
  { id: 'cs-baslama', group: 'anlat', title: 'CS\'e nasıl başladın', text: 'CS\'e ilk nerede başladın?\n\nİnternet kafe diyenler elini kaldırsın. ✋', visual: 'İnternet kafe karesi' },
  { id: 'ilk-izlenen-mac', group: 'anlat', title: 'İlk izlediğin maç', text: 'Seni CS izleyicisi yapan maç hangisiydi?', visual: 'Eski bir Türk takımı maçından kare' },
  { id: 'unutulmaz-an', group: 'anlat', title: 'Unutamadığın Türk CS anı', text: 'Türk CS tarihinden unutamadığın tek anı yaz.\n\nEn çok beğenilenlerin görüntüsünü bulup paylaşacağız.', visual: 'Türk oyuncuların sevinç karelerinden kolaj' },
  { id: 'en-uzun-gece', group: 'anlat', title: 'En uzun oynadığın gün', text: 'Bir günde en fazla kaç saat CS oynadın?\n\nDürüst cevap istiyoruz.', visual: 'Steam oynama süresi ekranı' },
  { id: 'steam-saat', group: 'anlat', title: 'Kaç saatin var', text: 'CS\'te kaç saatin var ve hâlâ yapamadığın şey ne?', visual: 'Steam profilindeki saat satırı' },
  { id: 'en-kotu-kayip', group: 'anlat', title: 'En çok üzen mağlubiyet', text: 'Seni en çok üzen Türk takımı mağlubiyeti hangisiydi?', visual: 'Maç sonu üzgün bir takım karesi' },
  { id: 'underrated', group: 'anlat', title: 'Hakkı yenen oyuncu', text: 'Hak ettiği ilgiyi görmeyen Türk oyuncu kim?\n\nTek isim yaz.', visual: 'Üzerinde soru işareti olan oyuncu silüeti' },
  { id: 'takim-arkadas', group: 'anlat', title: 'Ranked\'da tek cümle', text: 'Takım arkadaşından duymak istemediğin tek cümle?', visual: 'Oyun içi skor tablosu' },
  { id: 'genc-yetenek', group: 'anlat', title: 'Sıradaki yıldız', text: 'Üç yıl sonra dünyanın konuşacağı genç Türk oyuncu kim olur?', visual: 'Genç Türk oyuncularından 4 fotoğraf' },
  { id: 'major-soz', group: 'anlat', title: 'Major gelirse ne yaparsın', text: 'Bir Türk takımı Major kazanırsa ne yapacaksın?\n\nBuraya yaz, günü gelince hatırlatırız. 📌', visual: 'Major kupası' },
  // Yıl sonu
  { id: 'yilin-turk-oyuncusu', group: 'sec', yearEnd: true, title: 'Yılın Türk oyuncusu', text: 'Bu yılın en iyi Türk oyuncusu kimdi?\n\nTek isim, tek sebep.', visual: '4 Türk oyuncunun fotoğrafı yan yana' },
  { id: 'yilin-hayal-kirikligi', group: 'anlat', yearEnd: true, title: 'Yılın hayal kırıklığı', text: 'CS\'te bu yılın en büyük hayal kırıklığı neydi?', visual: 'Yıldan 3-4 karelik kolaj' },
  { id: 'yilin-ani', group: 'anlat', yearEnd: true, title: 'Yılın anı', text: 'Bu yılı tek bir anla anlatsan hangisi olurdu?\n\nCevapları yılın son günü derleyeceğiz.', visual: 'Yılın maçlarından 4 kare' },
  { id: 'gelecek-yil-hedef', group: 'kur', yearEnd: true, title: 'Gelecek yıl tahmini', text: 'Gelecek yıl hangi Türk takımı kupa kaldırır?\n\nTahminini yaz, yıl sonunda bakacağız. 📌', visual: 'Türk takımlarının logoları yan yana' },
  { id: 'yilin-transferi', group: 'sec', yearEnd: true, title: 'Yılın transferi', text: 'Bu yılın en iyi transferi hangisiydi?', visual: 'İki transfer karesi yan yana' },
];
