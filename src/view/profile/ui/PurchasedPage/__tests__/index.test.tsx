import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import PurchasedPageView from '../index';
import { useGetProfile } from '~/entity/profile/model/useGetProfile';
import { useGetMyPosts } from '~/entity/profile/model/useGetMyPosts';
import { useGetMemberPosts } from '~/entity/profile/model/useGetMemberPosts';

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

jest.mock('~/entity/profile/model/useGetProfile', () => ({ useGetProfile: jest.fn() }));
jest.mock('~/entity/profile/model/useGetMyPosts', () => ({ useGetMyPosts: jest.fn() }));
jest.mock('~/entity/profile/model/useGetMemberPosts', () => ({ useGetMemberPosts: jest.fn() }));

jest.mock('~/shared/ui/PillTabs', () => ({
  PillTabs: ({ tabs, value, onChange, testIDPrefix }: any) => {
    const { Text, TouchableOpacity, View } = require('react-native');
    return (
      <View>
        {tabs.map((tab: any) => (
          <TouchableOpacity
            key={tab.value}
            testID={`${testIDPrefix}-${tab.value}`}
            onPress={() => onChange(tab.value)}>
            <Text>{`${tab.label}${tab.value === value ? '(active)' : ''}`}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  },
}));

jest.mock('~/shared/ui', () => ({
  Header: ({ headerTitle, showBackButton }: any) => {
    const { Text } = require('react-native');
    return <Text testID="header">{JSON.stringify({ headerTitle, showBackButton })}</Text>;
  },
}));

const push = jest.fn();
const mockUseLocalSearchParams = useLocalSearchParams as jest.Mock;
const mockUseRouter = useRouter as jest.Mock;
const mockUseGetProfile = useGetProfile as jest.Mock;
const mockUseGetMyPosts = useGetMyPosts as jest.Mock;
const mockUseGetMemberPosts = useGetMemberPosts as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockUseLocalSearchParams.mockReturnValue({});
  mockUseRouter.mockReturnValue({ push });
  mockUseGetProfile.mockReturnValue({ data: undefined, error: null, isError: false });
  mockUseGetMyPosts.mockReturnValue({ data: [], error: null, isError: false });
  mockUseGetMemberPosts.mockReturnValue({ data: [], error: null, isError: false });
});

describe('PurchasedPageView', () => {
  it('본인 프로필일 때 "거래내역" 타이틀을 표시한다', async () => {
    const { getByTestId } = await render(<PurchasedPageView />);

    expect(mockUseGetMyPosts).toHaveBeenCalledWith(true);
    expect(mockUseGetMemberPosts).toHaveBeenCalledWith(undefined);

    const header = JSON.parse(getByTestId('header').props.children);
    expect(header.headerTitle).toBe('거래내역');
  });

  it('상대방 프로필일 때 "{닉네임}님의 거래 내역" 타이틀을 표시한다', async () => {
    mockUseLocalSearchParams.mockReturnValue({ id: '5' });
    mockUseGetProfile.mockReturnValue({
      data: { nickname: '상대방' },
      error: null,
      isError: false,
    });

    const { getByTestId } = await render(<PurchasedPageView />);

    expect(mockUseGetMyPosts).toHaveBeenCalledWith(false);
    expect(mockUseGetMemberPosts).toHaveBeenCalledWith('5');

    const header = JSON.parse(getByTestId('header').props.children);
    expect(header.headerTitle).toBe('상대방님의 거래 내역');
  });

  it('기본 탭은 "구매내역"이며, 게시물이 없으면 두 패널 모두 안내 문구를 표시한다', async () => {
    const { getByText } = await render(<PurchasedPageView />);

    expect(getByText('구매내역(active)')).toBeTruthy();
    expect(getByText('구매 내역이 없습니다.')).toBeTruthy();
    expect(getByText('판매 내역이 없습니다.')).toBeTruthy();
  });

  it('완료된 RECEIVER 게시물은 구매내역에, 완료된 GIVER 게시물은 판매내역에 렌더링한다', async () => {
    mockUseGetMyPosts.mockReturnValue({
      data: [
        { id: 1, title: '판매중글', gwangsan: 1, mode: 'GIVER', isCompleted: false },
        { id: 2, title: '구매완료글', gwangsan: 2, mode: 'RECEIVER', isCompleted: true },
        { id: 3, title: '구매진행중글', gwangsan: 3, mode: 'RECEIVER', isCompleted: false },
        { id: 4, title: '판매완료글', gwangsan: 4, mode: 'GIVER', isCompleted: true },
      ],
      error: null,
      isError: false,
    });

    const { getByTestId, queryByTestId, getByText } = await render(<PurchasedPageView />);

    expect(getByTestId('purchased-card-2')).toBeTruthy();
    expect(getByText('구매완료글')).toBeTruthy();
    expect(queryByTestId('purchased-card-1')).toBeNull();
    expect(queryByTestId('purchased-card-3')).toBeNull();
    expect(getByTestId('sold-card-4')).toBeTruthy();
    expect(getByText('판매완료글')).toBeTruthy();
  });

  it('구매내역 카드에 판매자 닉네임을 표시한다', async () => {
    mockUseGetMyPosts.mockReturnValue({
      data: [
        {
          id: 2,
          title: '구매완료글',
          gwangsan: 2,
          mode: 'RECEIVER',
          isCompleted: true,
          seller: { memberId: 9, nickname: '홍길동' },
        },
      ],
      error: null,
      isError: false,
    });

    const { getByTestId } = await render(<PurchasedPageView />);

    expect(getByTestId('purchased-card-seller-2')).toHaveTextContent('판매자 홍길동');
  });

  it('판매내역 카드에 구매자 닉네임을 표시한다', async () => {
    mockUseGetMyPosts.mockReturnValue({
      data: [
        {
          id: 4,
          title: '판매완료글',
          gwangsan: 4,
          mode: 'GIVER',
          isCompleted: true,
          buyer: { memberId: 9, nickname: '김철수' },
        },
      ],
      error: null,
      isError: false,
    });

    const { getByTestId } = await render(<PurchasedPageView />);

    expect(getByTestId('sold-card-buyer-4')).toHaveTextContent('구매자 김철수');
  });

  it('"판매내역" 탭을 누르면 해당 탭이 활성화된다', async () => {
    const { getByTestId, getByText } = await render(<PurchasedPageView />);

    await fireEvent.press(getByTestId('trade-tab-sold'));

    expect(getByText('판매내역(active)')).toBeTruthy();
  });

  it('카드를 누르면 상세 페이지로 이동한다', async () => {
    mockUseGetMyPosts.mockReturnValue({
      data: [{ id: 2, title: '구매완료글', gwangsan: 2, mode: 'RECEIVER', isCompleted: true }],
      error: null,
      isError: false,
    });

    const { getByTestId } = await render(<PurchasedPageView />);

    await fireEvent.press(getByTestId('purchased-card-2'));

    expect(push).toHaveBeenCalledWith('/post/2');
  });

  it('임시 게시글(id < 0) 카드는 눌러도 이동하지 않는다', async () => {
    mockUseGetMyPosts.mockReturnValue({
      data: [{ id: -1, title: '임시글', gwangsan: 2, mode: 'RECEIVER', isCompleted: true }],
      error: null,
      isError: false,
    });

    const { getByTestId } = await render(<PurchasedPageView />);

    await fireEvent.press(getByTestId('purchased-card--1'));

    expect(push).not.toHaveBeenCalled();
  });

  it('상대방 프로필을 아직 불러오지 못했으면 닉네임 없이 타이틀을 표시한다', async () => {
    mockUseLocalSearchParams.mockReturnValue({ id: '5' });

    const { getByTestId } = await render(<PurchasedPageView />);

    const header = JSON.parse(getByTestId('header').props.children);
    expect(header.headerTitle).toBe('님의 거래 내역');
  });

  it('첫 조회 중에는 빈 상태 문구 대신 로딩을 표시한다', async () => {
    mockUseGetMyPosts.mockReturnValue({ data: undefined, isError: false, isLoading: true });

    const { getByTestId, queryByText } = await render(<PurchasedPageView />);

    expect(getByTestId('trade-history-loading')).toBeTruthy();
    expect(queryByText('구매 내역이 없습니다.')).toBeNull();
  });

  it('받아둔 목록 없이 조회에 실패하면 다시 시도 화면을 보여주고 토스트는 띄우지 않는다', async () => {
    const refetch = jest.fn();
    mockUseGetMyPosts.mockReturnValue({
      data: undefined,
      error: new Error('게시물 오류'),
      isError: true,
      refetch,
    });

    const { getByText, queryByText } = await render(<PurchasedPageView />);

    expect(getByText('거래내역을 불러오지 못했습니다.')).toBeTruthy();
    expect(queryByText('구매 내역이 없습니다.')).toBeNull();
    expect(Toast.show).not.toHaveBeenCalled();

    await fireEvent.press(getByText('다시 시도'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('받아둔 목록이 있는 상태에서 조회가 실패하면 목록을 유지하고 서버 메시지 없이 토스트로 알린다', async () => {
    mockUseGetMyPosts.mockReturnValue({
      data: [],
      error: new Error('Internal Server Error'),
      isError: true,
    });

    const { getByText } = await render(<PurchasedPageView />);

    expect(getByText('구매 내역이 없습니다.')).toBeTruthy();
    expect(Toast.show).toHaveBeenCalledWith({
      type: 'error',
      text1: '글을 불러오는데 실패했습니다.',
      text2: '잠시 후 다시 시도해 주세요.',
    });
  });

  it('당겨서 새로고침하면 거래내역을 다시 조회한다', async () => {
    const refetch = jest.fn().mockResolvedValue(undefined);
    mockUseGetMyPosts.mockReturnValue({ data: [], isError: false, refetch });

    const { getByTestId } = await render(<PurchasedPageView />);

    await act(async () => {
      await getByTestId('purchased-list').props.refreshControl.props.onRefresh();
    });

    expect(refetch).toHaveBeenCalledTimes(1);
    expect(getByTestId('purchased-list').props.refreshControl.props.refreshing).toBe(false);
  });
});
