export type VocabularyCard = {
  term: string
  translation: string
  example?: string
  lastHeard?: number
  review?: { streak: number; due: number }
}

export function parseVocabulary(text: string): VocabularyCard[] {
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).flatMap((line, index) => {
    if (!line.trim()) return []
    const [term, translation, example, ...extra] = line.split(line.includes('\t') ? '\t' : ';').map((field) => field.trim())
    if (index === 0 && /^(polish|word|term|слово)$/i.test(term) && /^(russian|translation|перевод)$/i.test(translation)) return []
    if (!term || !translation || extra.length || [term, translation, example ?? ''].some((field) => field.length > 500)) {
      throw new Error(`Строка ${index + 1}: нужны слово и перевод, пример необязателен. Максимум 500 символов на поле.`)
    }
    return [{ term, translation, example }]
  })
}

export function cardKey(card: VocabularyCard): string {
  return JSON.stringify([card.term, card.translation])
}

export function dueVocabulary(cards: VocabularyCard[], now: number, limit: number): VocabularyCard[] {
  return cards
    .filter((card) => !card.review || card.review.due <= now)
    .sort((a, b) => (a.review?.due ?? Infinity) - (b.review?.due ?? Infinity))
    .slice(0, limit)
}

export function reviewCard(card: VocabularyCard, remembered: boolean, now: number): VocabularyCard {
  const intervals = [1, 3, 7, 14, 30]
  const streak = remembered ? Math.min((card.review?.streak ?? 0) + 1, intervals.length) : 0
  return { ...card, review: { streak, due: now + (streak ? intervals[streak - 1] * 86400 : 600) * 1000 } }
}

export function lessonSlot(now: Date, time: string, weekdaysOnly: boolean): string | undefined {
  const day = now.getDay()
  if (weekdaysOnly && (day === 0 || day === 6)) return
  const clock = [now.getHours(), now.getMinutes()].map((value) => String(value).padStart(2, '0')).join(':')
  if (clock === time) return [now.getFullYear(), now.getMonth() + 1, now.getDate(), time].join('/')
}

export const POLISH_STARTER = `Dzień dobry;Добрый день
Do widzenia;До свидания
Dziękuję za pomoc;Спасибо за помощь
Przepraszam;Извините
Czy może pani powtórzyć?;Не могли бы вы повторить? (обращение к женщине)
Czy może pan mówić wolniej?;Не могли бы вы говорить медленнее? (обращение к мужчине)
Nie rozumiem;Я не понимаю
Jak to się mówi po polsku?;Как это сказать по-польски?
Ile to kosztuje?;Сколько это стоит?
Gdzie jest przystanek?;Где остановка?
Poproszę bilet do Opola;Мне, пожалуйста, билет до Ополе
Czy mogę zapłacić kartą?;Можно заплатить картой?
Szukam apteki;Я ищу аптеку
O której godzinie odjeżdża pociąg?;Во сколько отправляется поезд?
Potrzebuję pomocy;Мне нужна помощь`


export function tutorPrompt(cards: VocabularyCard[], language: string) {
  const words = cards.map(({ term, translation }) => ({ term, translation }))
  return `Проведи короткую разговорную практику на языке ${language}. Сначала задай один простой вопрос и дождись ответа. В следующих репликах исправляй по одной существенной ошибке с кратким объяснением по-русски. Пиши короткими абзацами, удобными для озвучки. Используй приведённые пары слов как материал занятия. Не вызывай инструменты и веб-поиск. Словарь: ${JSON.stringify(words)}`
}
