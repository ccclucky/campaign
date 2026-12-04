import { BrowserRouter, Route, Routes } from "react-router-dom";
import { HealthBanner } from "@/features/health/HealthBanner";

function WorkspaceShell() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          跨平台广告批量创建工作台
        </h1>
        <p className="text-sm text-slate-600">
          Java 17 (Spring Boot 3 + MyBatis-Plus + Druid) + React 19 SPA Monorepo 工程底座
        </p>
      </header>
      <HealthBanner />
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<WorkspaceShell />} />
      </Routes>
    </BrowserRouter>
  );
}
