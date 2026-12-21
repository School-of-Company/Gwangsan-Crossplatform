import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import Toast from 'react-native-toast-message';
import { useGetMyInformation } from '~/entity/profile/model/useGetMyInformation';
import { router } from 'expo-router';
import { resetNavigationLock } from '~/shared/lib/navigationGuard';
import MainPageView from '../index';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

jest.mock('~/entity/profile/model/useGetMyInformation', () => ({
  useGetMyInformation: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('~/entity/main/ui/header', () => {
  const { View } = require('react-native');
  return () => <View testID="main-header" />;
});

jest.mock('~/widget/main', () => ({
  Inform: ({ head, dong, place, onEditPress }: any) => {
    const { Text, View, Pressable } = require('react-native');
    return (
      <View testID="inform">
        {onEditPress && <Pressable testID="inform-edit" onPress={onEditPress} />}
        <Text testID="inform-head">{head}</Text>
        <Text testID="inform-dong">{dong}</Text>
        <Text testID="inform-place">{place}</Text>
      </View>
    );
  },
  MainSlideViewer: () => {
    const { View } = require('react-native');
    return <View testID="slide-viewer" />;
  },
  GwangsanBanner: ({ gwangsan }: any) => {
    const { Text } = require('react-native');
    return <Text testID="gwangsan">{gwangsan}</Text>;
  },
}));

const mockUseGetMyInformation = useGetMyInformation as jest.Mock;
const mockToastShow = Toast.show as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  resetNavigationLock();
});

describe('MainPageView', () => {
  it('내 정보가 있으면 수정 버튼으로 내 정보 수정 화면에 이동한다', async () => {
    mockUseGetMyInformation.mockReturnValue({
      data: { memberId: 7, headName: '광산점', dongName: '수완동', placeName: '지점1' },
      isError: false,
      refetch: jest.fn(),
    });
    const { getByTestId } = await render(<MainPageView />);

    await fireEvent.press(getByTestId('inform-edit'));

    expect(router.push).toHaveBeenCalledWith('/profile/7/edit');
  });

  it('내 정보가 아직 없으면 수정 버튼을 보여주지 않는다', async () => {
    mockUseGetMyInformation.mockReturnValue({
      data: undefined,
      isError: false,
      refetch: jest.fn(),
    });
    const { queryByTestId } = await render(<MainPageView />);

    expect(queryByTestId('inform-edit')).toBeNull();
  });

  it('데이터가 있으면 Inform에 head/dong/place를 전달한다', async () => {
    mockUseGetMyInformation.mockReturnValue({
      data: { headName: '광산점', dongName: '수완동', placeName: '지점1' },
      isError: false,
      error: null,
    });

    const { getByTestId } = await render(<MainPageView />);

    expect(getByTestId('inform-head').props.children).toBe('광산점');
    expect(getByTestId('inform-dong').props.children).toBe('수완동');
    expect(getByTestId('inform-place').props.children).toBe('지점1');
  });

  it('보유한 광산 개수를 Gwangsan에 전달한다', async () => {
    mockUseGetMyInformation.mockReturnValue({
      data: { headName: '광산점', dongName: '수완동', placeName: '지점1', gwangsan: 42 },
      isError: false,
      error: null,
    });

    const { getByTestId } = await render(<MainPageView />);

    expect(getByTestId('gwangsan').props.children).toBe(42);
  });

  it('data가 없으면 기본값을 Inform에 전달한다', async () => {
    mockUseGetMyInformation.mockReturnValue({
      data: undefined,
      isError: false,
      error: null,
    });

    const { getByTestId } = await render(<MainPageView />);

    expect(getByTestId('inform-head').props.children).toBe('본점');
    expect(getByTestId('inform-dong').props.children).toBe('동');
    expect(getByTestId('inform-place').props.children).toBe('지점');
  });

  it('Header, MainSlideViewer를 렌더링한다', async () => {
    mockUseGetMyInformation.mockReturnValue({ data: undefined, isError: false, error: null });

    const { getByTestId } = await render(<MainPageView />);

    expect(getByTestId('main-header')).toBeTruthy();
    expect(getByTestId('slide-viewer')).toBeTruthy();
  });

  it('isError가 true이면 서버 메시지 대신 고정 안내 문구로 Toast를 보여준다', async () => {
    mockUseGetMyInformation.mockReturnValue({
      data: undefined,
      isError: true,
      error: new Error('Internal Server Error: NullPointerException'),
    });

    await render(<MainPageView />);

    await waitFor(() =>
      expect(mockToastShow).toHaveBeenCalledWith({
        type: 'error',
        text1: '정보 조회 실패',
        text2: '잠시 후 다시 시도해 주세요.',
      })
    );
  });

  it('당겨서 새로고침하면 내 정보를 다시 조회한다', async () => {
    const refetch = jest.fn().mockResolvedValue(undefined);
    mockUseGetMyInformation.mockReturnValue({
      data: undefined,
      isError: false,
      error: null,
      refetch,
    });

    const { getByTestId } = await render(<MainPageView />);

    await act(async () => {
      await getByTestId('main-scroll').props.refreshControl.props.onRefresh();
    });

    expect(refetch).toHaveBeenCalledTimes(1);
    expect(getByTestId('main-scroll').props.refreshControl.props.refreshing).toBe(false);
  });

  it('isError가 false이면 Toast를 호출하지 않는다', async () => {
    mockUseGetMyInformation.mockReturnValue({ data: undefined, isError: false, error: null });

    await render(<MainPageView />);

    expect(mockToastShow).not.toHaveBeenCalled();
  });
});
