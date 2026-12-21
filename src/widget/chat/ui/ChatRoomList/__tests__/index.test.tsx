import React from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { FlatList } from 'react-native';
import { renderWithProviders as render, getByType } from '~/test-utils';
import Toast from 'react-native-toast-message';
import { ChatRoomList } from '../index';
import { resetNavigationLock } from '~/shared/lib/navigationGuard';
import { BottomSheetPortalOutlet } from '~/shared/ui/BottomSheetPortalOutlet';
import { useBottomSheetPortalStore } from '~/shared/store/useBottomSheetPortalStore';
import { useBlockUser } from '~/entity/profile/model/useBlockUser';
import {
  useChatRooms,
  useChatSocket,
  useDeleteChatRoom,
  chatRoomKeys,
  chatMessageKeys,
  getChatRoomData,
} from '~/entity/chat';

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 })),
}));

jest.mock('~/entity/profile/model/useBlockUser', () => ({
  useBlockUser: jest.fn(),
}));

// 진입 전 프리페치(useChatEntry.prefetchRoom)는 API 모듈을 직접 쓰므로, 아래 barrel mock의
// getChatRoomData와 같은 mock 함수를 쓰게 연결한다
jest.mock('~/entity/chat/api/getChatMessages', () => ({
  CHAT_MESSAGE_PAGE_SIZE: 30,
  getChatRoomData: (...args: unknown[]) =>
    jest.requireMock('~/entity/chat').getChatRoomData(...args),
}));

jest.mock('~/entity/chat', () => ({
  useChatRooms: jest.fn(),
  useChatSocket: jest.fn(),
  useDeleteChatRoom: jest.fn(),
  chatRoomKeys: { all: ['chatRooms'], list: () => ['chatRooms', 'list'] },
  chatMessageKeys: { all: ['chatMessages'], room: (roomId: unknown) => ['chatMessages', roomId] },
  getChatRoomData: jest.fn(),
  useChatEntry: jest.requireActual('~/entity/chat/model/useChatEntry').useChatEntry,
  ChatRoomItem: ({ room, onPress, onLongPress, isExiting, onExited }: any) => {
    const { TouchableOpacity, View, Text } = require('react-native');
    return (
      <View>
        <TouchableOpacity
          testID={`room-${room.roomId}`}
          onPress={() => onPress(room.roomId)}
          onLongPress={() => onLongPress?.(room.roomId)}>
          <Text>{room.nickname}</Text>
        </TouchableOpacity>
        {isExiting && (
          <TouchableOpacity
            testID={`exit-complete-${room.roomId}`}
            onPress={() => onExited(room.roomId)}>
            <Text>exiting</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  },
}));

const mockUseChatRooms = useChatRooms as jest.Mock;
const mockUseChatSocket = useChatSocket as jest.Mock;
const mockUseDeleteChatRoom = useDeleteChatRoom as jest.Mock;
const mockUseBlockUser = useBlockUser as jest.Mock;
const mockGetChatRoomData = getChatRoomData as jest.Mock;
const mockJoinRoom = jest.fn();
const mockDeleteMutate = jest.fn();
const mockBlockMutate = jest.fn();

const makeChatRoomsReturn = (overrides: Record<string, unknown> = {}) => ({
  data: [],
  isLoading: false,
  refetch: jest.fn(),
  isError: false,
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  resetNavigationLock();
  mockUseChatRooms.mockReturnValue(makeChatRoomsReturn());
  mockUseChatSocket.mockReturnValue({ joinRoom: mockJoinRoom });
  mockUseDeleteChatRoom.mockReturnValue({ mutate: mockDeleteMutate, isPending: false });
  mockUseBlockUser.mockReturnValue({ block: { mutate: mockBlockMutate, isPending: false } });
  mockGetChatRoomData.mockResolvedValue({ product: null, messages: [] });
  useBottomSheetPortalStore.getState().reset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ChatRoomList', () => {
  it('isError=true이고 캐시된 목록도 없으면 에러 상태를 표시한다', async () => {
    mockUseChatRooms.mockReturnValue(makeChatRoomsReturn({ isError: true }));

    const { getByText } = await render(<ChatRoomList />);

    expect(getByText('오류가 발생했습니다')).toBeTruthy();
  });

  it('에러 상태에서 다시 시도를 누르면 refetch한다', async () => {
    const refetch = jest.fn();
    mockUseChatRooms.mockReturnValue(makeChatRoomsReturn({ isError: true, refetch }));

    const { getByText } = await render(<ChatRoomList />);
    await fireEvent.press(getByText('다시 시도'));

    expect(refetch).toHaveBeenCalled();
  });

  it('isError=true여도 캐시된 목록이 있으면 목록을 계속 보여준다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ isError: true, data: [{ roomId: 1, nickname: '방장1' }] })
    );

    const { getByTestId, queryByText } = await render(<ChatRoomList />);

    expect(getByTestId('room-1')).toBeTruthy();
    expect(queryByText('오류가 발생했습니다')).toBeNull();
  });

  it('로딩 중에는 빈 상태 문구를 표시하지 않는다', async () => {
    mockUseChatRooms.mockReturnValue(makeChatRoomsReturn({ data: [], isLoading: true }));

    const { queryByText } = await render(<ChatRoomList />);

    expect(queryByText('아직 채팅방이 없습니다')).toBeNull();
  });

  it('캐시된 목록 없이 로딩 중이면 가운데에 로딩 표시를 보여준다', async () => {
    mockUseChatRooms.mockReturnValue(makeChatRoomsReturn({ data: [], isLoading: true }));

    const { getByTestId } = await render(<ChatRoomList />);

    expect(getByTestId('chat-room-list-loading')).toBeTruthy();
  });

  it('캐시된 목록이 있는 상태에서 조회가 실패하면 목록을 유지하고 토스트로 알린다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ isError: true, data: [{ roomId: 1, nickname: '방장1' }] })
    );

    const { getByTestId } = await render(<ChatRoomList />);

    expect(getByTestId('room-1')).toBeTruthy();
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text1: '채팅 목록을 새로 불러오지 못했어요' })
    );
  });

  it('실패 상태가 이어지는 동안에는 토스트를 반복해서 띄우지 않는다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ isError: true, data: [{ roomId: 1, nickname: '방장1' }] })
    );

    const { rerender } = await render(<ChatRoomList />);
    await rerender(<ChatRoomList />);

    expect(Toast.show).toHaveBeenCalledTimes(1);
  });

  it('캐시된 목록이 없으면 토스트 대신 에러 화면을 보여준다', async () => {
    mockUseChatRooms.mockReturnValue(makeChatRoomsReturn({ isError: true }));

    await render(<ChatRoomList />);

    expect(Toast.show).not.toHaveBeenCalled();
  });

  it('채팅방이 없으면 빈 상태를 표시한다', async () => {
    const { getByText } = await render(<ChatRoomList />);

    expect(getByText('아직 채팅방이 없습니다')).toBeTruthy();
  });

  it('채팅방 목록을 렌더링한다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({
        data: [
          { roomId: 1, nickname: '방장1' },
          { roomId: 2, nickname: '방장2' },
        ],
      })
    );

    const { getByTestId } = await render(<ChatRoomList />);

    expect(getByTestId('room-1')).toBeTruthy();
    expect(getByTestId('room-2')).toBeTruthy();
  });

  it('채팅방을 누르면 해당 채팅방으로 이동한다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
    );

    const { getByTestId } = await render(<ChatRoomList />);

    await fireEvent.press(getByTestId('room-7'));

    expect(mockPush).toHaveBeenCalledWith('/chatting/7');
  });

  it('채팅방을 누르면 데이터를 미리 받아오고 소켓 방에 미리 join한다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
    );

    const { getByTestId } = await render(<ChatRoomList />);

    await fireEvent.press(getByTestId('room-7'));

    expect(mockJoinRoom).toHaveBeenCalledWith(7);
    expect(mockGetChatRoomData).toHaveBeenCalledWith(7);
    await waitFor(() => expect(mockGetChatRoomData).toHaveBeenCalledTimes(1));
  });

  it('채팅방을 빠르게 두 번 누르면 한 번만 이동한다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
    );

    const { getByTestId } = await render(<ChatRoomList />);

    await fireEvent.press(getByTestId('room-7'));
    await fireEvent.press(getByTestId('room-7'));

    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockJoinRoom).toHaveBeenCalledTimes(1);
    expect(mockGetChatRoomData).toHaveBeenCalledTimes(1);
  });

  it('미리 받아오기가 실패해도 조용히 무시하고 화면 이동은 그대로 진행한다', async () => {
    mockGetChatRoomData.mockRejectedValueOnce(new Error('network error'));
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
    );

    const { getByTestId } = await render(<ChatRoomList />);

    await fireEvent.press(getByTestId('room-7'));

    expect(mockPush).toHaveBeenCalledWith('/chatting/7');
    await waitFor(() => expect(mockGetChatRoomData).toHaveBeenCalledTimes(1));
  });

  describe('재입장 시 메시지 캐시 보존 (#610)', () => {
    const roomId = 7;

    beforeEach(() => {
      mockUseChatRooms.mockReturnValue(
        makeChatRoomsReturn({ data: [{ roomId, nickname: '방장' }] })
      );
    });

    // 메시지 캐시는 페이지 단위(무한 쿼리)라, 한 페이지짜리 캐시로 감싸 비교한다
    const asPages = (messages: unknown[]) => ({
      pages: [{ messages, nextCursor: null }],
      pageParams: [null],
    });

    const makeMessage = (overrides: Record<string, unknown> = {}) => ({
      messageId: 1,
      roomId,
      content: '메시지',
      messageType: 'TEXT',
      createdAt: '2026-01-01T00:00:00Z',
      senderNickname: '상대',
      senderId: 1,
      checked: false,
      isMine: false,
      ...overrides,
    });

    it('기존 캐시(방금 보낸 메시지)가 REST snapshot보다 최신이면 기존 캐시를 유지한다', async () => {
      const freshCache = [
        makeMessage({
          messageId: 'temp-1',
          createdAt: '2026-01-01T00:00:10Z',
          content: '방금 보낸 메시지',
        }),
      ];
      const staleSnapshot = [
        makeMessage({ messageId: 1, createdAt: '2026-01-01T00:00:00Z', content: '이전 메시지' }),
      ];
      mockGetChatRoomData.mockResolvedValueOnce({ product: null, messages: staleSnapshot });

      const { getByTestId, queryClient } = await render(<ChatRoomList />);
      queryClient.setQueryData(chatMessageKeys.room(roomId), asPages(freshCache));

      await fireEvent.press(getByTestId(`room-${roomId}`));

      await waitFor(() => expect(mockGetChatRoomData).toHaveBeenCalledTimes(1));

      expect(queryClient.getQueryData(chatMessageKeys.room(roomId))).toEqual(asPages(freshCache));
    });

    it('서버 snapshot이 기존 캐시보다 최신이면 서버 값으로 갱신한다', async () => {
      const staleCache = [makeMessage({ messageId: 1, createdAt: '2026-01-01T00:00:00Z' })];
      const freshSnapshot = [
        makeMessage({ messageId: 2, createdAt: '2026-01-01T00:05:00Z', content: '새 메시지' }),
      ];
      mockGetChatRoomData.mockResolvedValueOnce({ product: null, messages: freshSnapshot });

      const { getByTestId, queryClient } = await render(<ChatRoomList />);
      queryClient.setQueryData(chatMessageKeys.room(roomId), asPages(staleCache));

      await fireEvent.press(getByTestId(`room-${roomId}`));

      await waitFor(() => expect(mockGetChatRoomData).toHaveBeenCalledTimes(1));

      expect(queryClient.getQueryData(chatMessageKeys.room(roomId))).toEqual(
        asPages(freshSnapshot)
      );
    });

    it('기존 캐시가 없으면 서버 조회 결과를 그대로 저장한다', async () => {
      const snapshot = [makeMessage({ messageId: 1 })];
      mockGetChatRoomData.mockResolvedValueOnce({ product: null, messages: snapshot });

      const { getByTestId, queryClient } = await render(<ChatRoomList />);

      await fireEvent.press(getByTestId(`room-${roomId}`));

      await waitFor(() => expect(mockGetChatRoomData).toHaveBeenCalledTimes(1));

      expect(queryClient.getQueryData(chatMessageKeys.room(roomId))).toEqual(asPages(snapshot));
    });

    it('최신 시각이 같으면 기존 캐시를 그대로 유지한다(불필요한 교체 방지)', async () => {
      const cache = asPages([makeMessage({ messageId: 1, createdAt: '2026-01-01T00:00:00Z' })]);
      const snapshot = [
        makeMessage({ messageId: 1, createdAt: '2026-01-01T00:00:00Z', content: '다른 참조값' }),
      ];
      mockGetChatRoomData.mockResolvedValueOnce({ product: null, messages: snapshot });

      const { getByTestId, queryClient } = await render(<ChatRoomList />);
      queryClient.setQueryData(chatMessageKeys.room(roomId), cache);

      await fireEvent.press(getByTestId(`room-${roomId}`));

      await waitFor(() => expect(mockGetChatRoomData).toHaveBeenCalledTimes(1));

      expect(queryClient.getQueryData(chatMessageKeys.room(roomId))).toBe(cache);
    });

    it('REST 배열이 최신순(내림차순)으로 와도 최댓값 기준으로 최신 여부를 판단한다', async () => {
      const cache = asPages([makeMessage({ messageId: 1, createdAt: '2026-01-01T00:00:00Z' })]);
      const descendingSnapshot = [
        makeMessage({ messageId: 3, createdAt: '2026-01-01T00:10:00Z' }),
        makeMessage({ messageId: 2, createdAt: '2026-01-01T00:05:00Z' }),
      ];
      mockGetChatRoomData.mockResolvedValueOnce({ product: null, messages: descendingSnapshot });

      const { getByTestId, queryClient } = await render(<ChatRoomList />);
      queryClient.setQueryData(chatMessageKeys.room(roomId), cache);

      await fireEvent.press(getByTestId(`room-${roomId}`));

      await waitFor(() => expect(mockGetChatRoomData).toHaveBeenCalledTimes(1));

      // 페이지 안에서는 오래된 → 최신 순으로 정렬해 둔다
      expect(queryClient.getQueryData(chatMessageKeys.room(roomId))).toEqual(
        asPages([...descendingSnapshot].reverse())
      );
    });
  });

  it('폴링·첫 로드 중에는 당겨서 새로고침 스피너를 띄우지 않는다', async () => {
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ data: [{ roomId: 1, nickname: '방장' }], isLoading: true })
    );

    await render(<ChatRoomList />);

    const refreshControl = getByType(FlatList).props.refreshControl;
    expect(refreshControl.props.refreshing).toBe(false);
  });

  it('당겨서 새로고침하면 refetch가 끝날 때까지 스피너를 유지한다', async () => {
    let resolveRefetch: () => void = () => {};
    const refetch = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveRefetch = resolve;
        })
    );
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ data: [{ roomId: 1, nickname: '방장' }], refetch })
    );

    await render(<ChatRoomList />);

    await act(() => {
      getByType(FlatList).props.refreshControl.props.onRefresh();
    });
    expect(getByType(FlatList).props.refreshControl.props.refreshing).toBe(true);

    await act(async () => {
      resolveRefetch();
    });
    expect(getByType(FlatList).props.refreshControl.props.refreshing).toBe(false);
  });

  it('당겨서 새로고침 시 refetch가 호출된다', async () => {
    const refetch = jest.fn();
    mockUseChatRooms.mockReturnValue(
      makeChatRoomsReturn({ data: [{ roomId: 1, nickname: '방장' }], refetch })
    );

    await render(<ChatRoomList />);

    const refreshControlElement = getByType(FlatList).props.refreshControl;
    refreshControlElement.props.onRefresh();

    expect(refetch).toHaveBeenCalled();
  });

  it('useChatSocket을 autoConnect와 chatRoomQueryKey로 호출한다', async () => {
    await render(<ChatRoomList />);

    expect(mockUseChatSocket).toHaveBeenCalledWith({
      autoConnect: true,
      chatRoomQueryKey: chatRoomKeys.list(),
    });
  });

  it('data가 undefined이면 빈 배열로 렌더링한다', async () => {
    mockUseChatRooms.mockReturnValue(makeChatRoomsReturn({ data: undefined }));

    await render(<ChatRoomList />);

    expect(getByType(FlatList).props.data).toEqual([]);
  });

  describe('채팅방 삭제', () => {
    beforeEach(() => {
      mockUseChatRooms.mockReturnValue(
        makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
      );
    });

    it('채팅방을 길게 누르면 삭제 확인 바텀시트를 표시한다', async () => {
      const { getByTestId, getByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');

      expect(getByText('채팅방 나가기')).toBeTruthy();
    });

    it('삭제를 확인하면 슬라이드 아웃 애니메이션이 끝난 뒤에 해당 roomId로 삭제 mutation을 호출한다', async () => {
      const { getByTestId, getByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));

      // 애니메이션이 API 응답과 무관하게 먼저 재생되어야 하므로, 이 시점에는 아직 mutation이 호출되지 않는다.
      expect(mockDeleteMutate).not.toHaveBeenCalled();

      await fireEvent.press(getByTestId('exit-complete-7'));

      expect(mockDeleteMutate).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ onError: expect.any(Function) })
      );
    });

    it('취소하면 삭제 mutation을 호출하지 않는다', async () => {
      const { getByTestId, getByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('닫기'));

      expect(mockDeleteMutate).not.toHaveBeenCalled();
    });

    it('삭제를 확인하면 해당 채팅방이 슬라이드 아웃되는 동안에도 목록에는 남아있다', async () => {
      const { getByTestId, getByText, queryByTestId } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));

      expect(queryByTestId('room-7')).toBeTruthy();
      expect(queryByTestId('exit-complete-7')).toBeTruthy();
    });

    it('슬라이드 아웃 애니메이션이 끝난 뒤에만 목록에서 해당 채팅방이 제거된다', async () => {
      const { getByTestId, getByText, queryByTestId } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));
      await fireEvent.press(getByTestId('exit-complete-7'));

      expect(queryByTestId('room-7')).toBeNull();
    });

    it('나가기가 실패하면 슬라이드 아웃으로 숨겼던 채팅방을 다시 표시한다', async () => {
      const { getByTestId, getByText, queryByTestId } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));
      await fireEvent.press(getByTestId('exit-complete-7'));
      expect(queryByTestId('room-7')).toBeNull();

      const [, options] = mockDeleteMutate.mock.calls[0];
      await act(() => {
        options.onError();
      });

      expect(queryByTestId('room-7')).toBeTruthy();
    });

    it('삭제 진행 중(isPending)에는 버튼에 진행 중 문구를 표시한다', async () => {
      mockUseDeleteChatRoom.mockReturnValue({ mutate: mockDeleteMutate, isPending: true });

      const { getByTestId, getByText, queryByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');

      expect(getByText('나가는 중...')).toBeTruthy();
      expect(queryByText('채팅방 나가기')).toBeNull();
    });

    it('채팅방 나가기를 누르면 확인 모달을 띄우고, 취소하면 나가지 않는다', async () => {
      const { getByTestId, getByText, queryByTestId } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));

      expect(getByText('채팅방을 나가시겠습니까?')).toBeTruthy();
      expect(queryByTestId('exit-complete-7')).toBeNull();

      await fireEvent.press(getByText('취소'));

      expect(queryByTestId('exit-complete-7')).toBeNull();
      expect(mockDeleteMutate).not.toHaveBeenCalled();
    });

    it('이미 취소되어 삭제 대상이 없는 상태에서 확인을 다시 눌러도 아무 일도 일어나지 않는다', async () => {
      const { getByTestId, getByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      // 애니메이션이 끝나기 전 바텀시트 컨텐츠가 남아있는 동안, 확인 버튼을 두 번 누른다.
      // 두 번째 클릭 시점에는 이미 deleteTargetRoomId가 null이므로 조기 반환되어야 한다.
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));

      expect(mockDeleteMutate).not.toHaveBeenCalled();
      // exitingRoomId가 최초 클릭 값 그대로 유지되어 여전히 슬라이드 아웃 중이어야 한다.
      expect(getByTestId('exit-complete-7')).toBeTruthy();
    });

    it('나가기 실패 콜백이 두 번 호출되어도(이미 복원된 뒤) 목록 상태가 안전하게 유지된다', async () => {
      const { getByTestId, getByText, queryByTestId } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));
      await fireEvent.press(getByTestId('exit-complete-7'));
      expect(queryByTestId('room-7')).toBeNull();

      const [, options] = mockDeleteMutate.mock.calls[0];
      await act(() => {
        options.onError();
      });
      expect(queryByTestId('room-7')).toBeTruthy();

      // 이미 복원되어 hiddenRoomIds에 해당 roomId가 없는 상태에서 onError가 다시 호출되어도
      // (예: 재시도 실패 등) 상태가 그대로 유지되어야 한다.
      await act(() => {
        options.onError();
      });
      expect(queryByTestId('room-7')).toBeTruthy();
    });
  });

  describe('재참여로 복원된 방', () => {
    beforeEach(() => {
      mockUseChatRooms.mockReturnValue(
        makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
      );
    });

    it('나가기 완료 후 같은 roomId가 서버 목록에 다시 나타나면(재참여) 화면에 다시 표시한다', async () => {
      const { getByTestId, getByText, queryByTestId, rerender } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));
      await fireEvent.press(getByTestId('exit-complete-7'));
      expect(queryByTestId('room-7')).toBeNull();

      // 나가기 요청이 서버에 성공적으로 반영됨
      const [, options] = mockDeleteMutate.mock.calls[0];
      await act(() => {
        options.onSuccess();
      });

      // 상품의 '채팅하기'로 재참여해 서버 목록에 같은 roomId가 다시 나타난 상황을 흉내낸다
      mockUseChatRooms.mockReturnValue(
        makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
      );
      await rerender(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      expect(queryByTestId('room-7')).toBeTruthy();
    });

    it('나가기 요청 응답을 아직 기다리는 중이면(pending) 목록에 남아있어도 되살리지 않는다', async () => {
      const { getByTestId, getByText, queryByTestId, rerender } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('채팅방 나가기'));
      await fireEvent.press(getByText('나가기'));
      await fireEvent.press(getByTestId('exit-complete-7'));
      expect(queryByTestId('room-7')).toBeNull();

      // onSuccess/onError가 아직 오지 않은 상태에서 폴링 응답이 먼저 도착해 목록에 그대로 남아있다
      mockUseChatRooms.mockReturnValue(
        makeChatRoomsReturn({ data: [{ roomId: 7, nickname: '방장' }] })
      );
      await rerender(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      expect(queryByTestId('room-7')).toBeNull();
    });
  });

  describe('채팅방 차단 / 신고', () => {
    beforeEach(() => {
      mockUseChatRooms.mockReturnValue(
        makeChatRoomsReturn({
          data: [{ roomId: 7, nickname: '방장', member: { memberId: 42, nickname: '광산주민' } }],
        })
      );
    });

    it('메뉴를 열면 차단하기/신고하기/채팅방 나가기 항목을 표시한다', async () => {
      const { getByTestId, getByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');

      expect(getByText('차단하기')).toBeTruthy();
      expect(getByText('신고하기')).toBeTruthy();
      expect(getByText('채팅방 나가기')).toBeTruthy();
    });

    it('차단하기를 누르면 상대방 닉네임으로 확인 AlertModal을 띄운다', async () => {
      const { getByTestId, getByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('차단하기'));

      expect(getByText('광산주민님을 차단하시겠습니까?')).toBeTruthy();
    });

    it('차단 확인 AlertModal에서 차단을 누르면 block.mutate를 호출한다', async () => {
      const { getByTestId, getByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('차단하기'));
      await fireEvent.press(getByText('차단'));

      expect(mockBlockMutate).toHaveBeenCalled();
    });

    it('차단 확인 AlertModal에서 취소를 누르면 block.mutate를 호출하지 않고 닫힌다', async () => {
      const { getByTestId, getByText, queryByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('차단하기'));
      await fireEvent.press(getByText('취소'));

      expect(mockBlockMutate).not.toHaveBeenCalled();
      expect(queryByText('광산주민님을 차단하시겠습니까?')).toBeNull();
    });

    it('신고하기를 누르면 메뉴를 닫고 해당 사용자의 memberId로 신고 페이지로 이동한다', async () => {
      const { getByTestId, getByText, queryByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      await fireEvent.press(getByText('신고하기'));

      expect(mockPush).toHaveBeenCalledWith('/report?memberId=42');

      // 바텀시트 닫힘 애니메이션(SHEET_TRANSITION_DURATION=500ms)이 끝나야 언마운트되는데,
      // CI에서 커버리지 계측 + 전체 스위트 동시 실행 시 리소스 경합으로 3000ms를 넘기는 경우가 있어
      // 여유를 크게 둔다. it()의 타임아웃도 함께 늘려야 waitFor가 끝까지 기다릴 수 있다.
      await waitFor(() => expect(queryByText('신고하기')).toBeNull(), { timeout: 10000 });
    }, 15000);

    it('메뉴에서 닫기를 누르면 메뉴가 닫힌다', async () => {
      const { getByTestId, getByText, queryByText } = await render(
        <>
          <ChatRoomList />
          <BottomSheetPortalOutlet />
        </>
      );

      await fireEvent(getByTestId('room-7'), 'longPress');
      expect(getByText('차단하기')).toBeTruthy();

      await fireEvent.press(getByText('닫기'));

      // 위와 동일하게 바텀시트 닫힘 애니메이션 완료를 기다리는 시간 여유를 크게 둔다.
      await waitFor(() => expect(queryByText('차단하기')).toBeNull(), { timeout: 10000 });
    }, 15000);
  });
});
