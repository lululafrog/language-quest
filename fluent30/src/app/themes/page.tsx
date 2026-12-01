"use client";
// Vocabulary themes are now the 20 illustrated universes of the vocabulary space.
import { Redirect } from "@/components/vocab/Redirect";
import { saveSettings } from "@/lib/db";

const to = () => "/vocab#explorer";
const before = () => saveSettings({ vocabView: "universes" });

export default function ThemesRedirect() {
  return <Redirect to={to} before={before} />;
}
