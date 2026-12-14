import React, { memo, useCallback } from 'react';
import { View, Text } from 'react-native';
import { BottomSheetModalWrapper, Button } from '~/shared/ui';

interface TradeRequestModalProps {
  readonly isVisible: boolean;
  readonly onClose: () => void;
  readonly onTradeRequest: () => void;
  readonly onAnimationComplete?: () => void;
  readonly isLoading?: boolean;
}

const TradeRequestModalComponent: React.FC<TradeRequestModalProps> = ({
  isVisible,
  onClose,
  onTradeRequest,
  onAnimationComplete,
  isLoading = false,
}) => {
  // 요청이 끝날 때까지 모달을 열어 둬야 '요청 중...' 상태가 보이고 재탭이 막힌다.
  // 닫는 시점은 onTradeRequest를 처리하는 쪽이 성공 후에 정한다.
  const handleTradeRequest = useCallback(() => {
    onTradeRequest();
  }, [onTradeRequest]);

  return (
    <BottomSheetModalWrapper
      isVisible={isVisible}
      onClose={onClose}
      onAnimationComplete={onAnimationComplete}
      title=""
      hasHeader={false}
      height={220}>
      <View className="flex-1 justify-center gap-3">
        <Button variant="primary" onPress={handleTradeRequest} disabled={isLoading} width="w-full">
          <Text className="text-white">{isLoading ? '요청 중...' : '거래 요청'}</Text>
        </Button>

        <Button variant="neutral" onPress={onClose} disabled={isLoading} width="w-full">
          <Text className="text-gray-900">닫기</Text>
        </Button>
      </View>
    </BottomSheetModalWrapper>
  );
};

export const TradeRequestModal = memo(TradeRequestModalComponent);
TradeRequestModal.displayName = 'TradeRequestModal';
