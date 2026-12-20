import "server-only";
import { cache } from "react";
import { loadGarageData } from "@/lib/data/garage";
import { translator } from "./messages";

export const getTranslator = cache(async () => translator((await loadGarageData()).data.profile?.language));
