import { Link } from "react-router"

import { useLanguage } from "@/hooks/use-language"
import {
  AuthShell,
  Eyebrow,
  authTitleClass,
  linkClass,
} from "@/components/shell/auth-shell"

const headingClass = "mt-3 text-xl font-semibold text-foreground"
const listClass = "grid list-disc gap-2 pl-6"
const CONTACT_EMAIL = "antonbsa.dev@gmail.com"

/** Public page, reachable signed in or not: Google's consent screen links to it. */
export function PrivacyScreen() {
  const { t } = useLanguage()

  return (
    <AuthShell>
      <article
        aria-labelledby="privacy-title"
        className="grid justify-self-start gap-3 text-base text-muted-foreground"
      >
        <Eyebrow />
        <h1 className={authTitleClass} id="privacy-title">
          {t("privacy.title")}
        </h1>
        <p>{t("privacy.updated")}</p>

        <p>{t("privacy.intro")}</p>

        <h2 className={headingClass}>{t("privacy.data.heading")}</h2>
        <ul className={listClass}>
          <li>
            <strong className="font-semibold text-foreground">
              {t("privacy.data.account.label")}
            </strong>{" "}
            {t("privacy.data.account.text")}
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              {t("privacy.data.records.label")}
            </strong>{" "}
            {t("privacy.data.records.text")}
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              {t("privacy.data.session.label")}
            </strong>{" "}
            {t("privacy.data.session.text")}
          </li>
        </ul>

        <h2 className={headingClass}>{t("privacy.use.heading")}</h2>
        <p>{t("privacy.use.purpose")}</p>
        <p>{t("privacy.use.sameEmail")}</p>

        <h2 className={headingClass}>{t("privacy.where.heading")}</h2>
        <p>{t("privacy.where.text")}</p>

        <h2 className={headingClass}>{t("privacy.controls.heading")}</h2>
        <ul className={listClass}>
          <li>{t("privacy.controls.edit")}</li>
          <li>{t("privacy.controls.export")}</li>
          <li>{t("privacy.controls.delete")}</li>
        </ul>

        <h2 className={headingClass}>{t("privacy.contact.heading")}</h2>
        <p>
          {t("privacy.contact.text")}{" "}
          <a className={linkClass} href={`mailto:${CONTACT_EMAIL}`}>
            {CONTACT_EMAIL}
          </a>
        </p>

        <p>
          <Link className={linkClass} to="/">
            {t("privacy.back")}
          </Link>
        </p>
      </article>
    </AuthShell>
  )
}
