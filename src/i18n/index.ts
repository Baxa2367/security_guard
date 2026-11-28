import { ru } from './ru'
export const dictionary = { ru } as const
export type Locale = keyof typeof dictionary
export const t = dictionary.ru
