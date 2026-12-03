export interface Language {
  /** Short code; also the email address prefix (code@terjuma.com). */
  code: string;
  /** English name, used in the prompts and the language picker. */
  name: string;
  /** Name in the language itself. */
  native: string;
  /** BCP 47 tag for the page's lang attribute and date formatting. */
  locale: string;
  rtl?: boolean;
  /** Text shown on the shared page. */
  ui: {
    keyPoints: string;
    full: string;
    readFull: string;
    original: string;
    disclaimer: string;
    truncated: string;
    fallbackTitle: string;
    notFoundTitle: string;
    notFoundBody: string;
  };
}

const L = (
  code: string, name: string, native: string, locale: string, rtl: boolean,
  keyPoints: string, full: string, readFull: string, original: string, disclaimer: string,
  truncated: string, fallbackTitle: string, notFoundTitle: string, notFoundBody: string,
): Language => ({
  code, name, native, locale, rtl,
  ui: { keyPoints, full, readFull, original, disclaimer, truncated, fallbackTitle, notFoundTitle, notFoundBody },
});

export const LANGUAGES: Language[] = [
  L("tr", "Turkish", "Türkçe", "tr-TR", false, "Önemli Noktalar", "Tam Çeviri", "Tam çeviriyi oku", "Yazının aslı",
    "Bu çeviri yapay zekâ ile hazırlanmıştır; hata içerebilir.", "(Metin çok uzun olduğu için çeviri burada kesildi.)",
    "Çeviri", "Çeviri bulunamadı", "Bu bağlantı yanlış olabilir ya da çeviri silinmiş olabilir."),
  L("en", "English", "English", "en-GB", false, "Key Points", "Full Translation", "Read the full translation", "Original text",
    "This translation was produced by AI and may contain errors.", "(The translation was cut off here because the text is very long.)",
    "Translation", "Translation not found", "This link may be wrong, or the translation may have been deleted."),
  L("ar", "Arabic", "العربية", "ar", true, "أهم النقاط", "الترجمة الكاملة", "اقرأ الترجمة الكاملة", "النص الأصلي",
    "أُعدّت هذه الترجمة بالذكاء الاصطناعي وقد تحتوي على أخطاء.", "(توقفت الترجمة هنا لأن النص طويل جدًا.)",
    "ترجمة", "الترجمة غير موجودة", "قد يكون الرابط غير صحيح أو أن الترجمة حُذفت."),
  L("fa", "Persian", "فارسی", "fa-IR", true, "نکات مهم", "ترجمهٔ کامل", "خواندن ترجمهٔ کامل", "متن اصلی",
    "این ترجمه با هوش مصنوعی تهیه شده و ممکن است خطا داشته باشد.", "(چون متن بسیار طولانی است، ترجمه در اینجا قطع شده است.)",
    "ترجمه", "ترجمه پیدا نشد", "ممکن است پیوند نادرست باشد یا ترجمه حذف شده باشد."),
  L("ur", "Urdu", "اردو", "ur-PK", true, "اہم نکات", "مکمل ترجمہ", "مکمل ترجمہ پڑھیں", "اصل متن",
    "یہ ترجمہ مصنوعی ذہانت سے تیار کیا گیا ہے اور اس میں غلطیاں ہو سکتی ہیں۔", "(متن بہت طویل ہونے کی وجہ سے ترجمہ یہاں ختم ہو گیا ہے۔)",
    "ترجمہ", "ترجمہ نہیں ملا", "ممکن ہے لنک غلط ہو یا ترجمہ حذف کر دیا گیا ہو۔"),
  L("es", "Spanish", "Español", "es", false, "Puntos clave", "Traducción completa", "Leer la traducción completa", "Texto original",
    "Esta traducción fue realizada por inteligencia artificial y puede contener errores.", "(La traducción se interrumpe aquí porque el texto es muy largo.)",
    "Traducción", "Traducción no encontrada", "Es posible que el enlace sea incorrecto o que la traducción se haya eliminado."),
  L("pt", "Portuguese", "Português", "pt", false, "Pontos principais", "Tradução completa", "Ler a tradução completa", "Texto original",
    "Esta tradução foi feita por IA e pode conter erros.", "(A tradução foi interrompida aqui porque o texto é muito longo.)",
    "Tradução", "Tradução não encontrada", "O link pode estar incorreto ou a tradução pode ter sido excluída."),
  L("fr", "French", "Français", "fr", false, "Points clés", "Traduction complète", "Lire la traduction complète", "Texte original",
    "Cette traduction a été réalisée par une IA et peut contenir des erreurs.", "(La traduction s'arrête ici, car le texte est très long.)",
    "Traduction", "Traduction introuvable", "Ce lien est peut-être incorrect, ou la traduction a été supprimée."),
  L("de", "German", "Deutsch", "de", false, "Das Wichtigste", "Vollständige Übersetzung", "Vollständige Übersetzung lesen", "Originaltext",
    "Diese Übersetzung wurde von einer KI erstellt und kann Fehler enthalten.", "(Die Übersetzung endet hier, weil der Text sehr lang ist.)",
    "Übersetzung", "Übersetzung nicht gefunden", "Der Link ist möglicherweise falsch, oder die Übersetzung wurde gelöscht."),
  L("it", "Italian", "Italiano", "it", false, "Punti chiave", "Traduzione completa", "Leggi la traduzione completa", "Testo originale",
    "Questa traduzione è stata realizzata da un'IA e può contenere errori.", "(La traduzione si interrompe qui perché il testo è molto lungo.)",
    "Traduzione", "Traduzione non trovata", "Il link potrebbe essere errato oppure la traduzione è stata eliminata."),
  L("ru", "Russian", "Русский", "ru", false, "Главное", "Полный перевод", "Читать полный перевод", "Оригинал",
    "Этот перевод выполнен искусственным интеллектом и может содержать ошибки.", "(Перевод обрывается здесь, потому что текст очень длинный.)",
    "Перевод", "Перевод не найден", "Возможно, ссылка неверна или перевод был удалён."),
  L("uk", "Ukrainian", "Українська", "uk", false, "Головне", "Повний переклад", "Читати повний переклад", "Оригінал",
    "Цей переклад виконано штучним інтелектом, він може містити помилки.", "(Переклад обривається тут, бо текст дуже довгий.)",
    "Переклад", "Переклад не знайдено", "Можливо, посилання неправильне або переклад було видалено."),
  L("pl", "Polish", "Polski", "pl", false, "Najważniejsze punkty", "Pełne tłumaczenie", "Przeczytaj pełne tłumaczenie", "Tekst oryginalny",
    "To tłumaczenie zostało wykonane przez AI i może zawierać błędy.", "(Tłumaczenie urywa się w tym miejscu, ponieważ tekst jest bardzo długi.)",
    "Tłumaczenie", "Nie znaleziono tłumaczenia", "Link może być błędny albo tłumaczenie zostało usunięte."),
  L("hi", "Hindi", "हिन्दी", "hi-IN", false, "मुख्य बातें", "पूरा अनुवाद", "पूरा अनुवाद पढ़ें", "मूल पाठ",
    "यह अनुवाद एआई द्वारा तैयार किया गया है और इसमें त्रुटियाँ हो सकती हैं।", "(पाठ बहुत लंबा होने के कारण अनुवाद यहाँ समाप्त हो गया है।)",
    "अनुवाद", "अनुवाद नहीं मिला", "हो सकता है लिंक गलत हो या अनुवाद हटा दिया गया हो।"),
  L("zh", "Chinese (Simplified)", "简体中文", "zh-CN", false, "要点", "完整译文", "阅读完整译文", "原文",
    "本译文由人工智能生成，可能存在错误。", "（由于原文过长，译文在此处中断。）",
    "译文", "未找到译文", "链接可能有误，或译文已被删除。"),
  L("ja", "Japanese", "日本語", "ja", false, "要点", "全文翻訳", "全文翻訳を読む", "原文",
    "この翻訳はAIによって作成されたもので、誤りを含む場合があります。", "（原文が非常に長いため、翻訳はここで途切れています。）",
    "翻訳", "翻訳が見つかりません", "リンクが間違っているか、翻訳が削除された可能性があります。"),
  L("ko", "Korean", "한국어", "ko", false, "핵심 내용", "전체 번역", "전체 번역 읽기", "원문",
    "이 번역은 AI가 작성한 것으로 오류가 있을 수 있습니다.", "(원문이 매우 길어 번역이 여기서 중단되었습니다.)",
    "번역", "번역을 찾을 수 없습니다", "링크가 잘못되었거나 번역이 삭제되었을 수 있습니다."),
  L("vi", "Vietnamese", "Tiếng Việt", "vi", false, "Ý chính", "Bản dịch đầy đủ", "Đọc bản dịch đầy đủ", "Văn bản gốc",
    "Bản dịch này do AI thực hiện và có thể có sai sót.", "(Bản dịch dừng ở đây vì văn bản quá dài.)",
    "Bản dịch", "Không tìm thấy bản dịch", "Liên kết có thể không đúng hoặc bản dịch đã bị xóa."),
  L("id", "Indonesian", "Bahasa Indonesia", "id", false, "Poin utama", "Terjemahan lengkap", "Baca terjemahan lengkap", "Teks asli",
    "Terjemahan ini dibuat oleh AI dan mungkin mengandung kesalahan.", "(Terjemahan terhenti di sini karena teksnya sangat panjang.)",
    "Terjemahan", "Terjemahan tidak ditemukan", "Tautan mungkin salah atau terjemahan telah dihapus."),
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

/** The language for a code, or null when the code is not supported. */
export function findLanguage(code: unknown): Language | null {
  return typeof code === "string" ? BY_CODE.get(code.trim().toLowerCase()) ?? null : null;
}

export function defaultLanguage(env: { DEFAULT_LANG?: string }): Language {
  return findLanguage(env.DEFAULT_LANG) ?? LANGUAGES[0];
}
