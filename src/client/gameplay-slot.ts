import { createContext } from 'react'

/** No provider keeps standalone controls. The care panel supplies its page node or null while closed. */
export const GameplaySlot = createContext<HTMLElement | null | undefined>(undefined)
