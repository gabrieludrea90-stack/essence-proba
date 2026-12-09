import { Link } from "wouter";
import { Archive } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-3xl bg-secondary text-primary"><Archive className="h-8 w-8" /></span>
      <h1 className="text-3xl font-semibold">{t("notFound")}</h1>
      <p className="text-muted-foreground">{t("notFoundSub")}</p>
      <Link href="/" className="mt-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" data-testid="link-home">{t("notFoundBack")}</Link>
    </div>
  );
}
