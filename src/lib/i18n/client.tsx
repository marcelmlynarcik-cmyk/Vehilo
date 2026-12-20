"use client";

import { createContext, useContext, type ReactNode } from "react";
import { translator } from "./messages";

const cs = translator("cs");
const sk = translator("sk");
const Language = createContext(cs);

export function LanguageProvider({ language, children }: { language?: string; children: ReactNode }) {
  return <Language.Provider value={language === "sk" ? sk : cs}>{children}</Language.Provider>;
}

export function useTranslator() {
  return useContext(Language);
}
