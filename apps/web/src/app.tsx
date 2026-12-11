import { Route, Routes } from "react-router"

import { AuthGate } from "@/components/shell/auth-gate"
import { TabLayout } from "@/components/shell/tab-layout"
import { GoalScreen } from "@/routes/goal"
import { HistoryScreen } from "@/routes/history"
import { HomeScreen } from "@/routes/home"
import { MeasurementFieldsScreen } from "@/routes/settings/fields"
import { NotFoundScreen } from "@/routes/not-found"
import { PrivacyScreen } from "@/routes/privacy"
import { RegistrationScreen } from "@/routes/registration"
import { SettingsScreen } from "@/routes/settings"
import { TrendsScreen } from "@/routes/trends"

export function App() {
  return (
    <Routes>
      <Route element={<AuthGate />}>
        <Route element={<TabLayout />}>
          <Route index element={<HomeScreen />} />
          <Route path="historico" element={<HistoryScreen />} />
          <Route path="tendencias" element={<TrendsScreen />} />
          <Route path="ajustes" element={<SettingsScreen />} />
          <Route path="ajustes/campos" element={<MeasurementFieldsScreen />} />
        </Route>
        <Route path="registro" element={<RegistrationScreen />} />
        <Route path="meta" element={<GoalScreen />} />
      </Route>
      <Route path="privacidade" element={<PrivacyScreen />} />
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  )
}
