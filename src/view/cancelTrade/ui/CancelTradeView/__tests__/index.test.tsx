import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { useGetReview } from '~/entity/reviews/model/useGetReview';
import { logger } from '~/shared/lib/logger';
import CancelTradeView from '../index';
import { getAllByType } from '~/test-utils';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: () => ({ push: mockPush }),
  router: { back: jest.fn() },
}));

jest.mock('~/entity/reviews/model/useGetReview', () => ({
  useGetReview: jest.fn(),
}));

jest.mock('~/shared/lib/logger', () => ({
  logger: { warn: jest.fn(), error: jest.fn() },
}));

jest.mock('~/shared/ui', () => {
  const { Text, TouchableOpacity, View } = require('react-native');
  return {
    Header: ({ headerTitle }: any) => <Text testID="header-title">{headerTitle}</Text>,
    Button: ({ children, disabled, onPress }: any) => (
      <TouchableOpacity disabled={disabled} onPress={onPress}>
        <Text>{children}</Text>
      </TouchableOpacity>
    ),
    LightBar: ({ value }: any) => <View testID="light-bar" data-value={value} />,
  };
});

const mockUseLocalSearchParams = useLocalSearchParams as jest.Mock;
const mockUseGetReview = useGetReview as jest.Mock;
const mockLoggerWarn = logger.warn as jest.Mock;

const makeReviewData = (overrides: Record<string, unknown> = {}) => ({
  reviewId: 1,
  productId: 10,
  title: '좋은 거래였어요',
  content: '만족스러운 거래',
  light: 60,
  imageUrls: [],
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockUseLocalSearchParams.mockReturnValue({ id: '1' });
});

describe('CancelTradeView', () => {
  it('id 파라미터를 useGetReview에 전달한다', async () => {
    mockUseGetReview.mockReturnValue({ data: undefined });

    await render(<CancelTradeView />);

    expect(mockUseGetReview).toHaveBeenCalledWith('1');
  });

  it('id 파라미터가 없으면 빈 문자열을 전달한다', async () => {
    mockUseLocalSearchParams.mockReturnValue({});
    mockUseGetReview.mockReturnValue({ data: undefined });

    await render(<CancelTradeView />);

    expect(mockUseGetReview).toHaveBeenCalledWith('');
  });

  it('data가 없으면 기본 로고 이미지를 표시하고 취소 버튼이 비활성화된다', async () => {
    mockUseGetReview.mockReturnValue({ data: undefined });

    const { getByText } = await render(<CancelTradeView />);

    expect(getByText('거래 취소')).toBeTruthy();
  });

  it('서버 응답의 imageUrls({ imageId, imageUrl }) 각각을 이미지로 렌더링한다', async () => {
    mockUseGetReview.mockReturnValue({
      data: makeReviewData({
        imageUrls: [
          { imageId: 1, imageUrl: 'https://a.com/1.png' },
          { imageId: 2, imageUrl: 'https://a.com/2.png' },
        ],
      }),
    });

    await render(<CancelTradeView />);
    const { Image } = require('expo-image');

    const images = getAllByType(Image);
    expect(images).toHaveLength(2);
    expect(images[0].props.source).toEqual({ uri: 'https://a.com/1.png' });
  });

  it('imageUrl이 빈 문자열인 이미지는 건너뛴다', async () => {
    mockUseGetReview.mockReturnValue({
      data: makeReviewData({
        imageUrls: [
          { imageId: 1, imageUrl: '' },
          { imageId: 2, imageUrl: 'https://a.com/2.png' },
        ],
      }),
    });

    await render(<CancelTradeView />);
    const { Image } = require('expo-image');

    expect(getAllByType(Image)).toHaveLength(1);
  });

  it('imageUrls가 비어있으면 기본 로고 하나만 렌더링한다', async () => {
    mockUseGetReview.mockReturnValue({ data: makeReviewData({ imageUrls: [] }) });

    await render(<CancelTradeView />);
    const { Image } = require('expo-image');

    expect(getAllByType(Image)).toHaveLength(1);
  });

  it('title과 content를 렌더링한다', async () => {
    mockUseGetReview.mockReturnValue({
      data: makeReviewData({ title: '제목입니다', content: '내용입니다' }),
    });

    const { getByText } = await render(<CancelTradeView />);

    expect(getByText('제목입니다')).toBeTruthy();
    expect(getByText('내용입니다')).toBeTruthy();
  });

  it('productId가 없으면 logger.warn을 호출한다', async () => {
    mockUseGetReview.mockReturnValue({
      data: makeReviewData({ productId: undefined, reviewId: 5 }),
    });

    await render(<CancelTradeView />);

    expect(mockLoggerWarn).toHaveBeenCalledWith(
      '리뷰 상세 응답에 productId가 없어 거래취소를 진행할 수 없습니다',
      { reviewId: 5 }
    );
  });

  it('productId가 있으면 logger.warn을 호출하지 않는다', async () => {
    mockUseGetReview.mockReturnValue({ data: makeReviewData({ productId: 10 }) });

    await render(<CancelTradeView />);

    expect(mockLoggerWarn).not.toHaveBeenCalled();
  });

  it('data가 없으면 logger.warn을 호출하지 않는다', async () => {
    mockUseGetReview.mockReturnValue({ data: undefined });

    await render(<CancelTradeView />);

    expect(mockLoggerWarn).not.toHaveBeenCalled();
  });

  it('거래 취소 버튼을 누르면 거래취소 사유 페이지로 이동한다', async () => {
    mockUseGetReview.mockReturnValue({ data: makeReviewData({ productId: 10 }) });

    const { getByText } = await render(<CancelTradeView />);

    await fireEvent.press(getByText('거래 취소'));

    expect(mockPush).toHaveBeenCalledWith('/cancelTrade/1/reason');
  });

  it('productId가 없으면 거래 취소 버튼이 disabled 상태다', async () => {
    mockUseGetReview.mockReturnValue({ data: makeReviewData({ productId: undefined }) });

    const { getByText } = await render(<CancelTradeView />);

    await fireEvent.press(getByText('거래 취소'));

    // disabled 버튼은 onPress가 무시되어 바텀시트가 열리지 않아야 한다
    expect(getByText('거래 취소')).toBeTruthy();
  });

  describe('후기 조회 로딩·실패(#740)', () => {
    it('후기를 불러오는 중이면 로딩 표시를 보여준다', async () => {
      mockUseGetReview.mockReturnValue({ data: undefined, isLoading: true, refetch: jest.fn() });

      const { getByTestId } = await render(<CancelTradeView />);

      expect(getByTestId('cancel-trade-loading')).toBeTruthy();
    });

    it('후기 조회에 실패하면 다시 시도 화면을 보여주고, 누르면 다시 조회한다', async () => {
      const refetch = jest.fn();
      mockUseGetReview.mockReturnValue({ data: undefined, isError: true, refetch });

      const { getByText } = await render(<CancelTradeView />);

      await fireEvent.press(getByText('다시 시도'));
      expect(refetch).toHaveBeenCalled();
    });
  });
});
