import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { AxiosError } from 'axios';
import { getErrorMessage } from '~/shared/lib/errorHandler';
import { useSingleFlight } from '~/shared/lib/useSingleFlight';
import { findChatRoom } from '../api/findChatRoom';
import { createChatRoom } from '../api/createChatRoom';
import { getChatRooms } from '../api/getChatRooms';
import { getChatRoomData, CHAT_MESSAGE_PAGE_SIZE } from '../api/getChatMessages';
import { seedMessagePagesFromSnapshot, type ChatMessagePages } from '../lib/messageCache';
import { chatRoomKeys } from './useChatRooms';
import { chatMessageKeys, chatRoomDataKeys } from './chatQueryKeys';
import type { RoomId, ProductId } from '~/shared/types/chatType';

const isNotFoundError = (error: unknown) =>
  error instanceof AxiosError && error.response?.status === 404;

export const useChatEntry = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);

  // 채팅 목록에서 방을 누른 직후 호출해, 화면 전환 애니메이션이 끝났을 때 목록에서 보던 내용이
  // 바로 보이게 한다. 실패해도 채팅방 화면이 다시 받아오므로 조용히 무시한다
  const prefetchRoom = useCallback(
    (roomId: RoomId) => {
      queryClient
        .fetchQuery({
          queryKey: chatRoomDataKeys.room(roomId),
          queryFn: () => getChatRoomData(roomId),
          staleTime: 30 * 1000,
        })
        .then((data) => {
          // 방금 보낸 메시지가 snapshot에 아직 없을 수 있어 더 최신인 쪽을 남긴다
          queryClient.setQueryData<ChatMessagePages>(chatMessageKeys.room(roomId), (oldData) =>
            seedMessagePagesFromSnapshot(oldData, data.messages, CHAT_MESSAGE_PAGE_SIZE)
          );
        })
        .catch(() => {});
    },
    [queryClient]
  );

  const navigateToRoom = useCallback(
    async (roomId: RoomId) => {
      // 목록 캐시(chatRoomKeys.list())를 미리 채워야 채팅방 화면이 상대방 정보를
      // 정확히 표시한다. 채팅목록 화면을 거치지 않고 들어오는 진입 경로라
      // 캐시가 비어 있으면 메시지 기반 추정으로 폴백해 상대방 정보가 틀어진다.
      try {
        await queryClient.fetchQuery({
          queryKey: chatRoomKeys.list(),
          queryFn: getChatRooms,
          staleTime: 0,
        });
      } catch {}

      router.push(`/chatting/${roomId}`);
    },
    [router, queryClient]
  );

  // isLoading state는 렌더 전까지 반영되지 않아 연타 시 방 생성 요청이 중복되므로 ref로 잠근다.
  const navigateToChat = useSingleFlight(
    async (productId: ProductId) => {
      setIsLoading(true);

      try {
        const room = await findChatRoom(productId);
        await navigateToRoom(room.roomId);
      } catch (error) {
        // 채팅방이 아직 없으면(404) 새로 만든다. 서버 문구가 아니라 상태 코드로 판단한다
        if (isNotFoundError(error)) {
          try {
            const newRoom = await createChatRoom(productId);
            await navigateToRoom(newRoom.roomId);
          } catch (createError) {
            Toast.show({ type: 'error', text1: getErrorMessage(createError) });
          }
        } else {
          Toast.show({ type: 'error', text1: getErrorMessage(error) });
        }
      } finally {
        setIsLoading(false);
      }
    }
  );

  // 상품의 '채팅하기'로만 호출되는 명시적 재참여 경로. 나간 방이어도 GET으로 찾아 들어가면
  // 숨김이 풀리지 않으므로, 항상 POST로 기존 방을 재사용해 요청자의 숨김을 해제한다.
  // 과거 알림 클릭·거래신청 roomId 직행 같은 경로는 이 함수 대신 navigateToChat/navigateToRoom을
  // 그대로 써서 자동 재참여로 취급되지 않게 한다.
  const rejoinChat = useSingleFlight(
    async (productId: ProductId) => {
      setIsLoading(true);

      try {
        const room = await createChatRoom(productId);
        await navigateToRoom(room.roomId);
      } catch (error) {
        // API는 토스트를 띄우지 않으므로 여기서 안내한다
        Toast.show({
          type: 'error',
          text1: '채팅방에 들어가지 못했어요',
          text2: getErrorMessage(error),
        });
      } finally {
        setIsLoading(false);
      }
    }
  );

  return {
    navigateToChat,
    navigateToRoom,
    prefetchRoom,
    rejoinChat,
    isLoading,
  };
};
