import Link from "next/link";
import { ArrowLeft, Compass, MessageSquare, Search } from "lucide-react";
import { getT } from "@/lib/locale-server";
import { Button } from "@/components/ui/button";
import { DrugSearch } from "@/components/drug-search";

export default function NotFound() {
  const { t } = getT();

  return (
    <div className="container flex min-h-[62vh] items-center justify-center py-16">
      <div className="w-full max-w-xl text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/[0.08] text-primary">
          <Compass className="h-5 w-5" strokeWidth={1.7} />
        </span>
        <p className="eyebrow mt-5">404</p>
        <h1 className="display mt-2 text-[2.2rem] leading-tight text-foreground sm:text-[2.8rem]">
          {t("notFound.title")}
        </h1>
        <p className="mx-auto mt-3 max-w-md text-[13.5px] leading-6 text-muted-foreground">
          {t("notFound.body")}
        </p>

        <div className="mt-7">
          <DrugSearch showPopular={false} />
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline" className="gap-2">
            <Link href="/">
              <ArrowLeft className="h-4 w-4" strokeWidth={1.8} />
              {t("notFound.home")}
            </Link>
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link href="/chat">
              <MessageSquare className="h-4 w-4" strokeWidth={1.8} />
              {t("nav.chat")}
            </Link>
          </Button>
          <Button asChild variant="outline" className="gap-2">
            <Link href="/articles">
              <Search className="h-4 w-4" strokeWidth={1.8} />
              {t("nav.library")}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
