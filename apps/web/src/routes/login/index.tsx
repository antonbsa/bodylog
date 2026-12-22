import { useEffect, useState } from "react"
import { GithubLogo } from "@phosphor-icons/react/dist/csr/GithubLogo"
import { GoogleLogo } from "@phosphor-icons/react/dist/csr/GoogleLogo"
import { Link } from "react-router"

import { formatApiErrorMessage } from "@/lib/error-text"
import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import {
  AuthShell,
  Eyebrow,
  authTitleClass,
  linkClass,
} from "@/components/shell/auth-shell"
import { useQueuedChangeCount } from "@/hooks/use-outbox"
import { useSession } from "@/hooks/use-session"
import { useDevLogin } from "@/hooks/use-session-user"
import { getSignInUrl } from "@/routes/login/lib/sign-in-url"
import {
  getSignInErrorKey,
  withoutSignInError,
} from "@/routes/login/lib/sign-in-error"

export function LoginScreen() {
  const { completeLogin } = useSession()
  const { language, t } = useLanguage()
  const [errorMessage, setErrorMessage] = useState(() => {
    const key = getSignInErrorKey(window.location.search)

    return key ? t(key) : ""
  })
  const queuedChanges = useQueuedChangeCount()
  const devLoginMutation = useDevLogin()
  const isSubmitting = devLoginMutation.isPending

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("error")) {
      window.history.replaceState(
        window.history.state,
        "",
        withoutSignInError(window.location.href),
      )
    }
  }, [])

  function handleDevLogin() {
    setErrorMessage("")
    devLoginMutation.mutate(language, {
      onSuccess: async (result) => {
        if (result.ok) {
          await completeLogin()
          return
        }

        setErrorMessage(formatApiErrorMessage(language, result.error))
      },
    })
  }

  return (
    <AuthShell>
      <section className="grid gap-4" aria-labelledby="login-title">
        <Eyebrow />
        <h1 className={authTitleClass} id="login-title">
          {t("login.title")}
        </h1>
        <p className="text-base text-muted-foreground">{t("login.intro")}</p>

        {queuedChanges > 0 ? (
          <p
            className="text-sm text-muted-foreground"
            data-slot="queued-changes"
          >
            {t("login.pendingChanges", { count: queuedChanges })}
          </p>
        ) : null}

        <div className="mt-2 grid gap-2">
          {errorMessage ? (
            <p className="text-sm text-destructive" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <Button asChild>
            <a href={getSignInUrl("github", language)}>
              <GithubLogo aria-hidden size={18} weight="fill" />
              {t("login.github")}
            </a>
          </Button>

          <Button asChild>
            <a href={getSignInUrl("google", language)}>
              <GoogleLogo aria-hidden size={18} weight="bold" />
              {t("login.google")}
            </a>
          </Button>

          {import.meta.env.DEV ? (
            <Button
              busy={isSubmitting}
              busyLabel={t("login.signingIn")}
              disabled={isSubmitting}
              onClick={handleDevLogin}
              type="button"
              variant="secondary"
            >
              {t("login.dev")}
            </Button>
          ) : null}
        </div>

        <p className="text-sm">
          <Link className={linkClass} to="/privacy">
            {t("privacy.title")}
          </Link>
        </p>
      </section>
    </AuthShell>
  )
}
