import Link from "next/link";
import { getT } from "@/lib/locale-server";

/** An outage must never look like an empty list: "no medicines" is a claim. */
export function LoadError({ href }: { href: string }) {
  const { t } = getT();
  return (
    <p
      role="alert"
      className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-data-urgent/35 bg-data-urgent/[0.07] px-4 py-3 text-[13px] leading-6"
    >
      {t("common.loadFailed")}
      <Link href={href} className="font-medium text-primary hover:underline">
        {t("common.retry")}
      </Link>
    </p>
  );
}
