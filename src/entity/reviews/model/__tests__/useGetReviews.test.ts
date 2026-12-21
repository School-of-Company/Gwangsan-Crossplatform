import { waitFor } from '@testing-library/react-native';
import { renderHookWithProviders } from '~/test-utils';
import { getMyReceivedReview, getReceiveReview, getTossReview } from '../../api/getReviews';
import { useGetReviews } from '../useGetReviews';

jest.mock('../../api/getReviews', () => ({
  getMyReceivedReview: jest.fn(),
  getReceiveReview: jest.fn(),
  getTossReview: jest.fn(),
}));

const mockGetMyReceivedReview = getMyReceivedReview as jest.Mock;
const mockGetReceiveReview = getReceiveReview as jest.Mock;
const mockGetTossReview = getTossReview as jest.Mock;
let myMemberId: number | undefined;

const makeReview = (overrides: Record<string, unknown> = {}) => ({
  reviewerName: '홍길동',
  content: '좋아요',
  light: 80,
  productId: 1,
  images: [],
  reviewId: '1',
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  myMemberId = 99;
});

describe('useGetReviews', () => {
  describe('receive 모드', () => {
    it('내 memberId면 getMyReceivedReview(/review/current)를 호출한다', async () => {
      const reviews = [makeReview({ reviewId: '9' })];
      mockGetMyReceivedReview.mockResolvedValue(reviews);

      const { result, queryClient } = await renderHookWithProviders(() =>
        useGetReviews('receive', '99', { myMemberId })
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockGetMyReceivedReview).toHaveBeenCalled();
      expect(mockGetReceiveReview).not.toHaveBeenCalled();
      expect(result.current.data).toEqual(reviews);
      expect(queryClient.getQueryState(['reviews', 'receive', 'current'])).toBeDefined();
    });

    it('내 정보가 아직 없으면 쿼리가 비활성화된다', async () => {
      myMemberId = undefined;

      const { result } = await renderHookWithProviders(() =>
        useGetReviews('receive', '3', { myMemberId })
      );

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockGetReceiveReview).not.toHaveBeenCalled();
      expect(mockGetMyReceivedReview).not.toHaveBeenCalled();
    });

    it('다른 사람 memberId면 getReceiveReview를 호출하고 데이터를 반환한다', async () => {
      const reviews = [makeReview()];
      mockGetReceiveReview.mockResolvedValue(reviews);

      const { result } = await renderHookWithProviders(() =>
        useGetReviews('receive', '3', { myMemberId })
      );

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockGetReceiveReview).toHaveBeenCalledWith('3');
      expect(mockGetTossReview).not.toHaveBeenCalled();
      expect(result.current.data).toEqual(reviews);
    });

    it('memberId가 없으면 쿼리가 비활성화된다', async () => {
      const { result } = await renderHookWithProviders(() =>
        useGetReviews('receive', undefined, { myMemberId })
      );

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockGetReceiveReview).not.toHaveBeenCalled();
    });

    it('memberId가 "undefined" 문자열이면 쿼리가 비활성화된다', async () => {
      const { result } = await renderHookWithProviders(() =>
        useGetReviews('receive', 'undefined', { myMemberId })
      );

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockGetReceiveReview).not.toHaveBeenCalled();
    });

    it('API 실패 시 error 상태가 된다', async () => {
      mockGetReceiveReview.mockRejectedValue(new Error('Server error'));

      const { result } = await renderHookWithProviders(() =>
        useGetReviews('receive', '3', { myMemberId })
      );

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error).toBeTruthy();
    });

    it('queryKey가 [reviews, receive, memberId]이다', async () => {
      mockGetReceiveReview.mockResolvedValue([makeReview()]);

      const { queryClient } = await renderHookWithProviders(() =>
        useGetReviews('receive', '7', { myMemberId })
      );

      await waitFor(() =>
        expect(queryClient.getQueryState(['reviews', 'receive', '7'])).toBeDefined()
      );
    });
  });

  describe('toss 모드', () => {
    it('memberId 없이도 getTossReview를 호출하고 데이터를 반환한다', async () => {
      const reviews = [makeReview({ reviewId: '2' })];
      mockGetTossReview.mockResolvedValue(reviews);

      const { result } = await renderHookWithProviders(() => useGetReviews('toss'));

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(mockGetTossReview).toHaveBeenCalled();
      expect(mockGetReceiveReview).not.toHaveBeenCalled();
      expect(result.current.data).toEqual(reviews);
    });

    it('API 실패 시 error 상태가 된다', async () => {
      mockGetTossReview.mockRejectedValue(new Error('Network error'));

      const { result } = await renderHookWithProviders(() => useGetReviews('toss'));

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error).toBeTruthy();
    });

    it('queryKey가 채팅방 화면과 같은 [reviews, toss]이다(#741)', async () => {
      mockGetTossReview.mockResolvedValue([]);

      const { queryClient } = await renderHookWithProviders(() => useGetReviews('toss', '5'));

      await waitFor(() => expect(queryClient.getQueryState(['reviews', 'toss'])).toBeDefined());
    });

    it('options.enabled가 false이면 조회하지 않는다(비활성 탭 조회 제한)', async () => {
      const { result } = await renderHookWithProviders(() =>
        useGetReviews('toss', undefined, { enabled: false })
      );

      expect(result.current.fetchStatus).toBe('idle');
      expect(mockGetTossReview).not.toHaveBeenCalled();
    });

    it('options를 생략하면 기존과 동일하게 조회한다(하위 호환)', async () => {
      mockGetTossReview.mockResolvedValue([]);

      const { result } = await renderHookWithProviders(() => useGetReviews('toss'));

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(mockGetTossReview).toHaveBeenCalled();
    });
  });
});
