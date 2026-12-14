import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';
import { useRequestTrade, useWithdrawTrade } from '~/entity/post';
import { useChatEntry } from '~/entity/chat';
import { logger } from '~/shared/lib/logger';
import { useSingleFlight } from '~/shared/lib/useSingleFlight';

interface UseTradeRequestOptions {
  readonly productId?: number;
  readonly sellerId?: number;
}

interface UseTradeRequestReturn {
  readonly handleTradeRequest: () => Promise<void>;
  readonly handleWithdrawTradeRequest: () => Promise<void>;
  readonly isLoading: boolean;
  readonly isWithdrawing: boolean;
  readonly hasPendingRequest: boolean;
}

// GET /post/{post_id}의 isCompletable은 PENDING 거래 완료 요청 여부를 반영하지 않는다
// (School-of-Company/Gwangsan-Server#366). 이 화면은 그 신호를 서버에서 받을 수 없어,
// "내가 방금 보낸 요청이 아직 대기중"이라는 사실만 로컬에 기록해 버튼을 신청/취소로 전환한다.
// 실제 취소는 DELETE /post/trade(School-of-Company/Gwangsan-Server#367)로 처리한다.
const getPendingRequestStorageKey = (productId: number) => `tradeRequestPending:${productId}`;

const getHasPendingRequest = async (productId: number): Promise<boolean> => {
  try {
    return (await AsyncStorage.getItem(getPendingRequestStorageKey(productId))) === 'true';
  } catch {
    return false;
  }
};

const savePendingRequest = async (productId: number, pending: boolean): Promise<void> => {
  try {
    if (pending) {
      await AsyncStorage.setItem(getPendingRequestStorageKey(productId), 'true');
    } else {
      await AsyncStorage.removeItem(getPendingRequestStorageKey(productId));
    }
  } catch {
    // 저장 실패해도 서버 요청 자체는 이미 처리된 상태라 무시한다
  }
};

export const useTradeRequest = ({
  productId,
  sellerId,
}: UseTradeRequestOptions): UseTradeRequestReturn => {
  const [isLoading, setIsLoading] = useState(false);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  const [hasPendingRequest, setHasPendingRequest] = useState(false);
  const { navigateToChat, navigateToRoom } = useChatEntry();
  const { mutateAsync: requestTrade } = useRequestTrade();
  const { mutateAsync: withdrawTrade } = useWithdrawTrade();

  useEffect(() => {
    if (!productId) return;

    let isMounted = true;

    getHasPendingRequest(productId).then((pending) => {
      if (isMounted) {
        setHasPendingRequest(pending);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [productId]);

  // isLoading state는 렌더 전까지 반영되지 않아 같은 프레임의 연타를 못 막으므로 ref로 잠근다.
  const guardedTradeRequest = useSingleFlight(async () => {
    if (isLoading || hasPendingRequest) return;

    if (!productId || !sellerId) {
      logger.error('handleTradeRequest invalid params', { productId, sellerId });
      Toast.show({
        type: 'error',
        text1: '거래 신청 실패',
        text2: '상품 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.',
      });
      return;
    }

    try {
      setIsLoading(true);

      const response = await requestTrade({
        productId,
        otherMemberId: sellerId,
      });

      await savePendingRequest(productId, true);
      setHasPendingRequest(true);

      Toast.show({
        type: 'success',
        text1: '거래 신청이 전송되었습니다',
        text2: '채팅방에서 대화를 시작해보세요!',
      });

      try {
        if (response.roomId) {
          await navigateToRoom(response.roomId);
        } else {
          await navigateToChat(productId);
        }
      } catch (navigationError) {
        logger.error('Chat navigation failed', navigationError);
        Toast.show({
          type: 'info',
          text1: '채팅방 이동 중 오류가 발생했습니다',
          text2:
            navigationError instanceof Error
              ? navigationError.message
              : '채팅하기 버튼을 눌러 이동해주세요.',
        });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: '거래 신청 실패',
        text2: error instanceof Error ? error.message : '다시 시도해주세요.',
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  });

  const handleTradeRequest = useCallback(async () => {
    await guardedTradeRequest();
  }, [guardedTradeRequest]);

  const handleWithdrawTradeRequest = useCallback(async () => {
    if (isWithdrawing) return;

    if (!productId || !sellerId) {
      logger.error('handleWithdrawTradeRequest invalid params', { productId, sellerId });
      Toast.show({
        type: 'error',
        text1: '거래 신청 취소 실패',
        text2: '상품 정보를 불러오지 못했어요. 잠시 후 다시 시도해주세요.',
      });
      return;
    }

    try {
      setIsWithdrawing(true);

      await withdrawTrade({ productId, otherMemberId: sellerId });

      await savePendingRequest(productId, false);
      setHasPendingRequest(false);

      Toast.show({
        type: 'success',
        text1: '거래 신청을 취소했어요',
      });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: '거래 신청 취소 실패',
        text2: error instanceof Error ? error.message : '다시 시도해주세요.',
      });
      throw error;
    } finally {
      setIsWithdrawing(false);
    }
  }, [productId, sellerId, isWithdrawing, withdrawTrade]);

  return {
    handleTradeRequest,
    handleWithdrawTradeRequest,
    isLoading,
    isWithdrawing,
    hasPendingRequest,
  };
};
