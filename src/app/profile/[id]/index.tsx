import { FeatureErrorBoundary } from '~/shared/ui/FeatureErrorBoundary';
import { ProfilePageView } from '~/view/profile';

export default function OtherProfilePage() {
  return (
    <FeatureErrorBoundary featureName="OtherProfile">
      <ProfilePageView />
    </FeatureErrorBoundary>
  );
}
