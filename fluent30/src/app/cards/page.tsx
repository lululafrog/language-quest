"use client";
// "My cards" is now the library of the vocabulary space (search, filters, sorting). A card's own page
// (/cards/[id]) and adding a word (/cards/add) are unchanged.
import { Redirect } from "@/components/vocab/Redirect";
import { saveSettings } from "@/lib/db";

const to = () => "/vocab#explorer";
const before = () => saveSettings({ vocabView: "library" });

export default function CardsRedirect() {
  return <Redirect to={to} before={before} />;
}
