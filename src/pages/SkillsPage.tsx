// #/skills マイスキル台帳

import { CategoryHeatmap } from '../components/CategoryHeatmap';
import { CertificationsSection } from '../components/CertificationsSection';
import { DataManagementPanel } from '../components/DataManagementPanel';
import { MilestonesSection } from '../components/MilestonesSection';
import { PageHeading } from '../components/PageHeading';
import { ProfileForm } from '../components/ProfileForm';
import { SkillsSection } from '../components/SkillsSection';

export function SkillsPage() {
  return (
    <>
      <PageHeading
        title="マイスキル台帳"
        description="プロフィール・スキル・資格・マイルストーンを登録します。入力した内容はこのブラウザに自動で保存されます。"
      />
      <div className="space-y-6">
        <ProfileForm />
        <CategoryHeatmap />
        <SkillsSection />
        <CertificationsSection />
        <MilestonesSection />
        <DataManagementPanel />
      </div>
    </>
  );
}
