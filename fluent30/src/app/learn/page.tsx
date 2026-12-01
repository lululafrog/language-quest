"use client";
// New words now come from the guided path (/vocab/next) or a universe. Old links keep working:
// /learn?theme=<old theme> → new words of the matching universe · /learn → next step of the path
import { Redirect } from "@/components/vocab/Redirect";
import { universesOf } from "@/lib/vocab/universes";

const to = (p: URLSearchParams) => {
  const uni = p.get("theme") ? universesOf([p.get("theme")!])[0] : undefined;
  return uni ? `/vocab/play?mode=new&universe=${uni}&size=10` : "/vocab/next";
};

export default function LearnRedirect() {
  return <Redirect to={to} />;
}
