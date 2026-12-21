import { waitFor } from '@testing-library/react-native';
import { usePathname } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { AppState, AppStateStatus } from 'react-native';
import { createQueryClient, renderHookWithProviders as renderHook } from '~/test-utils';
import {
  useGlobalChatNotifications,
  ROOM_LIST_REFRESH_INTERVAL_MS,
} from '../useGlobalChatNotifications';
import { chatSocket } from '~/shared/lib/socket';
import { getData } from '~/shared/lib/getData';
import { getChatRooms } from '../../api/getChatRooms';

jest.mock('expo-router', () => ({ usePathname: jest.fn() }));
jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: jest.fn(),
  setBadgeCountAsync: jest.fn(),
}));
jest.mock('~/shared/lib/socket', () => ({
  chatSocket: {
    isConnected: false,
    connect: jest.fn(),
    on: jest.fn(),
    off: jest.fn(),
  },
}));
jest.mock('~/shared/lib/getData', () => ({ getData: jest.fn() }));
jest.mock('../../api/getChatRooms', () => ({ getChatRooms: jest.fn() }));
jest.mock('../useChatRooms', () => ({
  chatRoomKeys: { all: ['chatRooms'], list: () => ['chatRooms', 'list'] },
}));

const mockUsePathname = usePathname as jest.Mock;
const mockChatSocket = chatSocket as unknown as {
  isConnected: boolean;
  connect: jest.Mock;
  on: jest.Mock;
  off: jest.Mock;
};
const mockGetData = getData as jest.Mock;
const mockGetChatRooms = getChatRooms as jest.Mock;
const mockScheduleNotificationAsync = Notifications.scheduleNotificationAsync as jest.Mock;
const mockSetBadgeCountAsync = Notifications.setBadgeCountAsync as jest.Mock;

let appStateListener: ((state: AppStateStatus) => void) | undefined;

const baseMessage = {
  messageId: 1,
  roomId: 5,
  content: '안녕하세요',
  messageType: 'TEXT',
  createdAt: '2026-07-08T00:00:00Z',
  senderNickname: '홍길동',
  senderId: 99,
  checked: false,
  isMine: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUsePathname.mockReturnValue('/home');
  mockChatSocket.isConnected = false;
  mockChatSocket.connect.mockResolvedValue(undefined);
  mockGetData.mockResolvedValue('token');
  // baseMessage.roomId(5)가 항상 최신 목록에 있다고 가정 — 나감 여부 판정 로직을 별도로
  // 테스트하는 케이스에서만 다른 값으로 덮어쓴다.
  mockGetChatRooms.mockResolvedValue([{ roomId: 5 }]);
  mockScheduleNotificationAsync.mockResolvedValue(undefined);
  mockSetBadgeCountAsync.mockResolvedValue(undefined);
  appStateListener = undefined;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, handler) => {
    appStateListener = handler;
    return { remove: jest.fn() } as never;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useGlobalChatNotifications', () => {
  it('connects the socket when disconnected and a token is available', async () => {
    await renderHook(() => useGlobalChatNotifications());

    await waitFor(() => expect(mockChatSocket.connect).toHaveBeenCalledTimes(1));
  });

  it('does not attempt to reconnect when already connected', async () => {
    mockChatSocket.isConnected = true;

    await renderHook(() => useGlobalChatNotifications());
    await Promise.resolve();

    expect(mockGetData).not.toHaveBeenCalled();
    expect(mockChatSocket.connect).not.toHaveBeenCalled();
  });

  it('does not connect when there is no stored access token', async () => {
    mockGetData.mockResolvedValue(null);

    await renderHook(() => useGlobalChatNotifications());

    await waitFor(() => expect(mockGetData).toHaveBeenCalledWith('accessToken'));
    expect(mockChatSocket.connect).not.toHaveBeenCalled();
  });

  it('registers the receiveMessage listener on mount and removes it on unmount', async () => {
    const { unmount } = await renderHook(() => useGlobalChatNotifications());

    expect(mockChatSocket.on).toHaveBeenCalledWith('receiveMessage', expect.any(Function));
    const handler = mockChatSocket.on.mock.calls[0][1];

    await unmount();

    expect(mockChatSocket.off).toHaveBeenCalledWith('receiveMessage', handler);
  });

  it('does not notify for messages the server marked as isMine', async () => {
    await renderHook(() => useGlobalChatNotifications());
    const handler = mockChatSocket.on.mock.calls[0][1];

    await handler({ ...baseMessage, isMine: true });

    expect(mockScheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('does not notify for messages in the room currently being viewed', async () => {
    mockUsePathname.mockReturnValue('/chatting/5');
    await renderHook(() => useGlobalChatNotifications());
    const handler = mockChatSocket.on.mock.calls[0][1];

    await handler(baseMessage);

    expect(mockScheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('schedules a notification for messages from other users in other rooms', async () => {
    await renderHook(() => useGlobalChatNotifications());
    const handler = mockChatSocket.on.mock.calls[0][1];

    await handler(baseMessage);

    expect(mockScheduleNotificationAsync).toHaveBeenCalledWith({
      content: {
        title: '홍길동',
        body: '안녕하세요',
        data: { roomId: 5 },
      },
      trigger: null,
    });
  });

  it('SYSTEM 메시지는 서버 푸시와 겹치므로 로컬 알림을 만들지 않는다', async () => {
    await renderHook(() => useGlobalChatNotifications());
    const handler = mockChatSocket.on.mock.calls[0][1];

    await handler({
      ...baseMessage,
      messageType: 'SYSTEM',
      content: '홍길동님이 예약을 취소했어요',
    });

    expect(mockScheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('shows an image placeholder body for IMAGE messages', async () => {
    await renderHook(() => useGlobalChatNotifications());
    const handler = mockChatSocket.on.mock.calls[0][1];

    await handler({ ...baseMessage, messageType: 'IMAGE', content: null });

    expect(mockScheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ content: expect.objectContaining({ body: '사진을 보냈습니다.' }) })
    );
  });

  it('나간 방(최신 목록에 없는 roomId)에서 온 메시지는 알림을 만들지 않는다', async () => {
    mockGetChatRooms.mockResolvedValue([{ roomId: 999 }]); // baseMessage.roomId(5)는 없음
    await renderHook(() => useGlobalChatNotifications());
    const handler = mockChatSocket.on.mock.calls[0][1];

    await handler(baseMessage);

    expect(mockGetChatRooms).toHaveBeenCalled();
    expect(mockScheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('최신 목록 조회가 실패하면 나감 여부를 알 수 없으니 알림을 그대로 띄운다', async () => {
    mockGetChatRooms.mockRejectedValue(new Error('네트워크 오류'));
    await renderHook(() => useGlobalChatNotifications());
    const handler = mockChatSocket.on.mock.calls[0][1];

    await handler(baseMessage);

    expect(mockScheduleNotificationAsync).toHaveBeenCalled();
  });

  describe('채팅 목록 재조회 빈도 제한', () => {
    it('다른 방 메시지가 연달아 와도 간격 안에서는 목록을 한 번만 받는다', async () => {
      await renderHook(() => useGlobalChatNotifications());
      const handler = mockChatSocket.on.mock.calls[0][1];

      await handler(baseMessage);
      await handler({ ...baseMessage, messageId: 2 });
      await handler({ ...baseMessage, messageId: 3 });

      expect(mockGetChatRooms).toHaveBeenCalledTimes(1);
      expect(mockScheduleNotificationAsync).toHaveBeenCalledTimes(3);
    });

    it('간격 안에 받은 메시지가 있으면 간격이 끝난 뒤 목록을 한 번 더 갱신한다(뱃지 보정)', async () => {
      jest.useFakeTimers();
      try {
        const queryClient = createQueryClient();
        const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');
        await renderHook(() => useGlobalChatNotifications(), { queryClient });
        const handler = mockChatSocket.on.mock.calls[0][1];

        await handler(baseMessage);
        await handler({ ...baseMessage, messageId: 2 });
        await handler({ ...baseMessage, messageId: 3 });
        expect(invalidateSpy).not.toHaveBeenCalled();

        jest.advanceTimersByTime(ROOM_LIST_REFRESH_INTERVAL_MS);

        expect(invalidateSpy).toHaveBeenCalledTimes(1);
        expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['chatRooms', 'list'] });
      } finally {
        jest.useRealTimers();
      }
    });

    it('방금 받은 목록에 없는 방이면 새로 생긴 방일 수 있어 최신 목록으로 다시 확인한다', async () => {
      mockGetChatRooms
        .mockResolvedValueOnce([{ roomId: 5 }])
        .mockResolvedValue([{ roomId: 5 }, { roomId: 7 }]);
      await renderHook(() => useGlobalChatNotifications());
      const handler = mockChatSocket.on.mock.calls[0][1];

      await handler(baseMessage);
      await handler({ ...baseMessage, messageId: 2, roomId: 7 });

      expect(mockGetChatRooms).toHaveBeenCalledTimes(2);
      expect(mockScheduleNotificationAsync).toHaveBeenLastCalledWith(
        expect.objectContaining({ content: expect.objectContaining({ data: { roomId: 7 } }) })
      );
    });
  });

  describe('AppState 연동', () => {
    it('앱이 foreground로 돌아오면 뱃지를 초기화한다', async () => {
      await renderHook(() => useGlobalChatNotifications());
      // 마운트 시점의 재연결 시도(getData().then(...))가 아직 진행 중인 채로
      // clearAllMocks가 실행되면, 그 pending microtask가 나중에 실행되며
      // mockChatSocket.connect 호출 횟수를 오염시킨다 — 먼저 정착시킨다.
      await waitFor(() => expect(mockGetData).toHaveBeenCalled());
      jest.clearAllMocks();
      mockGetData.mockResolvedValue('token');

      await appStateListener?.('active');

      expect(mockSetBadgeCountAsync).toHaveBeenCalledWith(0);
    });

    it('background/inactive로 전환되면 아무 것도 하지 않는다', async () => {
      await renderHook(() => useGlobalChatNotifications());
      // 마운트 시점의 재연결 시도(getData().then(...))가 아직 진행 중인 채로
      // clearAllMocks가 실행되면, 그 pending microtask가 나중에 실행되며
      // mockChatSocket.connect 호출 횟수를 오염시킨다 — 먼저 정착시킨다.
      await waitFor(() => expect(mockGetData).toHaveBeenCalled());
      jest.clearAllMocks();

      await appStateListener?.('background');

      expect(mockSetBadgeCountAsync).not.toHaveBeenCalled();
      expect(mockGetData).not.toHaveBeenCalled();
    });

    it('foreground 복귀 시 연결이 끊겨 있고 토큰이 있으면 재연결한다', async () => {
      await renderHook(() => useGlobalChatNotifications());
      // 마운트 시점의 재연결 시도(getData().then(...))가 아직 진행 중인 채로
      // clearAllMocks가 실행되면, 그 pending microtask가 나중에 실행되며
      // mockChatSocket.connect 호출 횟수를 오염시킨다 — 먼저 정착시킨다.
      await waitFor(() => expect(mockGetData).toHaveBeenCalled());
      jest.clearAllMocks();
      mockChatSocket.isConnected = false;
      mockGetData.mockResolvedValue('token');

      await appStateListener?.('active');
      await waitFor(() => expect(mockChatSocket.connect).toHaveBeenCalledTimes(1));
    });

    it('foreground 복귀 시 이미 연결되어 있으면 재연결을 시도하지 않는다', async () => {
      await renderHook(() => useGlobalChatNotifications());
      // 마운트 시점의 재연결 시도(getData().then(...))가 아직 진행 중인 채로
      // clearAllMocks가 실행되면, 그 pending microtask가 나중에 실행되며
      // mockChatSocket.connect 호출 횟수를 오염시킨다 — 먼저 정착시킨다.
      await waitFor(() => expect(mockGetData).toHaveBeenCalled());
      jest.clearAllMocks();
      mockChatSocket.isConnected = true;

      await appStateListener?.('active');

      expect(mockGetData).not.toHaveBeenCalled();
      expect(mockChatSocket.connect).not.toHaveBeenCalled();
    });

    it('foreground 복귀 시 토큰이 없으면 재연결하지 않는다', async () => {
      await renderHook(() => useGlobalChatNotifications());
      // 마운트 시점의 재연결 시도(getData().then(...))가 아직 진행 중인 채로
      // clearAllMocks가 실행되면, 그 pending microtask가 나중에 실행되며
      // mockChatSocket.connect 호출 횟수를 오염시킨다 — 먼저 정착시킨다.
      await waitFor(() => expect(mockGetData).toHaveBeenCalled());
      jest.clearAllMocks();
      mockChatSocket.isConnected = false;
      mockGetData.mockResolvedValue(null);

      await appStateListener?.('active');
      await waitFor(() => expect(mockGetData).toHaveBeenCalledWith('accessToken'));

      expect(mockChatSocket.connect).not.toHaveBeenCalled();
    });
  });
});
