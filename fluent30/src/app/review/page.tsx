"use client";
// Flashcard reviews now happen in the vocabulary space (/vocab/play). Old links keep working:
// /review?cards=id1,id2 (specific cards) · /review?theme=<old theme> · /review
import { Redirect } from "@/components/vocab/Redirect";
import { universesOf } from "@/lib/vocab/universes";

const to = (p: URLSearchParams) => {
  const cards = p.get("cards");
  if (cards) return `/vocab/play?cards=${encodeURIComponent(cards)}&size=50`;
  const uni = p.get("theme") ? universesOf([p.get("theme")!])[0] : undefined;
  return `/vocab/play?mode=review&size=20${uni ? `&universe=${uni}` : ""}`;
};

export default function ReviewRedirect() {
  return <Redirect to={to} />;
}
