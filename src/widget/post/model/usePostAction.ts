import { useState, useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { useGetItem, useDeletePost } from '~/entity/post';
import { useTradeRequest } from '~/widget/post/model/useTradeRequest';
import { useChatEntry } from '~/entity/chat';
import { checkIsMyPost } from '~/shared/lib/userUtils';
import { useCreateReview } from '~/entity/reviews';
import { usePullToRefresh } from '~/shared/model/usePullToRefresh';
import { useSingleFlight } from '~/shared/lib/useSingleFlight';

interface UsePostPageLogicParams {
  readonly id: string;
  readonly review?: string;
}

export const usePostAction = ({ id, review }: UsePostPageLogicParams) => {
  const router = useRouter();
  const { mutateAsync: createReview } = useCreateReview();
  const { data, isLoading, error, refetch } = useGetItem(id);
  const { deletePost, isLoading: isDeleting } = useDeletePost();
  const { rejoinChat, isLoading: isChatLoading } = useChatEntry();

  const [isReviewModalVisible, setIsReviewModalVisible] = useState(!!review);
  const [isDeleteAlertVisible, setIsDeleteAlertVisible] = useState(false);

  const [reviewLight, setReviewLight] = useState<number>(60);
  const [reviewContents, setReviewContents] = useState('');
  // 연타하면 같은 후기가 두 번 만들어진다. state는 렌더 전까지 반영되지 않아
  // 같은 프레임의 연속 탭을 못 막으므로 ref로 잠그고, state는 버튼 표시에만 쓴다.
  const isSubmittingReviewRef = useRef(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const [isMyPost, setIsMyPost] = useState(false);
  const { refreshing, onRefresh } = usePullToRefresh(refetch);

  const tradeRequest = useTradeRequest({
    productId: data?.id,
    sellerId: data?.member.memberId,
  });

  const modalHandlers = {
    openReviewModal: useCallback(() => setIsReviewModalVisible(true), []),
    closeReviewModal: useCallback(() => setIsReviewModalVisible(false), []),
    closeDeleteAlert: useCallback(() => setIsDeleteAlertVisible(false), []),
  };

  const reviewHandlers = {
    onLightChange: useCallback((light: number) => setReviewLight(light), []),
    onContentsChange: useCallback((contents: string) => setReviewContents(contents), []),
    onAnimationComplete: useCallback(() => {
      setReviewLight(60);
      setReviewContents('');
    }, []),
    onSubmit: useCallback(
      async (light: number, contents: string) => {
        if (!id || !data || isSubmittingReviewRef.current) return;

        isSubmittingReviewRef.current = true;
        setIsSubmittingReview(true);
        try {
          await createReview({
            productId: data.id,
            // 이 화면에는 거래 상대 정보가 없어 글 작성자를 대상으로 보낸다.
            // 내 글이면 대상이 나가 되므로 리뷰 작성 버튼 자체를 노출하지 않는다
            otherMemberId: data.member.memberId,
            content: contents,
            light: light,
          });
          Toast.show({
            type: 'success',
            text1: '리뷰가 성공적으로 작성되었습니다.',
          });
          setIsReviewModalVisible(false);
        } catch (error) {
          Toast.show({
            type: 'error',
            text1: '리뷰 작성 실패',
            text2: error instanceof Error ? error.message : '리뷰 작성 중 오류가 발생했습니다.',
          });
        } finally {
          isSubmittingReviewRef.current = false;
          setIsSubmittingReview(false);
        }
      },
      [id, data, createReview]
    ),
  };

  const navigationHandlers = {
    goToEdit: useCallback(() => {
      if (!id) return;
      // 서버가 예약 중·거래 완료 글의 수정을 409로 거절하므로(Gwangsan-Server#503) 입력 전에 막는다
      if (data?.isReserved || data?.isCompleted) {
        Toast.show({
          type: 'error',
          text1: '수정할 수 없어요',
          text2: data.isReserved
            ? '예약 중인 게시글은 수정할 수 없습니다. 예약을 취소한 후 다시 시도해 주세요.'
            : '거래가 완료된 게시글은 수정할 수 없습니다.',
        });
        return;
      }
      router.push(`/write?id=${id}`);
    }, [id, data, router]),
    goToReport: useCallback(() => {
      if (!data) return;
      router.push(`/report?productId=${data.id}&memberId=${data.member.memberId}`);
    }, [data, router]),
    goToChat: useCallback(async () => {
      if (data?.id) {
        await rejoinChat(data.id);
      }
    }, [data, rejoinChat]),
  };

  // 확인 버튼을 연타하면 같은 삭제 요청이 두 번 나간다. isLoading은 다음 렌더 전까지 반영되지 않는다.
  const confirmDelete = useSingleFlight(() => {
    if (!data) return;
    setIsDeleteAlertVisible(false);
    deletePost(data.id, data.type, data.mode);
  });

  const actionHandlers = {
    onDelete: useCallback(() => {
      if (!data) return;
      if (data.isReserved) {
        Toast.show({
          type: 'error',
          text1: '삭제할 수 없어요',
          text2: '예약 중인 게시글은 삭제할 수 없습니다. 예약을 취소한 후 다시 시도해 주세요.',
        });
        return;
      }
      setIsDeleteAlertVisible(true);
    }, [data]),
    onConfirmDelete: confirmDelete,
    onTradeRequest: tradeRequest.hasPendingRequest
      ? tradeRequest.handleWithdrawTradeRequest
      : tradeRequest.handleTradeRequest,
    onRefresh,
  };

  useEffect(() => {
    const updateIsMyPost = async () => {
      if (data) {
        const result = await checkIsMyPost(data.member.memberId);
        setIsMyPost(result);
      }
    };
    updateIsMyPost();
  }, [data]);

  const computedValues = {
    headerTitle:
      data?.mode === 'RECEIVER'
        ? data.type === 'OBJECT'
          ? '필요해요'
          : '해주세요'
        : data?.type === 'OBJECT'
          ? '팔아요'
          : '할 수 있어요',
    canTrade: data?.mode === 'RECEIVER' && data?.isCompletable && !data?.isCompleted,
    isTradeButtonDisabled:
      tradeRequest.isLoading ||
      tradeRequest.isWithdrawing ||
      data?.isCompleted ||
      (!data?.isCompletable && !tradeRequest.hasPendingRequest),
    tradeButtonText: tradeRequest.isLoading
      ? '신청 중...'
      : tradeRequest.isWithdrawing
        ? '취소 중...'
        : data?.isCompleted
          ? '거래완료됨'
          : tradeRequest.hasPendingRequest
            ? '요청 취소'
            : '거래신청',
  };

  return {
    data,
    isLoading,
    error,
    isMyPost,
    refreshing,
    isDeleting,
    isReviewModalVisible,
    isDeleteAlertVisible,
    reviewLight,
    reviewContents,
    isSubmittingReview,
    isChatLoading,
    isTradeRequestLoading: tradeRequest.isLoading,
    modalHandlers,
    reviewHandlers,
    navigationHandlers,
    actionHandlers,
    computedValues,
  };
};
