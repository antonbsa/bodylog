import { useEffect, useState } from "react"
import { GithubLogo } from "@phosphor-icons/react/dist/csr/GithubLogo"
import { GoogleLogo } from "@phosphor-icons/react/dist/csr/GoogleLogo"
import { Link } from "react-router"

import { formatApiErrorMessage } from "../../../../infra/errors"
import { Button } from "../components/Button"
import {
  AuthShell,
  Eyebrow,
  authTitleClass,
  linkClass,
} from "./components/AuthShell"
import { devLogin } from "../api/auth"
import {
  getSignInErrorMessage,
  withoutSignInError,
} from "../utils/sign-in-error"

type LoginScreenProps = {
  onLoginSuccess: () => void
}

export function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [errorMessage, setErrorMessage] = useState(
    () => getSignInErrorMessage(window.location.search) ?? "",
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("error")) {
      window.history.replaceState(
        window.history.state,
        "",
        withoutSignInError(window.location.href),
      )
    }
  }, [])

  async function handleDevLogin() {
    setErrorMessage("")
    setIsSubmitting(true)

    const result = await devLogin()

    setIsSubmitting(false)

    if (result.ok) {
      onLoginSuccess()
      return
    }

    setErrorMessage(formatApiErrorMessage(result.error))
  }

  return (
    <AuthShell>
      <section className="grid gap-4" aria-labelledby="login-title">
        <Eyebrow />
        <h1 className={authTitleClass} id="login-title">
          Entrar
        </h1>
        <p className="text-base text-muted-foreground">
          Entre com sua conta para acessar suas medidas.
        </p>

        <div className="mt-2 grid gap-3">
          {errorMessage ? (
            <p className="text-sm text-destructive" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <Button asChild>
            <a href="/api/auth/github">
              <GithubLogo aria-hidden size={18} weight="fill" />
              Entrar com GitHub
            </a>
          </Button>

          <Button asChild>
            <a href="/api/auth/google">
              <GoogleLogo aria-hidden size={18} weight="bold" />
              Entrar com Google
            </a>
          </Button>

          {import.meta.env.DEV ? (
            <Button
              busy={isSubmitting}
              busyLabel="Entrando…"
              disabled={isSubmitting}
              onClick={handleDevLogin}
              type="button"
              variant="secondary"
            >
              Entrar como dev
            </Button>
          ) : null}
        </div>

        <p className="text-sm">
          <Link className={linkClass} to="/privacidade">
            Política de privacidade
          </Link>
        </p>
      </section>
    </AuthShell>
  )
}
