import type { Metadata } from "next";

import { ReviewView } from "@/components/ReviewView";
import { getAllHistory, getMeta, getRetrospective, getTable } from "@/lib/data";
import { getDict, isLang } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/review">): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { title: getDict(lang).nav.retro } : {};
}

export default async function ReviewPage({ params }: PageProps<"/[lang]/review">) {
  const { lang } = await params;
  if (!isLang(lang)) return null;
  const meta = getMeta();
  const retro = getRetrospective();
  // The page is only linked once the season is over; before that there is nothing to review yet
  if (!retro) return <p className="text-muted">{getDict(lang).home.intro}</p>;
  return (
    <ReviewView lang={lang} meta={meta} table={getTable()} retro={retro} history={getAllHistory(meta.models)} />
  );
}
