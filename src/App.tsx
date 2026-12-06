// ルート: マスタ読み込み → ユーザーデータ → 共通レイアウト → 現在のハッシュに対応する画面

import { Layout } from './components/Layout';
import { MasterDataProvider } from './state/MasterDataContext';
import { UserDataProvider } from './state/UserDataContext';
import { DashboardPage } from './pages/DashboardPage';
import { DiagnosisPage } from './pages/DiagnosisPage';
import { SkillsPage } from './pages/SkillsPage';
import { TreePage } from './pages/TreePage';
import { useHashRoute } from './utils/router';
import type { RoutePath } from './utils/router';

function CurrentPage({ path }: { path: RoutePath }) {
  switch (path) {
    case '/':
      return <DashboardPage />;
    case '/skills':
      return <SkillsPage />;
    case '/tree':
      return <TreePage />;
    case '/diagnosis':
      return <DiagnosisPage />;
  }
}

export default function App() {
  const route = useHashRoute();

  return (
    <MasterDataProvider>
      <UserDataProvider>
        <Layout current={route.path}>
          <CurrentPage path={route.path} />
        </Layout>
      </UserDataProvider>
    </MasterDataProvider>
  );
}
