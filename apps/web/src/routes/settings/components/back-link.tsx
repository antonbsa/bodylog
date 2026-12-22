import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft"
import { Link } from "react-router"
import { useLanguage } from "@/hooks/use-language"
import { IconButton } from "@/components/ui/icon-button"

/** The round link from a Settings subscreen back to the screen above it. */
export function BackLink({ to = "/settings" }: { to?: string }) {
  const { t } = useLanguage()

  return (
    <IconButton
      aria-label={t("settings.back")}
      asChild
      className="mt-2"
      variant="outline"
    >
      <Link to={to}>
        <CaretLeft aria-hidden="true" weight="bold" />
      </Link>
    </IconButton>
  )
}
