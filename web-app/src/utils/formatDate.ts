import i18n from '@/i18n/setup'

type FormatDateOptions = {
  includeTime?: boolean
}

export const formatDate = (
  date: string | number | Date,
  options?: FormatDateOptions
): string => {
  const locale = i18n.language === 'ru' ? 'ru-RU' : 'en-US'
  const includeTime = options?.includeTime ?? true

  // Base options shared across both modes
  const base: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    day: 'numeric',
  }

  if (includeTime) {
    // Time mode: short month + time, using local timezone
    return new Date(date).toLocaleString(locale, {
      ...base,
      month: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: locale === 'en-US',
    })
  }

  // Date-only mode: long month, using local timezone
  return new Date(date).toLocaleDateString(locale, {
    ...base,
    month: 'long',
  })
}
