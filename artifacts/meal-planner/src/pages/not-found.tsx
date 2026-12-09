import { Link } from "wouter";
import { Page } from "@/components/page";

export default function NotFound() {
  return (
    <Page title="Pagina nu există">
      <Link href="/" className="text-[16px] font-medium text-primary">Înapoi la Azi</Link>
    </Page>
  );
}
