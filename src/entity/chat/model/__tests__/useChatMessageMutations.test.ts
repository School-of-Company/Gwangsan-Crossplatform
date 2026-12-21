import { act, waitFor } from '@testing-library/react-native';
import { AxiosError, AxiosHeaders } from 'axios';
import Toast from 'react-native-toast-message';
import { renderHookWithProviders } from '~/test-utils';
import { useUpdateChatMessage } from '../useUpdateChatMessage';
import { useDeleteChatMessage } from '../useDeleteChatMessage';
import { updateChatMessage } from '../../api/updateChatMessage';
import { deleteChatMessage } from '../../api/deleteChatMessage';
import { chatMessageKeys } from '../chatQueryKeys';
import { chatRoomKeys } from '../useChatRooms';
import type { ChatMessageResponse, ChatRoomListItem } from '../chatTypes';
import {
  createMessagePages,
  flattenMessagePages,
  type ChatMessagePage,
  type ChatMessagePages,
} from '../../lib/messageCache';

// 메시지 캐시는 페이지 단위(무한 쿼리)라 한 페이지짜리 캐시로 감싸 넣는다
const asPages = (messages: readonly unknown[]): ChatMessagePages =>
  createMessagePages({ messages: messages as ChatMessagePage['messages'], nextCursor: null });

jest.mock('../../api/updateChatMessage', () => ({ updateChatMessage: jest.fn() }));
jest.mock('../../api/deleteChatMessage', () => ({ deleteChatMessage: jest.fn() }));
jest.mock('../useChatRooms', () => ({
  chatRoomKeys: { all: ['chatRooms'], list: () => ['chatRooms', 'list'] },
}));
jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

const mockUpdate = updateChatMessage as jest.Mock;
const mockDelete = deleteChatMessage as jest.Mock;

const ROOM_ID = 1;

const message = (messageId: number, content = `메시지 ${messageId}`): ChatMessageResponse => ({
  messageId,
  roomId: ROOM_ID,
  content,
  messageType: 'TEXT',
  createdAt: `2026-09-29T12:0${messageId}:00.000Z`,
  senderNickname: '나',
  senderId: 1,
  checked: false,
  isMine: true,
});

const room = (messageId: number, lastMessage: string): ChatRoomListItem => ({
  roomId: ROOM_ID,
  member: { memberId: 2, nickname: '상대방' },
  messageId,
  lastMessage,
  lastMessageType: 'TEXT',
  lastMessageTime: '2026-09-29T12:02:00.000Z',
  unreadMessageCount: 0,
  product: { productId: 1, title: '상품', images: [] },
});

// 서버(Gwangsan-Server#424)는 아직 저장되지 않은 메시지(전송 직후)에 이 안내와 함께 404를 준다
const NOT_FOUND_MESSAGE =
  '채팅 메시지를 찾을 수 없습니다. 전송 직후라면 잠시 후 다시 시도해 주세요.';
const notFoundError = () =>
  new AxiosError(NOT_FOUND_MESSAGE, '404', undefined, undefined, {
    status: 404,
    statusText: 'Not Found',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

describe('useUpdateChatMessage', () => {
  it('수정 요청을 보내고 메시지 캐시에 수정 내용과 수정 시각을 반영한다', async () => {
    mockUpdate.mockResolvedValue(undefined);
    const { result, queryClient } = await renderHookWithProviders(() =>
      useUpdateChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1), message(2)]));

    await act(() => result.current.mutate({ messageId: 2, content: '고친 내용' }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockUpdate).toHaveBeenCalledWith(2, '고친 내용');
    const cached = flattenMessagePages(
      queryClient.getQueryData<ChatMessagePages>(chatMessageKeys.room(ROOM_ID))
    );
    expect(cached?.[1].content).toBe('고친 내용');
    expect(cached?.[1].editedAt).toEqual(expect.any(String));
  });

  it('서버가 수정 시각을 돌려주면 그 값으로 맞춘다', async () => {
    mockUpdate.mockResolvedValue({ content: '서버 내용', editedAt: '2026-09-29T13:00:00.000Z' });
    const { result, queryClient } = await renderHookWithProviders(() =>
      useUpdateChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1)]));

    await act(() => result.current.mutate({ messageId: 1, content: '내 내용' }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(
      flattenMessagePages(
        queryClient.getQueryData<ChatMessagePages>(chatMessageKeys.room(ROOM_ID))
      )?.[0]
    ).toEqual(
      expect.objectContaining({ content: '서버 내용', editedAt: '2026-09-29T13:00:00.000Z' })
    );
  });

  it('수정한 메시지가 채팅방 목록의 마지막 메시지면 미리보기도 바꾼다', async () => {
    mockUpdate.mockResolvedValue(undefined);
    const { result, queryClient } = await renderHookWithProviders(() =>
      useUpdateChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(2)]));
    queryClient.setQueryData(chatRoomKeys.list(), [room(2, '메시지 2')]);

    await act(() => result.current.mutate({ messageId: 2, content: '고친 내용' }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData<ChatRoomListItem[]>(chatRoomKeys.list())?.[0].lastMessage).toBe(
      '고친 내용'
    );
  });

  it('실패하면 이전 내용으로 되돌리고 서버 에러 메시지를 토스트로 보여준다', async () => {
    mockUpdate.mockRejectedValue(new Error('24시간이 지난 메시지는 수정할 수 없습니다.'));
    const { result, queryClient } = await renderHookWithProviders(() =>
      useUpdateChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1)]));

    await act(() => result.current.mutate({ messageId: 1, content: '고친 내용' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(
      flattenMessagePages(queryClient.getQueryData<ChatMessagePages>(chatMessageKeys.room(ROOM_ID)))
    ).toEqual([message(1)]);
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
        text2: '24시간이 지난 메시지는 수정할 수 없습니다.',
      })
    );
  });
});

describe('useDeleteChatMessage', () => {
  it('삭제 요청을 보내고 메시지 캐시에서 해당 메시지를 뺀다', async () => {
    mockDelete.mockResolvedValue(undefined);
    const { result, queryClient } = await renderHookWithProviders(() =>
      useDeleteChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1), message(2)]));

    await act(() => result.current.mutate(1));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockDelete).toHaveBeenCalledWith(1);
    expect(
      flattenMessagePages(queryClient.getQueryData<ChatMessagePages>(chatMessageKeys.room(ROOM_ID)))
    ).toEqual([message(2)]);
  });

  it('채팅방 목록의 마지막 메시지를 지우면 목록을 다시 받아온다', async () => {
    mockDelete.mockResolvedValue(undefined);
    const { result, queryClient } = await renderHookWithProviders(() =>
      useDeleteChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1), message(2)]));
    queryClient.setQueryData(chatRoomKeys.list(), [room(2, '메시지 2')]);
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

    await act(() => result.current.mutate(2));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: chatRoomKeys.list() });
  });

  it('마지막 메시지가 아니면 목록을 다시 받아오지 않는다', async () => {
    mockDelete.mockResolvedValue(undefined);
    const { result, queryClient } = await renderHookWithProviders(() =>
      useDeleteChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1), message(2)]));
    queryClient.setQueryData(chatRoomKeys.list(), [room(2, '메시지 2')]);
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

    await act(() => result.current.mutate(1));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidateSpy).not.toHaveBeenCalledWith({ queryKey: chatRoomKeys.list() });
  });

  it('전송 직후라 아직 저장되지 않아 404가 나면 되돌리고 서버 안내를 보여준다', async () => {
    mockDelete.mockRejectedValue(notFoundError());
    const { result, queryClient } = await renderHookWithProviders(() =>
      useDeleteChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1), message(2)]));

    await act(() => result.current.mutate(1));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(
      flattenMessagePages(queryClient.getQueryData<ChatMessagePages>(chatMessageKeys.room(ROOM_ID)))
    ).toEqual([message(1), message(2)]);
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text2: NOT_FOUND_MESSAGE })
    );
  });

  it('실패하면 지운 메시지를 되돌리고 토스트로 알린다', async () => {
    mockDelete.mockRejectedValue(new Error('권한이 없습니다.'));
    const { result, queryClient } = await renderHookWithProviders(() =>
      useDeleteChatMessage(ROOM_ID)
    );
    queryClient.setQueryData(chatMessageKeys.room(ROOM_ID), asPages([message(1), message(2)]));

    await act(() => result.current.mutate(1));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(
      flattenMessagePages(queryClient.getQueryData<ChatMessagePages>(chatMessageKeys.room(ROOM_ID)))
    ).toEqual([message(1), message(2)]);
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text2: '권한이 없습니다.' })
    );
  });
});
