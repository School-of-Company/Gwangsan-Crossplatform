import { act, renderHook } from '@testing-library/react-native';
import Toast from 'react-native-toast-message';
import { useChatSocket } from '../useChatSocket';
import { createChatSocketService } from '../../lib/socketService';
import { getChatSocketManager } from '~/shared/lib/socket';
import { useSocketConnection } from '../useSocketConnection';
import { useMessageSync } from '../useMessageSync';
import { useSocketEventHandlers } from '../useSocketEventHandlers';
import { useChatQueueStore, MESSAGE_STATUS } from '~/shared/store/useChatQueueStore';
import type { RoomId } from '~/shared/types/chatType';

jest.mock('~/shared/lib/socket', () => ({
  getChatSocketManager: jest.fn(() => ({})),
}));

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

const mockChatSocketService = {
  isConnected: false,
  connectionState: 'disconnected',
  connect: jest.fn(),
  disconnect: jest.fn(),
  destroy: jest.fn(),
  sendMessage: jest.fn(),
  joinRoom: jest.fn(),
  on: jest.fn(),
  off: jest.fn(),
};

jest.mock('../../lib/socketService', () => ({
  createChatSocketService: jest.fn(() => mockChatSocketService),
}));

const mockConnection = {
  isConnected: false,
  connectionState: 'disconnected' as const,
  connect: jest.fn(),
  disconnect: jest.fn(),
};

jest.mock('../useSocketConnection', () => ({
  useSocketConnection: jest.fn(() => mockConnection),
}));

const mockMessageSyncHandlers = {
  handleConnect: jest.fn(),
  handleReceiveMessage: jest.fn(),
  handleUpdateRoomList: jest.fn(),
  handleTransactionStateChanged: jest.fn(),
  markRoomAsRead: jest.fn(),
};

jest.mock('../useMessageSync', () => ({
  useMessageSync: jest.fn(() => mockMessageSyncHandlers),
}));

jest.mock('../useSocketEventHandlers', () => ({
  useSocketEventHandlers: jest.fn(),
}));

const mockUseSocketConnection = useSocketConnection as jest.Mock;
const mockUseMessageSync = useMessageSync as jest.Mock;
const mockUseSocketEventHandlers = useSocketEventHandlers as jest.Mock;

describe('useChatSocket', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockChatSocketService.isConnected = false;
    mockUseSocketConnection.mockReturnValue(mockConnection);
    mockUseMessageSync.mockReturnValue(mockMessageSyncHandlers);
    useChatQueueStore.setState({ pendingMessages: [] });
  });

  it('socketManager와 chatSocketService를 생성한다', async () => {
    await renderHook(() => useChatSocket());

    expect(getChatSocketManager).toHaveBeenCalledTimes(1);
    expect(createChatSocketService).toHaveBeenCalledTimes(1);
  });

  it('연결된 상태에서 currentRoomId가 있으면 마운트 시 해당 방에 join한다', async () => {
    mockChatSocketService.isConnected = true;

    await renderHook(() => useChatSocket({ currentRoomId: 7 }));

    expect(mockChatSocketService.joinRoom).toHaveBeenCalledWith(7);
  });

  it('연결되지 않은 상태면 join하지 않는다', async () => {
    mockChatSocketService.isConnected = false;

    await renderHook(() => useChatSocket({ currentRoomId: 7 }));

    expect(mockChatSocketService.joinRoom).not.toHaveBeenCalled();
  });

  it('currentRoomId가 없으면 join하지 않는다', async () => {
    mockChatSocketService.isConnected = true;

    await renderHook(() => useChatSocket());

    expect(mockChatSocketService.joinRoom).not.toHaveBeenCalled();
  });

  it('언마운트해도 공유 소켓에서 방을 나가지 않는다', async () => {
    mockChatSocketService.isConnected = true;

    const { unmount } = await renderHook(() => useChatSocket({ currentRoomId: 7 }));
    await unmount();

    expect(mockChatSocketService.disconnect).not.toHaveBeenCalled();
    expect(mockChatSocketService.destroy).toHaveBeenCalledTimes(1);
  });

  it('currentRoomId가 바뀌면 새 방을 join한다', async () => {
    mockChatSocketService.isConnected = true;

    const { rerender } = await renderHook(
      ({ roomId }: { roomId: number }) => useChatSocket({ currentRoomId: roomId }),
      { initialProps: { roomId: 1 } }
    );

    expect(mockChatSocketService.joinRoom).toHaveBeenCalledWith(1);

    await rerender({ roomId: 2 });

    expect(mockChatSocketService.joinRoom).toHaveBeenCalledWith(2);
  });

  it('useSocketEventHandlers에 onConnect로 전달된 콜백은 messageSync의 handleConnect와 joinCurrentRoom을 모두 호출한다', async () => {
    mockChatSocketService.isConnected = true;

    await renderHook(() => useChatSocket({ currentRoomId: 3 }));

    const call = mockUseSocketEventHandlers.mock.calls[0][0];
    (mockChatSocketService.joinRoom as jest.Mock).mockClear();

    await act(() => {
      call.onConnect();
    });

    expect(mockMessageSyncHandlers.handleConnect).toHaveBeenCalledTimes(1);
    expect(mockChatSocketService.joinRoom).toHaveBeenCalledWith(3);
  });

  it('useSocketEventHandlers에 messageSync의 핸들러들을 그대로 전달한다', async () => {
    await renderHook(() => useChatSocket());

    const call = mockUseSocketEventHandlers.mock.calls[0][0];
    expect(call.onReceiveMessage).toBe(mockMessageSyncHandlers.handleReceiveMessage);
    expect(call.onUpdateRoomList).toBe(mockMessageSyncHandlers.handleUpdateRoomList);
    expect(call.onTransactionStateChanged).toBe(
      mockMessageSyncHandlers.handleTransactionStateChanged
    );
  });

  it('sendMessage는 chatSocketService.sendMessage에 기본값을 채워 위임한다', async () => {
    const { result } = await renderHook(() => useChatSocket());

    await act(() => {
      result.current.sendMessage(5, 'hello');
    });

    expect(mockChatSocketService.sendMessage).toHaveBeenCalledWith({
      roomId: 5,
      content: 'hello',
      messageType: 'TEXT',
      imageIds: [],
    });
  });

  it('sendMessage는 messageType/imageIds를 지정한 값 그대로 전달한다', async () => {
    const { result } = await renderHook(() => useChatSocket());

    await act(() => {
      result.current.sendMessage(5, '', 'IMAGE', [1, 2]);
    });

    expect(mockChatSocketService.sendMessage).toHaveBeenCalledWith({
      roomId: 5,
      content: '',
      messageType: 'IMAGE',
      imageIds: [1, 2],
    });
  });

  it('joinRoom은 연결된 상태에서 chatSocketService.joinRoom에 위임한다', async () => {
    mockChatSocketService.isConnected = true;

    const { result } = await renderHook(() => useChatSocket());

    await act(() => {
      result.current.joinRoom(9);
    });

    expect(mockChatSocketService.joinRoom).toHaveBeenCalledWith(9);
  });

  it('joinRoom은 연결되지 않은 상태면 아무것도 하지 않는다', async () => {
    mockChatSocketService.isConnected = false;

    const { result } = await renderHook(() => useChatSocket());

    await act(() => {
      result.current.joinRoom(9);
    });

    expect(mockChatSocketService.joinRoom).not.toHaveBeenCalled();
  });

  it('connection/messageSync의 값들을 그대로 반환한다', async () => {
    mockUseSocketConnection.mockReturnValue({
      ...mockConnection,
      isConnected: true,
      connectionState: 'connected',
    });

    const { result } = await renderHook(() => useChatSocket());

    expect(result.current.isConnected).toBe(true);
    expect(result.current.connectionState).toBe('connected');
    expect(result.current.markRoomAsRead).toBe(mockMessageSyncHandlers.markRoomAsRead);
    expect(result.current.connect).toBe(mockConnection.connect);
    expect(result.current.disconnect).toBe(mockConnection.disconnect);
  });

  describe('차단으로 인한 소켓 error 이벤트 처리', () => {
    it('초기값은 isBlockedByOtherUser: false 이다', async () => {
      const { result } = await renderHook(() => useChatSocket());

      expect(result.current.isBlockedByOtherUser).toBe(false);
    });

    it('currentRoomId가 없으면(채팅 목록 화면 등) error 이벤트를 구독하지 않는다', async () => {
      await renderHook(() => useChatSocket());

      const call = mockUseSocketEventHandlers.mock.calls[0][0];
      expect(call.onError).toBeUndefined();
    });

    it('차단 관련 error 이벤트를 받으면 isBlockedByOtherUser를 true로 바꾼다', async () => {
      const { result } = await renderHook(() => useChatSocket({ currentRoomId: 1 }));
      const call = mockUseSocketEventHandlers.mock.calls[0][0];

      await act(() => {
        call.onError({ message: '차단한 사용자입니다.' });
      });

      expect(result.current.isBlockedByOtherUser).toBe(true);
    });

    it('차단과 무관한 error 이벤트는 무시한다', async () => {
      const { result } = await renderHook(() => useChatSocket({ currentRoomId: 1 }));
      const call = mockUseSocketEventHandlers.mock.calls[0][0];

      await act(() => {
        call.onError({ message: '알 수 없는 오류입니다.' });
      });

      expect(result.current.isBlockedByOtherUser).toBe(false);
    });

    it('차단 에러를 받으면 현재 방에서 전송 중이던 메시지를 실패로 전환하고 안내 토스트를 띄운다', async () => {
      useChatQueueStore.setState({
        pendingMessages: [
          {
            tempId: 'a',
            roomId: 1,
            content: 'hi',
            messageType: 'TEXT',
            imageIds: [],
            status: MESSAGE_STATUS.SENDING,
            createdAt: new Date().toISOString(),
            retryCount: 0,
          },
          {
            tempId: 'b',
            roomId: 2,
            content: 'other room',
            messageType: 'TEXT',
            imageIds: [],
            status: MESSAGE_STATUS.SENDING,
            createdAt: new Date().toISOString(),
            retryCount: 0,
          },
        ],
      });

      await renderHook(() => useChatSocket({ currentRoomId: 1 }));
      const call = mockUseSocketEventHandlers.mock.calls[0][0];

      await act(() => {
        call.onError({ message: '차단한 사용자입니다.' });
      });

      const messages = useChatQueueStore.getState().pendingMessages;
      expect(messages.find((m) => m.tempId === 'a')?.status).toBe(MESSAGE_STATUS.FAILED);
      expect(messages.find((m) => m.tempId === 'b')?.status).toBe(MESSAGE_STATUS.SENDING);
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error', text1: '메시지를 보낼 수 없어요' })
      );
    });

    it('currentRoomId가 바뀌면 isBlockedByOtherUser가 초기화된다', async () => {
      const { result, rerender } = await renderHook(
        ({ roomId }: { roomId: number }) => useChatSocket({ currentRoomId: roomId }),
        { initialProps: { roomId: 1 } }
      );
      const call = mockUseSocketEventHandlers.mock.calls[0][0];

      await act(() => {
        call.onError({ message: '차단한 사용자입니다.' });
      });
      expect(result.current.isBlockedByOtherUser).toBe(true);

      await rerender({ roomId: 2 });

      expect(result.current.isBlockedByOtherUser).toBe(false);
    });

    it('currentRoomId가 NaN이어도 무한 렌더 없이 렌더링된다', async () => {
      // roomId가 없는 라우트 파라미터에서 Number(id)로 NaN이 나올 수 있다. NaN !== NaN은
      // 항상 true라 일반 비교로 초기화 로직을 만들면 렌더 중 상태 업데이트가 멈추지 않아
      // "Too many re-renders" 크래시로 이어진다.
      await renderHook(() => useChatSocket({ currentRoomId: NaN as unknown as RoomId }));
    });
  });
});
