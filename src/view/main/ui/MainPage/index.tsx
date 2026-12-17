import { RefreshControl, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '~/entity/main';
import { GwangsanBanner, Inform, MainSlideViewer } from '~/widget/main';
import { useGetMyInformation } from '~/entity/profile';
import { useErrorToastOnTransition } from '~/shared/model/useErrorToastOnTransition';
import { usePullToRefresh } from '~/shared/model/usePullToRefresh';
import { acquireNavigationLock } from '~/shared/lib/navigationGuard';

export default function MainPageView() {
  const { data, isError, refetch } = useGetMyInformation();
  const { refreshing, onRefresh } = usePullToRefresh(refetch);

  // 서버 메시지 원문은 사용자에게 의미가 없으므로 고정 문구만 보여준다
  useErrorToastOnTransition(isError, '정보 조회 실패', '잠시 후 다시 시도해 주세요.');

  const memberId = data?.memberId;
  const handleEditPress = () => {
    if (!acquireNavigationLock()) return;
    router.push(`/profile/${memberId}/edit`);
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      <Header />
      <ScrollView
        testID="main-scroll"
        className="flex-1"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <MainSlideViewer />
        <GwangsanBanner gwangsan={data?.gwangsan} />
        <Inform
          head={data?.headName ?? '본점'}
          dong={data?.dongName ?? '동'}
          place={data?.placeName ?? '지점'}
          onEditPress={memberId != null ? handleEditPress : undefined}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
