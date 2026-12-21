import { act, waitFor } from '@testing-library/react-native';
import { renderHookWithProviders } from '~/test-utils';
import { usePostAction } from '../usePostAction';
import { useGetItem, useDeletePost } from '~/entity/post';
import { createReview } from '~/entity/reviews/api/createReview';
import { useTradeRequest } from '~/widget/post/model/useTradeRequest';
import { useChatEntry } from '~/entity/chat/model/useChatEntry';
import { checkIsMyPost } from '~/shared/lib/userUtils';
import Toast from 'react-native-toast-message';

jest.mock('~/entity/post', () => ({
  useGetItem: jest.fn(),
  useDeletePost: jest.fn(),
}));
jest.mock('~/entity/reviews/api/createReview', () => ({ createReview: jest.fn() }));
jest.mock('~/widget/post/model/useTradeRequest', () => ({ useTradeRequest: jest.fn() }));
jest.mock('~/entity/chat/model/useChatEntry', () => ({ useChatEntry: jest.fn() }));
jest.mock('~/shared/lib/userUtils', () => ({ checkIsMyPost: jest.fn() }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

const mockUseGetItem = useGetItem as jest.Mock;
const mockUseDeletePost = useDeletePost as jest.Mock;
const mockUseTradeRequest = useTradeRequest as jest.Mock;
const mockUseChatEntry = useChatEntry as jest.Mock;
const mockCheckIsMyPost = checkIsMyPost as jest.Mock;
const mockCreateReview = createReview as jest.Mock;

const makePostData = (overrides = {}) => ({
  id: 1,
  title: '테스트 게시글',
  content: '내용',
  type: 'OBJECT',
  mode: 'GIVER',
  isCompletable: true,
  isCompleted: false,
  member: { memberId: 42 },
  ...overrides,
});

const setupMocks = (dataOverrides = {}) => {
  mockUseGetItem.mockReturnValue({
    data: makePostData(dataOverrides),
    isLoading: false,
    error: null,
    refetch: jest.fn(),
  });
  mockUseDeletePost.mockReturnValue({ deletePost: jest.fn(), isLoading: false });
  mockUseTradeRequest.mockReturnValue({
    handleTradeRequest: jest.fn(),
    handleWithdrawTradeRequest: jest.fn(),
    isLoading: false,
    isWithdrawing: false,
    hasPendingRequest: false,
  });
  mockUseChatEntry.mockReturnValue({ rejoinChat: jest.fn(), isLoading: false });
  mockCheckIsMyPost.mockResolvedValue(false);
};

beforeEach(() => {
  jest.clearAllMocks();
  setupMocks();
});

describe('usePostAction', () => {
  describe('초기 상태', () => {
    it('isMyPost 초기값이 false이다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await waitFor(() => expect(mockCheckIsMyPost).toHaveBeenCalled());
      expect(result.current.isMyPost).toBe(false);
    });

    it('data가 있으면 checkIsMyPost를 호출한다', async () => {
      mockCheckIsMyPost.mockResolvedValue(true);

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await waitFor(() => expect(result.current.isMyPost).toBe(true));
      expect(mockCheckIsMyPost).toHaveBeenCalledWith(42);
    });
  });

  describe('computedValues', () => {
    it('mode=RECEIVER, type=OBJECT이면 headerTitle이 "필요해요"이다', async () => {
      setupMocks({ mode: 'RECEIVER', type: 'OBJECT' });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.headerTitle).toBe('필요해요');
    });

    it('mode=RECEIVER, type=SERVICE이면 headerTitle이 "해주세요"이다', async () => {
      setupMocks({ mode: 'RECEIVER', type: 'SERVICE' });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.headerTitle).toBe('해주세요');
    });

    it('mode=GIVER, type=OBJECT이면 headerTitle이 "팔아요"이다', async () => {
      setupMocks({ mode: 'GIVER', type: 'OBJECT' });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.headerTitle).toBe('팔아요');
    });

    it('mode=GIVER, type=SERVICE이면 headerTitle이 "할 수 있어요"이다', async () => {
      setupMocks({ mode: 'GIVER', type: 'SERVICE' });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.headerTitle).toBe('할 수 있어요');
    });

    it('mode=RECEIVER, isCompletable=true, isCompleted=false이면 canTrade가 true이다', async () => {
      setupMocks({ mode: 'RECEIVER', isCompletable: true, isCompleted: false });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.canTrade).toBe(true);
    });

    it('isCompleted=true이면 canTrade가 false이다', async () => {
      setupMocks({ mode: 'RECEIVER', isCompletable: true, isCompleted: true });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.canTrade).toBe(false);
    });

    it('isCompletable=false이면 canTrade가 false이다', async () => {
      setupMocks({ mode: 'RECEIVER', isCompletable: false, isCompleted: false });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.canTrade).toBe(false);
    });

    it('mode=GIVER이면 canTrade가 false이다', async () => {
      setupMocks({ mode: 'GIVER', isCompletable: true, isCompleted: false });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.canTrade).toBe(false);
    });

    it('tradeRequest.isLoading가 true이면 tradeButtonText가 "신청 중..."이고 버튼이 비활성화된다', async () => {
      setupMocks();
      mockUseTradeRequest.mockReturnValue({
        handleTradeRequest: jest.fn(),
        handleWithdrawTradeRequest: jest.fn(),
        isLoading: true,
        isWithdrawing: false,
        hasPendingRequest: false,
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.tradeButtonText).toBe('신청 중...');
      expect(result.current.computedValues.isTradeButtonDisabled).toBe(true);
    });

    it('tradeRequest.isWithdrawing이 true이면 tradeButtonText가 "취소 중..."이고 버튼이 비활성화된다', async () => {
      setupMocks();
      mockUseTradeRequest.mockReturnValue({
        handleTradeRequest: jest.fn(),
        handleWithdrawTradeRequest: jest.fn(),
        isLoading: false,
        isWithdrawing: true,
        hasPendingRequest: true,
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.tradeButtonText).toBe('취소 중...');
      expect(result.current.computedValues.isTradeButtonDisabled).toBe(true);
    });

    it('tradeRequest.hasPendingRequest가 true이면 tradeButtonText가 "요청 취소"이고 버튼은 활성화된 채 유지된다', async () => {
      setupMocks({ isCompletable: false });
      mockUseTradeRequest.mockReturnValue({
        handleTradeRequest: jest.fn(),
        handleWithdrawTradeRequest: jest.fn(),
        isLoading: false,
        isWithdrawing: false,
        hasPendingRequest: true,
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.computedValues.tradeButtonText).toBe('요청 취소');
      expect(result.current.computedValues.isTradeButtonDisabled).toBe(false);
    });

    it('actionHandlers.onTradeRequest는 hasPendingRequest가 true이면 handleWithdrawTradeRequest를 사용한다', async () => {
      setupMocks({ isCompletable: false });
      const mockHandleTradeRequest = jest.fn();
      const mockHandleWithdrawTradeRequest = jest.fn();
      mockUseTradeRequest.mockReturnValue({
        handleTradeRequest: mockHandleTradeRequest,
        handleWithdrawTradeRequest: mockHandleWithdrawTradeRequest,
        isLoading: false,
        isWithdrawing: false,
        hasPendingRequest: true,
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.actionHandlers.onTradeRequest).toBe(mockHandleWithdrawTradeRequest);
    });

    it('actionHandlers.onTradeRequest는 hasPendingRequest가 false이면 handleTradeRequest를 사용한다', async () => {
      setupMocks();
      const mockHandleTradeRequest = jest.fn();
      const mockHandleWithdrawTradeRequest = jest.fn();
      mockUseTradeRequest.mockReturnValue({
        handleTradeRequest: mockHandleTradeRequest,
        handleWithdrawTradeRequest: mockHandleWithdrawTradeRequest,
        isLoading: false,
        isWithdrawing: false,
        hasPendingRequest: false,
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      expect(result.current.actionHandlers.onTradeRequest).toBe(mockHandleTradeRequest);
    });
  });

  describe('modalHandlers', () => {
    it('openReviewModal / closeReviewModal이 isReviewModalVisible을 토글한다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.modalHandlers.openReviewModal());
      expect(result.current.isReviewModalVisible).toBe(true);

      await act(() => result.current.modalHandlers.closeReviewModal());
      expect(result.current.isReviewModalVisible).toBe(false);
    });

    it('review prop이 있으면 isReviewModalVisible 초기값이 true이다', async () => {
      const { result } = await renderHookWithProviders(() =>
        usePostAction({ id: '1', review: 'some-review' })
      );

      expect(result.current.isReviewModalVisible).toBe(true);
    });
  });

  describe('reviewHandlers', () => {
    it('onSubmit 성공 시 성공 Toast를 표시하고 모달을 닫는다', async () => {
      mockCreateReview.mockResolvedValue({});

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.modalHandlers.openReviewModal());

      await act(async () => {
        await result.current.reviewHandlers.onSubmit(80, '좋았어요');
      });

      expect(mockCreateReview).toHaveBeenCalledWith(
        {
          productId: 1,
          otherMemberId: 42,
          content: '좋았어요',
          light: 80,
        },
        expect.anything()
      );
      expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }));
      expect(result.current.isReviewModalVisible).toBe(false);
    });

    it('제출이 끝나기 전에 다시 호출하면 후기를 한 번만 만든다', async () => {
      let resolveCreate: () => void = () => {};
      mockCreateReview.mockReturnValue(new Promise<void>((resolve) => (resolveCreate = resolve)));

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      let first: Promise<void> = Promise.resolve();
      let second: Promise<void> = Promise.resolve();
      await act(() => {
        first = result.current.reviewHandlers.onSubmit(80, '좋았어요');
        second = result.current.reviewHandlers.onSubmit(80, '좋았어요');
      });

      expect(result.current.isSubmittingReview).toBe(true);

      await act(async () => {
        resolveCreate();
        await Promise.all([first, second]);
      });

      expect(mockCreateReview).toHaveBeenCalledTimes(1);
      expect(result.current.isSubmittingReview).toBe(false);
    });

    it('제출이 실패하면 잠금을 풀어 다시 제출할 수 있다', async () => {
      mockCreateReview.mockRejectedValueOnce(new Error('리뷰 실패')).mockResolvedValueOnce({});

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        await result.current.reviewHandlers.onSubmit(80, '좋았어요');
      });
      await act(async () => {
        await result.current.reviewHandlers.onSubmit(80, '좋았어요');
      });

      expect(mockCreateReview).toHaveBeenCalledTimes(2);
    });

    it('onSubmit 실패 시 에러 Toast를 표시한다', async () => {
      mockCreateReview.mockRejectedValue(new Error('리뷰 실패'));

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        await result.current.reviewHandlers.onSubmit(80, '좋았어요');
      });

      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error', text1: '리뷰 작성 실패' })
      );
    });

    it('data가 없으면 onSubmit이 createReview를 호출하지 않는다', async () => {
      mockUseGetItem.mockReturnValue({
        data: null,
        isLoading: false,
        error: null,
        refetch: jest.fn(),
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        await result.current.reviewHandlers.onSubmit(80, '좋았어요');
      });

      expect(mockCreateReview).not.toHaveBeenCalled();
    });

    it('onSubmit 실패 시 Error가 아닌 값이 reject되면 기본 에러 메시지를 표시한다', async () => {
      mockCreateReview.mockRejectedValue('알 수 없는 문자열 에러');

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        await result.current.reviewHandlers.onSubmit(80, '좋았어요');
      });

      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          text1: '리뷰 작성 실패',
          text2: '리뷰 작성 중 오류가 발생했습니다.',
        })
      );
    });

    it('onLightChange / onContentsChange로 값을 업데이트한다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.reviewHandlers.onLightChange(90));
      expect(result.current.reviewLight).toBe(90);

      await act(() => result.current.reviewHandlers.onContentsChange('리뷰 내용'));
      expect(result.current.reviewContents).toBe('리뷰 내용');
    });

    it('onAnimationComplete이 reviewLight를 60으로, reviewContents를 빈 문자열로 초기화한다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.reviewHandlers.onLightChange(90));
      await act(() => result.current.reviewHandlers.onContentsChange('내용'));
      await act(() => result.current.reviewHandlers.onAnimationComplete());

      expect(result.current.reviewLight).toBe(60);
      expect(result.current.reviewContents).toBe('');
    });
  });

  describe('navigationHandlers', () => {
    it('goToEdit가 id로 write 페이지로 이동한다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.navigationHandlers.goToEdit());

      expect(mockPush).toHaveBeenCalledWith('/write?id=1');
    });

    it('예약 중인 게시글이면 수정 화면으로 가지 않고 안내 Toast를 표시한다', async () => {
      setupMocks({ isReserved: true });
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.navigationHandlers.goToEdit());

      expect(mockPush).not.toHaveBeenCalled();
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          text1: '수정할 수 없어요',
          text2: '예약 중인 게시글은 수정할 수 없습니다. 예약을 취소한 후 다시 시도해 주세요.',
        })
      );
    });

    it('거래 완료된 게시글이면 수정 화면으로 가지 않고 안내 Toast를 표시한다', async () => {
      setupMocks({ isCompleted: true });
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.navigationHandlers.goToEdit());

      expect(mockPush).not.toHaveBeenCalled();
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          text1: '수정할 수 없어요',
          text2: '거래가 완료된 게시글은 수정할 수 없습니다.',
        })
      );
    });

    it('id가 없으면 goToEdit이 router.push를 호출하지 않는다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '' }));

      await act(() => result.current.navigationHandlers.goToEdit());

      expect(mockPush).not.toHaveBeenCalled();
    });

    it('goToReport가 productId/memberId를 붙여 신고 페이지로 이동한다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.navigationHandlers.goToReport());

      expect(mockPush).toHaveBeenCalledWith('/report?productId=1&memberId=42');
    });

    it('게시글 데이터가 없으면 goToReport가 router.push를 호출하지 않는다', async () => {
      mockUseGetItem.mockReturnValue({
        data: undefined,
        isLoading: false,
        error: null,
        refetch: jest.fn(),
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.navigationHandlers.goToReport());

      expect(mockPush).not.toHaveBeenCalled();
    });

    it('goToChat이 rejoinChat을 data.id로 호출한다', async () => {
      const mockRejoinChat = jest.fn().mockResolvedValue({});
      mockUseChatEntry.mockReturnValue({ rejoinChat: mockRejoinChat, isLoading: false });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        await result.current.navigationHandlers.goToChat();
      });

      expect(mockRejoinChat).toHaveBeenCalledWith(1);
    });

    it('goToChat이 data가 없으면 rejoinChat을 호출하지 않는다', async () => {
      const mockRejoinChat = jest.fn();
      mockUseChatEntry.mockReturnValue({ rejoinChat: mockRejoinChat, isLoading: false });
      mockUseGetItem.mockReturnValue({
        data: null,
        isLoading: false,
        error: null,
        refetch: jest.fn(),
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        await result.current.navigationHandlers.goToChat();
      });

      expect(mockRejoinChat).not.toHaveBeenCalled();
    });
  });

  describe('actionHandlers.onDelete', () => {
    it('data가 있으면 onDelete 호출 시 isDeleteAlertVisible이 true가 된다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.actionHandlers.onDelete());

      expect(result.current.isDeleteAlertVisible).toBe(true);
    });

    it('삭제 확인 AlertModal에서 onConfirmDelete를 호출하면 deletePost를 data.id, data.type, data.mode로 호출하고 알럿을 닫는다', async () => {
      const mockDeletePost = jest.fn();
      mockUseDeletePost.mockReturnValue({ deletePost: mockDeletePost, isLoading: false });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.actionHandlers.onDelete());
      await act(() => result.current.actionHandlers.onConfirmDelete());

      expect(mockDeletePost).toHaveBeenCalledWith(1, 'OBJECT', 'GIVER');
      expect(result.current.isDeleteAlertVisible).toBe(false);
    });

    it('onConfirmDelete를 연달아 호출해도 deletePost는 한 번만 호출된다', async () => {
      const mockDeletePost = jest.fn();
      mockUseDeletePost.mockReturnValue({ deletePost: mockDeletePost, isLoading: false });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.actionHandlers.onDelete());
      await act(() => {
        result.current.actionHandlers.onConfirmDelete();
        result.current.actionHandlers.onConfirmDelete();
      });

      expect(mockDeletePost).toHaveBeenCalledTimes(1);
    });

    it('modalHandlers.closeDeleteAlert를 호출하면 isDeleteAlertVisible이 false가 된다', async () => {
      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.actionHandlers.onDelete());
      await act(() => result.current.modalHandlers.closeDeleteAlert());

      expect(result.current.isDeleteAlertVisible).toBe(false);
    });

    it('data가 없으면 아무것도 하지 않는다', async () => {
      mockUseGetItem.mockReturnValue({
        data: null,
        isLoading: false,
        error: null,
        refetch: jest.fn(),
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.actionHandlers.onDelete());

      expect(result.current.isDeleteAlertVisible).toBe(false);
    });

    it('예약 중인 게시글이면 삭제 확인창을 열지 않고 안내 Toast를 표시한다', async () => {
      setupMocks({ isReserved: true });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.actionHandlers.onDelete());

      expect(result.current.isDeleteAlertVisible).toBe(false);
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          text1: '삭제할 수 없어요',
          text2: '예약 중인 게시글은 삭제할 수 없습니다. 예약을 취소한 후 다시 시도해 주세요.',
        })
      );
    });

    it('예약 중이 아니면 정상적으로 삭제 확인창을 연다', async () => {
      setupMocks({ isReserved: false });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(() => result.current.actionHandlers.onDelete());

      expect(result.current.isDeleteAlertVisible).toBe(true);
      expect(Toast.show).not.toHaveBeenCalled();
    });
  });

  describe('actionHandlers.onRefresh', () => {
    it('refetch를 호출하고 refreshing 상태를 처리한다', async () => {
      const mockRefetch = jest.fn().mockResolvedValue({});
      mockUseGetItem.mockReturnValue({
        data: makePostData(),
        isLoading: false,
        error: null,
        refetch: mockRefetch,
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        await result.current.actionHandlers.onRefresh();
      });

      expect(mockRefetch).toHaveBeenCalled();
      expect(result.current.refreshing).toBe(false);
    });

    it('refetch가 실패해도 finally에서 refreshing이 false로 리셋된다', async () => {
      const mockRefetch = jest.fn().mockRejectedValue(new Error('network error'));
      mockUseGetItem.mockReturnValue({
        data: makePostData(),
        isLoading: false,
        error: null,
        refetch: mockRefetch,
      });

      const { result } = await renderHookWithProviders(() => usePostAction({ id: '1' }));

      await act(async () => {
        try {
          await result.current.actionHandlers.onRefresh();
        } catch {
          // expected
        }
      });

      expect(result.current.refreshing).toBe(false);
    });
  });
});
