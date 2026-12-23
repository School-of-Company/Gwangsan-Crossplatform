import React from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderWithProviders as render, getAllByType } from '~/test-utils';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useGetMyInformation } from '~/entity/profile/model/useGetMyInformation';
import { useChatRoomController } from '~/widget/chat/model/useChatRoomController';
import { useChatAction } from '~/widget/chat/model/useChatActions';
import { useTradeHandlers } from '~/widget/chat/model/useTradeHandlers';
import { useChatUIState } from '~/widget/chat/model/useChatUIState';
import { useMessageActions } from '~/widget/chat/model/useMessageActions';
import { useTradeRequest } from '~/widget/post/model/useTradeRequest';
import { useChatRoomData } from '~/entity/chat/model/useChatRoomData';
import { getMyReceivedReview, getTossReview } from '~/entity/reviews/api/getReviews';
import { useGetBlockList } from '~/entity/profile/model/useGetBlockList';
import { useBlockUser } from '~/entity/profile/model/useBlockUser';
import Toast from 'react-native-toast-message';
import { Keyboard } from 'react-native';
import ChatRoomPage from '../index';

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: jest.fn(),
}));

jest.mock('~/entity/profile/model/useGetMyInformation', () => ({
  useGetMyInformation: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 })),
}));

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

jest.mock('~/shared/lib/logger', () => ({
  logger: { error: jest.fn() },
}));

jest.mock('~/widget/chat/model/useChatRoomController', () => ({
  useChatRoomController: jest.fn(),
}));

jest.mock('~/widget/chat/model/useChatActions', () => ({
  useChatAction: jest.fn(),
}));

jest.mock('~/widget/chat/model/useTradeHandlers', () => ({
  useTradeHandlers: jest.fn(),
}));

jest.mock('~/widget/chat/model/useChatUIState', () => ({
  useChatUIState: jest.fn(),
}));

jest.mock('~/widget/chat/model/useMessageActions', () => ({
  useMessageActions: jest.fn(),
}));

jest.mock('~/shared/ui/AlertModal', () => ({
  AlertModal: ({ isVisible, message, confirmText, onConfirm, onCancel }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    if (!isVisible) return null;
    return (
      <View testID="alert-modal">
        <Text>{message}</Text>
        <TouchableOpacity testID="alert-modal-confirm" onPress={onConfirm}>
          <Text>{confirmText}</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="alert-modal-cancel" onPress={onCancel}>
          <Text>취소</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

// react-native-webview 네이티브 모듈은 Jest 환경에 없어 미니맵이 쓰는 지도 컴포넌트를 대체한다
jest.mock('~/view/chat/ui/ReservationLocationPage/KakaoMapMarkerWebView', () => {
  const { View } = require('react-native');
  return { KakaoMapMarkerWebView: () => <View testID="kakao-marker-map" /> };
});

jest.mock('~/entity/chat/model/useChatRoomData', () => ({
  useChatRoomData: jest.fn(),
}));

jest.mock('~/widget/post/model/useTradeRequest', () => ({
  useTradeRequest: jest.fn(),
}));

jest.mock('~/entity/reviews/api/getReviews', () => ({
  getMyReceivedReview: jest.fn(),
  getTossReview: jest.fn(),
}));

jest.mock('~/entity/profile/model/useGetBlockList', () => ({
  useGetBlockList: jest.fn(),
}));

jest.mock('~/entity/profile/model/useBlockUser', () => ({
  useBlockUser: jest.fn(),
}));

jest.mock('~/widget/chat/ui/ChatRoomHeader', () => ({
  ChatRoomHeader: () => {
    const { View } = require('react-native');
    return <View testID="chat-room-header" />;
  },
}));

jest.mock('~/widget/chat/ui/ChatRoomProductInfo', () => ({
  ChatRoomProductInfo: ({ title, gwangsan, trailing, onPress }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    return (
      <View testID="chat-room-product-info">
        <TouchableOpacity testID="chat-room-product-info-press" onPress={onPress}>
          <Text testID="chat-room-product-info-title">{title}</Text>
          <Text testID="chat-room-product-info-gwangsan">{gwangsan}</Text>
        </TouchableOpacity>
        {trailing}
      </View>
    );
  },
}));

jest.mock('~/widget/chat/ui/ChatRoomContent', () => ({
  ChatRoomContent: ({
    messages,
    onReviewButtonPress,
    showReviewButton,
    hasReviewedTrade,
    renderHeader,
    onScrollToEnd,
    onMyMessageLongPress,
    onProfilePress,
  }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    return (
      <View testID="chat-room-content">
        <TouchableOpacity testID="content-other-avatar" onPress={() => onProfilePress(42)}>
          <Text>avatar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          testID="content-my-message-long-press"
          onPress={() => onMyMessageLongPress?.({ messageId: 3, isMine: true })}>
          <Text>longPress</Text>
        </TouchableOpacity>
        {renderHeader()}
        <Text testID="message-count">{messages.length}</Text>
        <Text testID="show-review-button">{String(showReviewButton)}</Text>
        <Text testID="has-reviewed-trade">{String(hasReviewedTrade)}</Text>
        <TouchableOpacity testID="review-button" onPress={onReviewButtonPress}>
          <Text>review</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="content-scroll-to-end" onPress={onScrollToEnd}>
          <Text>scrollToEnd</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

jest.mock('~/widget/chat/ui/TradeRequestModal', () => ({
  TradeRequestModal: ({ isVisible, onClose, onTradeRequest, isLoading }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    return (
      <View testID="trade-request-modal">
        <Text testID="trade-request-modal-visible">{String(isVisible)}</Text>
        <Text testID="trade-request-modal-loading">{String(isLoading)}</Text>
        <TouchableOpacity testID="trade-request-confirm" onPress={onTradeRequest}>
          <Text>request</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="trade-request-close" onPress={onClose}>
          <Text>close</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

jest.mock('~/widget/chat/ui/ReservationConfirmModal', () => ({
  ReservationConfirmModal: ({ isVisible, onClose, onConfirm }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    return (
      <View testID="reservation-confirm-modal">
        <Text testID="reservation-confirm-modal-visible">{String(isVisible)}</Text>
        <TouchableOpacity testID="reservation-confirm-modal-confirm" onPress={onConfirm}>
          <Text>confirm</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="reservation-confirm-modal-close" onPress={onClose}>
          <Text>close</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

jest.mock('~/shared/ui/Header', () => ({
  Header: ({ headerTitle, connectionState }: any) => {
    const { View, Text } = require('react-native');
    return (
      <View testID="header">
        <Text testID="header-title">{headerTitle}</Text>
        <Text testID="header-connection">{connectionState}</Text>
      </View>
    );
  },
}));

jest.mock('~/widget/chat/ui/MessageActionOverlay', () => ({
  MessageActionOverlay: ({
    visible,
    anchor,
    canEdit,
    onEdit,
    onDelete,
    onClose,
    children,
  }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    if (!visible) return null;
    return (
      <View testID="message-action-overlay">
        <Text testID="overlay-anchor">{JSON.stringify(anchor)}</Text>
        <Text testID="overlay-can-edit">{String(canEdit)}</Text>
        {children}
        <TouchableOpacity testID="overlay-edit" onPress={onEdit} />
        <TouchableOpacity testID="overlay-delete" onPress={onDelete} />
        <TouchableOpacity testID="overlay-close" onPress={onClose} />
      </View>
    );
  },
}));

// 나머지 export는 위의 개별 모듈 mock을 그대로 다시 내보낸다
jest.mock('~/widget/chat', () => ({
  ...jest.requireActual('~/widget/chat'),
  MyMessage: ({ message }: any) => {
    const { Text } = require('react-native');
    return <Text testID="overlay-focused-message">{message.content}</Text>;
  },
  ChatInput: ({
    onSendMessage,
    disabled,
    onFocus,
    editingMessage,
    onSubmitEdit,
    onCancelEdit,
  }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    return (
      <View testID="chat-input">
        <Text testID="chat-input-editing">{editingMessage?.content ?? ''}</Text>
        <TouchableOpacity testID="chat-input-submit-edit" onPress={() => onSubmitEdit?.('수정')}>
          <Text>submitEdit</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="chat-input-cancel-edit" onPress={onCancelEdit}>
          <Text>cancelEdit</Text>
        </TouchableOpacity>
        <Text testID="chat-input-disabled">{String(disabled)}</Text>
        <TouchableOpacity testID="chat-input-send" onPress={() => onSendMessage('hi', [])}>
          <Text>send</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="chat-input-focus" onPress={onFocus}>
          <Text>focus</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

const mockUseLocalSearchParams = useLocalSearchParams as jest.Mock;
const mockUseRouter = useRouter as jest.Mock;
const mockUseGetMyInformation = useGetMyInformation as jest.Mock;
const mockRouterPush = jest.fn();
const mockRouterReplace = jest.fn();
const mockUseChatRoomController = useChatRoomController as jest.Mock;
const mockUseChatAction = useChatAction as jest.Mock;
const mockUseTradeHandlers = useTradeHandlers as jest.Mock;
const mockUseChatUIState = useChatUIState as jest.Mock;
const mockUseMessageActions = useMessageActions as jest.Mock;
const mockMessageActions = {
  menu: null as null | { message: any; anchor: any; canEdit: boolean },
  closeMenu: jest.fn(),
  selectEdit: jest.fn(),
  selectDelete: jest.fn(),
  editingMessage: null as { messageId: number; content: string } | null,
  isDeleteConfirmVisible: false,
  openMessageMenu: jest.fn(),
  cancelEdit: jest.fn(),
  submitEdit: jest.fn(),
  cancelDelete: jest.fn(),
  confirmDelete: jest.fn(),
};
const mockUseTradeRequest = useTradeRequest as jest.Mock;
const mockUseChatRoomData = useChatRoomData as jest.Mock;
const mockGetMyReceivedReview = getMyReceivedReview as jest.Mock;
const mockGetTossReview = getTossReview as jest.Mock;
const mockToastShow = Toast.show as jest.Mock;
const mockUseGetBlockList = useGetBlockList as jest.Mock;
const mockUseBlockUser = useBlockUser as jest.Mock;

const mockMarkRoomAsRead = jest.fn().mockResolvedValue(undefined);
const mockScrollToEnd = jest.fn();
const mockSendMessage = jest.fn();
const mockUnblockMutate = jest.fn();

const makeChatMessagesReturn = (overrides = {}) => ({
  flatListRef: { current: null },
  messages: [],
  otherUserInfo: { nickname: '상대방', id: 7 },
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
  connectionState: 'connected',
  isBlockedByOtherUser: false,
  messageHandlers: { sendMessage: mockSendMessage, renderMessage: jest.fn() },
  scrollToEnd: mockScrollToEnd,
  markRoomAsRead: mockMarkRoomAsRead,
  ...overrides,
});

const makeTradeHandlersReturn = (overrides = {}) => ({
  handleTradeAccept: jest.fn(),
  handleReservation: jest.fn(),
  handleCancelReservation: jest.fn(),
  handleTradeRequestButtonPress: jest.fn().mockResolvedValue(true),
  hasTradeRequest: false,
  shouldShowButtons: false,
  canWithdrawTradeRequest: false,
  isCompletingTrade: false,
  ...overrides,
});

const makeChatUIStateReturn = (overrides = {}) => ({
  tradeEmbedConfig: {
    shouldShow: false,
    product: null,
    showButtons: false,
    isLoading: false,
    otherPartyNickname: '상대방',
  },
  menuConfig: { shouldShowMenuButton: true, isProductLoading: false, isGiverMode: false },
  tradeRequestInfo: { productId: 1, sellerId: 7 },
  componentState: { hasMessages: false, canSendMessage: true, headerTitle: '상대방' },
  productInfoConfig: { shouldShow: true, title: '상품', gwangsan: 3000, imageUrl: undefined },
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockUseLocalSearchParams.mockReturnValue({ id: '10' });
  mockUseRouter.mockReturnValue({ push: mockRouterPush, replace: mockRouterReplace });
  mockUseGetMyInformation.mockReturnValue({ data: { memberId: 5 } });
  mockUseChatRoomController.mockReturnValue(makeChatMessagesReturn());
  mockUseChatAction.mockReturnValue({
    navigationHandlers: { goToProfile: jest.fn(), goToOtherUserProfile: jest.fn() },
    formatLastMessageDate: jest.fn(() => '방금 전'),
  });
  mockUseTradeHandlers.mockReturnValue(makeTradeHandlersReturn());
  mockUseChatUIState.mockReturnValue(makeChatUIStateReturn());
  mockUseMessageActions.mockReturnValue({ ...mockMessageActions });
  mockUseTradeRequest.mockReturnValue({
    handleTradeRequest: jest.fn().mockResolvedValue(undefined),
    isLoading: false,
  });
  mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: false } } });
  mockGetMyReceivedReview.mockResolvedValue([]);
  mockGetTossReview.mockResolvedValue([]);
  mockMarkRoomAsRead.mockClear().mockResolvedValue(undefined);
  mockUseGetBlockList.mockReturnValue({ data: [] });
  mockUseBlockUser.mockReturnValue({
    block: { mutate: jest.fn(), isPending: false },
    unblock: { mutate: mockUnblockMutate, isPending: false },
  });
});

describe('ChatRoomPage', () => {
  it('로딩 중일 때 ActivityIndicator를 표시한다', async () => {
    mockUseChatRoomController.mockReturnValue(makeChatMessagesReturn({ isLoading: true }));

    await render(<ChatRoomPage />);

    const { ActivityIndicator } = require('react-native');
    expect(getAllByType(ActivityIndicator).length).toBeGreaterThanOrEqual(1);
  });

  it('에러 상태일 때 한국어 오류 문구와 다시 시도 버튼을 표시하고, 누르면 다시 조회한다', async () => {
    const refetch = jest.fn();
    mockUseChatRoomController.mockReturnValue(makeChatMessagesReturn({ isError: true, refetch }));

    const { getByText } = await render(<ChatRoomPage />);

    expect(getByText('채팅방을 불러오지 못했습니다.')).toBeTruthy();
    await fireEvent.press(getByText('다시 시도'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('채팅방 조회가 404면 토스트를 띄우고 채팅 목록으로 돌려보낸다', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: undefined,
      error: Object.assign(new Error('해당하는 채팅방을 찾을 수 없습니다.'), { status: 404 }),
    });

    await render(<ChatRoomPage />);

    await waitFor(() => expect(mockRouterReplace).toHaveBeenCalledWith('/chatting'));
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'info', text1: '더 이상 존재하지 않는 채팅방입니다.' })
    );
  });

  it('상대방 아바타를 누르면 해당 사용자 id로 goToProfile을 호출한다', async () => {
    const goToProfile = jest.fn();
    mockUseChatAction.mockReturnValue({
      navigationHandlers: { goToProfile, goToOtherUserProfile: jest.fn() },
      formatLastMessageDate: jest.fn(() => '방금 전'),
    });

    const { getByTestId } = await render(<ChatRoomPage />);
    await fireEvent.press(getByTestId('content-other-avatar'));

    expect(goToProfile).toHaveBeenCalledWith(42);
  });

  it('헤더에 componentState.headerTitle을 표시한다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('header-title').props.children).toBe('상대방');
  });

  it('productInfoConfig.shouldShow가 true이면 물품 정보를 계속 표시한다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('chat-room-product-info-title').props.children).toBe('상품');
    expect(getByTestId('chat-room-product-info-gwangsan').props.children).toBe(3000);
  });

  it('productInfoConfig.shouldShow가 false이면 물품 정보를 표시하지 않는다', async () => {
    mockUseChatUIState.mockReturnValue(
      makeChatUIStateReturn({ productInfoConfig: { shouldShow: false, title: '' } })
    );

    const { queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('chat-room-product-info')).toBeNull();
  });

  it('거래가 완료되지 않으면 완료 배너를 표시하지 않는다', async () => {
    const { queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('trade-completed-banner')).toBeNull();
  });

  it('거래 완료 시 배너와 받은 후기 링크를 표시하고, 링크로 이동한다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: true } } });

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('trade-completed-banner')).toBeTruthy();
    expect(getByTestId('show-review-button').props.children).toBe('true');

    await fireEvent.press(getByTestId('received-reviews-link'));
    expect(mockRouterPush).toHaveBeenCalledWith('/reviews/5');
  });

  it('내 정보가 없으면 받은 후기 링크를 숨긴다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: true } } });
    mockUseGetMyInformation.mockReturnValue({ data: undefined });

    const { getByTestId, queryByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('trade-completed-banner')).toBeTruthy();
    expect(queryByTestId('received-reviews-link')).toBeNull();
  });

  it('거래요청 버튼을 누르면 거래 요청 모달이 열린다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('trade-request-modal-visible').props.children).toBe('false');
    await fireEvent.press(getByTestId('trade-request-button'));
    await waitFor(() =>
      expect(getByTestId('trade-request-modal-visible').props.children).toBe('true')
    );
  });

  it('거래 요청 확인 시 handleTradeRequest가 호출되고 모달이 닫힌다', async () => {
    const mockHandleTradeRequest = jest.fn().mockResolvedValue(undefined);
    mockUseTradeRequest.mockReturnValue({
      handleTradeRequest: mockHandleTradeRequest,
      isLoading: false,
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-request-button'));
    await fireEvent.press(getByTestId('trade-request-confirm'));

    await waitFor(() => expect(mockHandleTradeRequest).toHaveBeenCalled());
    await waitFor(() =>
      expect(getByTestId('trade-request-modal-visible').props.children).toBe('false')
    );
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'success',
        text1: '게시물 작성자에게 거래를 요청했어요!',
      })
    );
  });

  it('게시물 작성자에게는 예약하기 버튼이 노출되고, 누르면 예약 확인 바텀시트가 먼저 열린다', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: false } },
    });

    const { getByTestId, queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('trade-request-button')).toBeNull();
    expect(getByTestId('trade-seller-button')).toBeTruthy();

    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('false');

    await fireEvent.press(getByTestId('trade-seller-button'));

    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('true');
    expect(mockRouterPush).not.toHaveBeenCalled();
  });

  it('RECEIVER 게시글처럼 isSeller는 false여도 isAuthor가 true면 예약 컨트롤이 노출된다(#397)', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: {
        product: { id: 1, isCompleted: false, isSeller: false, isAuthor: true, isReserved: false },
      },
    });

    const { getByTestId, queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('trade-request-button')).toBeNull();
    expect(getByTestId('trade-seller-button')).toBeTruthy();
  });

  it('isSeller는 true여도 isAuthor가 false면(게시글 작성자가 아닌 Mode상 판매자) 예약 컨트롤 대신 거래요청 버튼이 노출된다(#397)', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: {
        product: { id: 1, isCompleted: false, isSeller: true, isAuthor: false, isReserved: false },
      },
    });

    const { getByTestId, queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('trade-seller-button')).toBeNull();
    expect(getByTestId('trade-request-button')).toBeTruthy();
  });

  it('키보드가 올라온 상태에서 예약하기를 누르면 키보드를 먼저 닫고, 키보드가 완전히 내려간 뒤에 바텀시트를 연다', async () => {
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    const listeners: Record<string, () => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation((event, cb) => {
      listeners[event as string] = cb as () => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof Keyboard.addListener>;
    });
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    // 채팅 입력창에 포커스되어 키보드가 올라온 상태를 재현한다
    await act(() => listeners.keyboardDidShow());

    await fireEvent.press(getByTestId('trade-seller-button'));

    expect(dismissSpy).toHaveBeenCalled();
    // 키보드가 아직 내려가지 않았으므로 바텀시트는 아직 열리지 않는다
    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('false');

    await act(() => listeners.keyboardDidHide());

    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('true');

    dismissSpy.mockRestore();
  });

  it('키보드가 내려가 있는 상태에서 예약하기를 누르면 Keyboard.dismiss 없이 바로 바텀시트를 연다', async () => {
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {});
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-seller-button'));

    expect(dismissSpy).not.toHaveBeenCalled();
    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('true');

    dismissSpy.mockRestore();
  });

  it('예약 확인 바텀시트에서 예약하기를 누르면 바텀시트가 닫히고 예약하기 페이지로 이동한다', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-seller-button'));
    await fireEvent.press(getByTestId('reservation-confirm-modal-confirm'));

    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('false');
    expect(mockRouterPush).toHaveBeenCalledWith('/chatting/10/reservation');
  });

  it('예약이 잡히면 게시물 작성자의 버튼이 예약 취소로 바뀌고 누르면 handleCancelReservation이 호출된다', async () => {
    const mockHandleCancelReservation = jest.fn();
    mockUseTradeHandlers.mockReturnValue(
      makeTradeHandlersReturn({ handleCancelReservation: mockHandleCancelReservation })
    );
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: true } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    const button = getByTestId('trade-seller-button');
    expect(button).toHaveTextContent('예약 취소');

    await fireEvent.press(button);

    expect(mockHandleCancelReservation).toHaveBeenCalled();
  });

  it('예약이 잡히면 거래완료 버튼이 예약취소 버튼 오른쪽에 노출되고, 누르면 handleTradeAccept가 호출된다', async () => {
    const mockHandleTradeAccept = jest.fn();
    mockUseTradeHandlers.mockReturnValue(
      makeTradeHandlersReturn({ handleTradeAccept: mockHandleTradeAccept })
    );
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: true } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    const completeButton = getByTestId('trade-complete-button');
    expect(completeButton).toHaveTextContent('거래완료');

    await fireEvent.press(completeButton);

    expect(mockHandleTradeAccept).toHaveBeenCalled();
  });

  it('거래완료 요청이 진행 중이면 거래완료 버튼이 비활성화된다', async () => {
    const mockHandleTradeAccept = jest.fn();
    mockUseTradeHandlers.mockReturnValue(
      makeTradeHandlersReturn({ handleTradeAccept: mockHandleTradeAccept, isCompletingTrade: true })
    );
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: true } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    const completeButton = getByTestId('trade-complete-button');
    expect(completeButton).toBeDisabled();

    await fireEvent.press(completeButton);

    expect(mockHandleTradeAccept).not.toHaveBeenCalled();
  });

  it('예약 전에는 거래완료 버튼이 노출되지 않는다', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: false } },
    });

    const { queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('trade-complete-button')).toBeNull();
  });

  describe('거래 완료 양측 동의', () => {
    it('작성자가 보낸 거래완료 요청이 대기 중이면 거래완료 대신 "요청함"이 보인다', async () => {
      const mockHandleTradeAccept = jest.fn();
      mockUseTradeHandlers.mockReturnValue(
        makeTradeHandlersReturn({
          handleTradeAccept: mockHandleTradeAccept,
          hasTradeRequest: true,
          canWithdrawTradeRequest: true,
        })
      );
      mockUseChatRoomData.mockReturnValue({
        data: { product: { id: 1, isCompleted: false, isAuthor: true, isReserved: true } },
      });

      const { getByTestId, queryByTestId } = await render(<ChatRoomPage />);

      expect(getByTestId('trade-complete-requested')).toHaveTextContent('요청함');
      expect(queryByTestId('trade-complete-button')).toBeNull();
      expect(getByTestId('trade-seller-button')).toHaveTextContent('예약 취소');
    });

    it('상대가 보낸 요청이 있으면 작성자에게는 거래완료 버튼이 그대로 보인다', async () => {
      mockUseTradeHandlers.mockReturnValue(
        makeTradeHandlersReturn({ hasTradeRequest: true, shouldShowButtons: true })
      );
      mockUseChatRoomData.mockReturnValue({
        data: { product: { id: 1, isCompleted: false, isAuthor: true, isReserved: true } },
      });

      const { getByTestId, queryByTestId } = await render(<ChatRoomPage />);

      expect(getByTestId('trade-complete-button')).toHaveTextContent('거래완료');
      expect(queryByTestId('trade-complete-requested')).toBeNull();
    });

    it.each([
      ['예약 중', true],
      ['예약 전', false],
    ])(
      '%s 작성자가 보낸 거래완료 요청을 상대방이 거래완료 버튼으로 확정한다',
      async (_label, isReserved) => {
        const mockHandleTradeAccept = jest.fn();
        mockUseTradeHandlers.mockReturnValue(
          makeTradeHandlersReturn({
            handleTradeAccept: mockHandleTradeAccept,
            hasTradeRequest: true,
            shouldShowButtons: true,
          })
        );
        mockUseChatRoomData.mockReturnValue({
          data: { product: { id: 1, isCompleted: false, isAuthor: false, isReserved } },
        });

        const { getByTestId, queryByTestId } = await render(<ChatRoomPage />);

        expect(queryByTestId('trade-request-button')).toBeNull();
        const confirmButton = getByTestId('trade-confirm-button');
        expect(confirmButton).toHaveTextContent('거래완료');

        await fireEvent.press(confirmButton);

        expect(mockHandleTradeAccept).toHaveBeenCalledTimes(1);
      }
    );

    it('확정 처리 중에는 상대방의 거래완료 버튼이 비활성화된다', async () => {
      mockUseTradeHandlers.mockReturnValue(
        makeTradeHandlersReturn({
          hasTradeRequest: true,
          shouldShowButtons: true,
          isCompletingTrade: true,
        })
      );
      mockUseChatRoomData.mockReturnValue({
        data: { product: { id: 1, isCompleted: false, isAuthor: false, isReserved: true } },
      });

      const { getByTestId } = await render(<ChatRoomPage />);

      expect(getByTestId('trade-confirm-button')).toBeDisabled();
    });

    it('예약 중이고 대기 요청이 없으면 상대방에게는 거래 버튼이 없다', async () => {
      mockUseChatRoomData.mockReturnValue({
        data: { product: { id: 1, isCompleted: false, isAuthor: false, isReserved: true } },
      });

      const { queryByTestId } = await render(<ChatRoomPage />);

      expect(queryByTestId('trade-confirm-button')).toBeNull();
      expect(queryByTestId('trade-request-button')).toBeNull();
    });
  });

  it('상대방은 이미 거래를 요청했다면 거래요청 버튼이 비활성화된다', async () => {
    mockUseTradeHandlers.mockReturnValue(makeTradeHandlersReturn({ hasTradeRequest: true }));
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: false, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('trade-request-button').props.accessibilityState.disabled).toBe(true);

    await fireEvent.press(getByTestId('trade-request-button'));

    expect(getByTestId('trade-request-modal-visible').props.children).toBe('false');
  });

  it('내가 보낸 요청이 대기중이어도 거래요청 버튼은 계속 활성화된 채로 노출된다', async () => {
    mockUseTradeHandlers.mockReturnValue(
      makeTradeHandlersReturn({ hasTradeRequest: true, canWithdrawTradeRequest: true })
    );
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: false, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    const button = getByTestId('trade-request-button');
    expect(button.props.accessibilityState.disabled).toBe(false);
    expect(button).toHaveTextContent('거래요청');
  });

  it('게시물 작성자가 예약을 잡으면 상대방에게는 거래요청 버튼이 노출되지 않는다', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: false, isReserved: true } },
    });

    const { queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('trade-request-button')).toBeNull();
  });

  it('예약이 취소되면 상대방에게 거래요청 버튼이 다시 노출된다', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: false, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('trade-request-button')).toBeTruthy();
  });

  it('거래요청 버튼을 누르면 handleTradeRequestButtonPress를 호출하고, true를 반환하면 거래 요청 모달이 열린다', async () => {
    const mockHandleTradeRequestButtonPress = jest.fn().mockResolvedValue(true);
    mockUseTradeHandlers.mockReturnValue(
      makeTradeHandlersReturn({
        hasTradeRequest: true,
        canWithdrawTradeRequest: true,
        handleTradeRequestButtonPress: mockHandleTradeRequestButtonPress,
      })
    );
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: false, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-request-button'));

    expect(mockHandleTradeRequestButtonPress).toHaveBeenCalled();
    await waitFor(() =>
      expect(getByTestId('trade-request-modal-visible').props.children).toBe('true')
    );
  });

  it('handleTradeRequestButtonPress가 false를 반환하면(하루 제한 또는 갱신 실패) 거래 요청 모달을 열지 않는다', async () => {
    const mockHandleTradeRequestButtonPress = jest.fn().mockResolvedValue(false);
    mockUseTradeHandlers.mockReturnValue(
      makeTradeHandlersReturn({
        hasTradeRequest: true,
        canWithdrawTradeRequest: true,
        handleTradeRequestButtonPress: mockHandleTradeRequestButtonPress,
      })
    );
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: false, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-request-button'));

    await waitFor(() => expect(mockHandleTradeRequestButtonPress).toHaveBeenCalled());
    expect(getByTestId('trade-request-modal-visible').props.children).toBe('false');
  });

  it('거래 요청 실패 시 모달을 닫지 않고 에러를 로깅한다', async () => {
    const mockHandleTradeRequest = jest.fn().mockRejectedValue(new Error('실패'));
    mockUseTradeRequest.mockReturnValue({
      handleTradeRequest: mockHandleTradeRequest,
      isLoading: false,
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-request-button'));
    await fireEvent.press(getByTestId('trade-request-confirm'));

    await waitFor(() => expect(mockHandleTradeRequest).toHaveBeenCalled());
    expect(getByTestId('trade-request-modal-visible').props.children).toBe('true');
  });

  it('roomData?.product?.isCompleted가 true이면 리뷰 버튼을 노출한다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: true } } });

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('show-review-button').props.children).toBe('true');
  });

  it('마운트 시 markRoomAsRead가 roomId와 함께 호출된다', async () => {
    await render(<ChatRoomPage />);

    expect(mockMarkRoomAsRead).toHaveBeenCalledWith(10);
  });

  it('소켓 연결이 끊겨도 ChatInput을 막지 않고(대기열 경유 전송) 끊김 배너를 띄운다', async () => {
    mockUseChatRoomController.mockReturnValue(
      makeChatMessagesReturn({ connectionState: 'disconnected' })
    );

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('chat-input-disabled').props.children).toBe('false');
    expect(getByTestId('chat-connection-banner')).toBeTruthy();
  });

  it('연결돼 있으면 연결 상태 배너를 띄우지 않는다', async () => {
    const { queryByTestId } = await render(<ChatRoomPage />);

    expect(queryByTestId('chat-connection-banner')).toBeNull();
  });

  it('ChatInput의 disabled는 connectionState가 connected이면 false이다', async () => {
    mockUseChatRoomController.mockReturnValue(
      makeChatMessagesReturn({ connectionState: 'connected' })
    );

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('chat-input-disabled').props.children).toBe('false');
  });

  it('ChatInput에서 메시지 전송 시 messageHandlers.sendMessage가 호출된다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('chat-input-send'));

    expect(mockSendMessage).toHaveBeenCalledWith('hi', []);
  });

  it('상품 정보를 누르면 상품 상세 페이지로 이동한다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('chat-room-product-info-press'));

    expect(mockRouterPush).toHaveBeenCalledWith('/post/1');
  });

  it('받은 후기가 아직 없으면 내 후기 목록 페이지로 이동한다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: true } } });
    mockGetMyReceivedReview.mockResolvedValue([]);

    const { getByTestId } = await render(<ChatRoomPage />);
    await fireEvent.press(getByTestId('received-reviews-link'));

    expect(mockRouterPush).toHaveBeenCalledWith('/reviews/5');
  });

  it('채팅방 ID가 올바르지 않으면 읽음 처리를 하지 않는다', async () => {
    mockUseLocalSearchParams.mockReturnValue({ id: 'abc' });

    await render(<ChatRoomPage />);

    expect(mockMarkRoomAsRead).not.toHaveBeenCalled();
  });

  describe('예약 장소 지도 열기', () => {
    const openMap = async () => {
      const { onOpenMap } = mockUseChatUIState.mock.calls.at(-1)![0];
      await act(() => onOpenMap());
    };

    it('예약 좌표가 있으면 장소명을 인코딩해 지도 화면으로 이동한다', async () => {
      mockUseChatRoomData.mockReturnValue({
        data: {
          product: {
            id: 1,
            isCompleted: false,
            reservationLatitude: 35.1,
            reservationLongitude: 126.8,
            reservationPlaceName: '광산 구청',
          },
        },
      });

      await render(<ChatRoomPage />);
      await openMap();

      expect(mockRouterPush).toHaveBeenCalledWith(
        '/chatting/10/reservation/location?latitude=35.1&longitude=126.8&placeName=%EA%B4%91%EC%82%B0%20%EA%B5%AC%EC%B2%AD'
      );
    });

    it('장소명이 없어도 빈 값으로 이동한다', async () => {
      mockUseChatRoomData.mockReturnValue({
        data: {
          product: { id: 1, reservationLatitude: 35.1, reservationLongitude: 126.8 },
        },
      });

      await render(<ChatRoomPage />);
      await openMap();

      expect(mockRouterPush).toHaveBeenCalledWith(expect.stringContaining('placeName='));
    });

    it('예약 좌표가 없으면 이동하지 않는다', async () => {
      await render(<ChatRoomPage />);
      await openMap();

      expect(mockRouterPush).not.toHaveBeenCalled();
    });
  });

  it('해당 거래로 받은 후기가 있으면 후기 취소/상세 페이지로 이동한다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: true } } });
    mockGetMyReceivedReview.mockResolvedValue([{ productId: 1, reviewId: 99 }]);

    const { getByTestId } = await render(<ChatRoomPage />);

    await waitFor(async () => {
      await fireEvent.press(getByTestId('received-reviews-link'));
      expect(mockRouterPush).toHaveBeenCalledWith('/cancelTrade/99');
    });
  });

  it('해당 거래에 내가 작성한 리뷰가 없으면 리뷰 버튼을 눌렀을 때 후기 작성 페이지로 이동한다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: true } } });
    mockGetTossReview.mockResolvedValue([]);

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('review-button'));

    expect(mockRouterPush).toHaveBeenCalledWith('/chatting/10/review');
  });

  it('해당 거래에 내가 작성한 리뷰가 있으면 리뷰 버튼을 눌렀을 때 작성한 리뷰 상세로 이동한다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1, isCompleted: true } } });
    mockGetTossReview.mockResolvedValue([{ productId: 1, reviewId: 77 }]);

    const { getByTestId } = await render(<ChatRoomPage />);

    await waitFor(() => expect(getByTestId('has-reviewed-trade').props.children).toBe('true'));
    await fireEvent.press(getByTestId('review-button'));

    expect(mockRouterPush).toHaveBeenCalledWith('/cancelTrade/77');
    expect(mockRouterPush).not.toHaveBeenCalledWith('/chatting/10/review');
  });

  it('메시지가 있어도 화면이 강제로 맨 아래로 스크롤하지 않는다(inverted 목록이 최신부터 보여준다)', async () => {
    mockUseChatRoomController.mockReturnValue(
      makeChatMessagesReturn({ messages: [{ id: 1, content: 'hi' }] })
    );

    jest.useFakeTimers();
    try {
      await render(<ChatRoomPage />);
      await act(async () => {
        jest.advanceTimersByTime(200);
      });

      expect(mockScrollToEnd).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('채팅 목록에서 스크롤 요청 시 scrollToEnd가 호출된다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('content-scroll-to-end'));

    expect(mockScrollToEnd).toHaveBeenCalledWith(true);
  });

  it('채팅 입력창에 포커스되면 scrollToEnd가 호출된다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('chat-input-focus'));

    expect(mockScrollToEnd).toHaveBeenCalledWith(true);
  });

  it('거래 요청 모달을 닫으면 다시 숨겨진다', async () => {
    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-request-button'));
    await waitFor(() =>
      expect(getByTestId('trade-request-modal-visible').props.children).toBe('true')
    );

    await fireEvent.press(getByTestId('trade-request-close'));
    expect(getByTestId('trade-request-modal-visible').props.children).toBe('false');
  });

  it('예약 확인 바텀시트를 닫으면 다시 숨겨진다', async () => {
    mockUseChatRoomData.mockReturnValue({
      data: { product: { id: 1, isCompleted: false, isSeller: true, isReserved: false } },
    });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('trade-seller-button'));
    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('true');

    await fireEvent.press(getByTestId('reservation-confirm-modal-close'));
    expect(getByTestId('reservation-confirm-modal-visible').props.children).toBe('false');
  });

  it('상대방을 차단했으면 채팅 입력창 대신 차단 안내 배너를 표시한다', async () => {
    mockUseGetBlockList.mockReturnValue({ data: [{ memberId: 7, nickname: '상대방' }] });

    const { getByText, queryByTestId } = await render(<ChatRoomPage />);

    expect(getByText('차단한 사용자입니다.')).toBeTruthy();
    expect(queryByTestId('chat-input')).toBeNull();
  });

  it('차단 배너에서 차단 풀기를 누르면 unblock을 호출하고, 나가기 없이 채팅방에 머무른다', async () => {
    mockUseGetBlockList.mockReturnValue({ data: [{ memberId: 7, nickname: '상대방' }] });

    const { getByTestId } = await render(<ChatRoomPage />);

    await fireEvent.press(getByTestId('chat-unblock-button'));

    expect(mockUnblockMutate).toHaveBeenCalledTimes(1);
    expect(mockRouterReplace).not.toHaveBeenCalled();
  });

  it('차단하지 않은 상대방과는 평소처럼 채팅 입력창이 노출된다', async () => {
    mockUseGetBlockList.mockReturnValue({ data: [{ memberId: 999, nickname: '다른유저' }] });

    const { getByTestId, queryByText } = await render(<ChatRoomPage />);

    expect(getByTestId('chat-input')).toBeTruthy();
    expect(queryByText('차단한 사용자입니다.')).toBeNull();
  });

  it('상대방을 차단하면 상대방이 보낸 메시지는 화면에 표시하지 않는다', async () => {
    mockUseGetBlockList.mockReturnValue({ data: [{ memberId: 7, nickname: '상대방' }] });
    mockUseChatRoomController.mockReturnValue(
      makeChatMessagesReturn({
        messages: [
          { messageId: 1, senderId: 7, isMine: false, content: '상대방 메시지' },
          { messageId: 2, senderId: 5, isMine: true, content: '내 메시지' },
        ],
      })
    );

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('message-count').props.children).toBe(1);
  });

  it('상대방이 나를 차단했으면 채팅 입력창 대신 안내 배너를 표시하고 차단 풀기 버튼은 없다', async () => {
    mockUseChatRoomController.mockReturnValue(
      makeChatMessagesReturn({ isBlockedByOtherUser: true })
    );

    const { getByText, queryByTestId } = await render(<ChatRoomPage />);

    expect(getByText('상대방이 차단하여 메시지를 보낼 수 없습니다.')).toBeTruthy();
    expect(queryByTestId('chat-input')).toBeNull();
    expect(queryByTestId('chat-unblock-button')).toBeNull();
  });

  it('내가 차단하고 상대방도 나를 차단했으면 내가 차단한 배너(차단 풀기 포함)를 우선 표시한다', async () => {
    mockUseGetBlockList.mockReturnValue({ data: [{ memberId: 7, nickname: '상대방' }] });
    mockUseChatRoomController.mockReturnValue(
      makeChatMessagesReturn({ isBlockedByOtherUser: true })
    );

    const { getByText, queryByTestId } = await render(<ChatRoomPage />);

    expect(getByText('차단한 사용자입니다.')).toBeTruthy();
    expect(queryByTestId('chat-unblock-button')).toBeTruthy();
    expect(queryByTestId('chat-blocked-by-other-banner')).toBeNull();
  });

  it('차단하지 않았으면 상대방 메시지도 그대로 표시한다', async () => {
    mockUseChatRoomController.mockReturnValue(
      makeChatMessagesReturn({
        messages: [
          { messageId: 1, senderId: 7, isMine: false, content: '상대방 메시지' },
          { messageId: 2, senderId: 5, isMine: true, content: '내 메시지' },
        ],
      })
    );

    const { getByTestId } = await render(<ChatRoomPage />);

    expect(getByTestId('message-count').props.children).toBe(2);
  });

  describe('채팅방 데이터 폴링(#731)', () => {
    it('소켓이 연결되어 있으면 채팅방 데이터 폴링을 멈춘다', async () => {
      await render(<ChatRoomPage />);

      expect(mockUseChatRoomData).toHaveBeenCalledWith(
        expect.objectContaining({ roomId: 10, polling: false })
      );
    });

    it('소켓이 끊겨 있으면 폴링으로 보완한다', async () => {
      mockUseChatRoomController.mockReturnValue(
        makeChatMessagesReturn({ connectionState: 'disconnected' })
      );

      await render(<ChatRoomPage />);

      expect(mockUseChatRoomData).toHaveBeenCalledWith(expect.objectContaining({ polling: true }));
    });
  });

  describe('메시지 수정/삭제', () => {
    it('내 메시지를 길게 누르면 수정/삭제 메뉴를 연다', async () => {
      const { getByTestId } = await render(<ChatRoomPage />);

      await fireEvent.press(getByTestId('content-my-message-long-press'));

      expect(mockMessageActions.openMessageMenu).toHaveBeenCalledWith(
        expect.objectContaining({ messageId: 3 })
      );
    });

    it('수정 중인 메시지를 입력창에 넘기고, 제출/취소를 연결한다', async () => {
      mockUseMessageActions.mockReturnValue({
        ...mockMessageActions,
        editingMessage: { messageId: 3, content: '원래 내용' },
      });

      const { getByTestId } = await render(<ChatRoomPage />);

      expect(getByTestId('chat-input-editing').props.children).toBe('원래 내용');
      await fireEvent.press(getByTestId('chat-input-submit-edit'));
      expect(mockMessageActions.submitEdit).toHaveBeenCalledWith('수정');
      await fireEvent.press(getByTestId('chat-input-cancel-edit'));
      expect(mockMessageActions.cancelEdit).toHaveBeenCalled();
    });

    it('삭제 확인 모달을 띄우고, 확인하면 삭제한다', async () => {
      mockUseMessageActions.mockReturnValue({
        ...mockMessageActions,
        isDeleteConfirmVisible: true,
      });

      const { getByTestId, getByText } = await render(<ChatRoomPage />);

      expect(getByText('메시지를 삭제할까요?\n상대방 화면에서도 삭제됩니다.')).toBeTruthy();
      await fireEvent.press(getByTestId('alert-modal-confirm'));
      expect(mockMessageActions.confirmDelete).toHaveBeenCalled();
      await fireEvent.press(getByTestId('alert-modal-cancel'));
      expect(mockMessageActions.cancelDelete).toHaveBeenCalled();
    });

    it('삭제 확인 전에는 모달을 띄우지 않는다', async () => {
      const { queryByTestId } = await render(<ChatRoomPage />);

      expect(queryByTestId('alert-modal')).toBeNull();
    });
  });

  describe('메시지 메뉴 오버레이', () => {
    const menu = {
      message: { messageId: 3, content: '꾹 누른 메시지', isMine: true },
      anchor: { x: 120, y: 400, width: 200, height: 48 },
      canEdit: true,
    };

    it('메뉴가 열리면 누른 말풍선을 강조한 오버레이를 띄운다', async () => {
      mockUseMessageActions.mockReturnValue({ ...mockMessageActions, menu });

      const { getByTestId } = await render(<ChatRoomPage />);

      expect(getByTestId('message-action-overlay')).toBeTruthy();
      expect(getByTestId('overlay-focused-message').props.children).toBe('꾹 누른 메시지');
      expect(JSON.parse(getByTestId('overlay-anchor').props.children)).toEqual(menu.anchor);
      expect(getByTestId('overlay-can-edit').props.children).toBe('true');
    });

    it('오버레이의 수정·삭제·닫기를 메뉴 동작에 연결한다', async () => {
      mockUseMessageActions.mockReturnValue({ ...mockMessageActions, menu });

      const { getByTestId } = await render(<ChatRoomPage />);
      await fireEvent.press(getByTestId('overlay-edit'));
      await fireEvent.press(getByTestId('overlay-delete'));
      await fireEvent.press(getByTestId('overlay-close'));

      expect(mockMessageActions.selectEdit).toHaveBeenCalled();
      expect(mockMessageActions.selectDelete).toHaveBeenCalled();
      expect(mockMessageActions.closeMenu).toHaveBeenCalled();
    });

    it('메뉴가 닫혀 있으면 오버레이를 띄우지 않는다', async () => {
      const { queryByTestId } = await render(<ChatRoomPage />);

      expect(queryByTestId('message-action-overlay')).toBeNull();
    });
  });

  describe('예약 장소 미니맵', () => {
    const reservedProduct = {
      id: 1,
      isCompleted: false,
      isSeller: true,
      isReserved: true,
      reservationLatitude: 35.14,
      reservationLongitude: 126.79,
      reservationPlaceName: '광산구청',
    };

    it('예약된 거래에 좌표가 있으면 접힌 미니맵을 보여준다', async () => {
      mockUseChatRoomData.mockReturnValue({ data: { product: reservedProduct } });

      const { getByText, queryByTestId } = await render(<ChatRoomPage />);

      expect(getByText('예약 장소 · 광산구청')).toBeTruthy();
      expect(queryByTestId('kakao-marker-map')).toBeNull();
    });

    it('예약이 없으면 미니맵을 보여주지 않는다', async () => {
      mockUseChatRoomData.mockReturnValue({
        data: { product: { ...reservedProduct, isReserved: false } },
      });

      const { queryByTestId } = await render(<ChatRoomPage />);

      expect(queryByTestId('reservation-mini-map')).toBeNull();
    });

    it('예약됐어도 좌표가 없으면 미니맵을 보여주지 않는다', async () => {
      mockUseChatRoomData.mockReturnValue({
        data: { product: { ...reservedProduct, reservationLatitude: null } },
      });

      const { queryByTestId } = await render(<ChatRoomPage />);

      expect(queryByTestId('reservation-mini-map')).toBeNull();
    });
  });
});
