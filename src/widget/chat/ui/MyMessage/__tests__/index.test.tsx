import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { MyMessage } from '../index';
import { renderMessageContent } from '~/entity/chat';
import { useChatQueueStore, MESSAGE_STATUS } from '~/shared/store/useChatQueueStore';
import type { EnhancedChatMessage } from '~/entity/chat/model/useChatMessages';

jest.mock('~/shared/ui/ImageViewerModal', () => ({ ImageViewerModal: () => null }));

jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function MockIcon(props: any) {
    return React.createElement(View, { testID: `icon-${props.name}` });
  };
});

jest.mock('~/entity/chat', () => ({
  useImageLoader: jest.fn(() => ({})),
  formatMessageTime: jest.fn(() => '오후 3:00'),
  renderMessageContent: jest.fn(),
}));

// 테스트 렌더러에는 레이아웃이 없어 말풍선 위치 측정을 흉내 낸다
jest.mock('../../../model/measureAnchor', () => ({ measureAnchor: jest.fn() }));

jest.mock('~/shared/store/useChatQueueStore', () => ({
  useChatQueueStore: jest.fn(),
  MESSAGE_STATUS: {
    PENDING: 'pending',
    SENDING: 'sending',
    SENT: 'sent',
    FAILED: 'failed',
  },
}));

const mockRenderMessageContent = renderMessageContent as jest.Mock;
const { measureAnchor: mockMeasureAnchor } = jest.requireMock('../../../model/measureAnchor');
const mockUseChatQueueStore = useChatQueueStore as unknown as jest.Mock;

const makeMessage = (overrides: Partial<EnhancedChatMessage> = {}): EnhancedChatMessage =>
  ({
    messageId: 1,
    roomId: 1,
    content: '안녕하세요',
    messageType: 'TEXT',
    createdAt: '2026-07-08T06:00:00.000Z',
    images: [],
    senderNickname: '나',
    senderId: 1,
    checked: false,
    isMine: true,
    status: MESSAGE_STATUS.SENT,
    ...overrides,
  }) as EnhancedChatMessage;

let mockRetry: jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockRetry = jest.fn();
  mockUseChatQueueStore.mockImplementation((selector: any) => selector({ retry: mockRetry }));
  mockRenderMessageContent.mockReturnValue(<Text>안녕하세요</Text>);
});

describe('MyMessage', () => {
  it('content가 없으면 아무것도 렌더링하지 않는다', async () => {
    mockRenderMessageContent.mockReturnValue(null);

    const { toJSON } = await render(<MyMessage message={makeMessage()} />);

    expect(toJSON()).toBeNull();
  });

  it('메시지 내용을 렌더링한다', async () => {
    const { getByText } = await render(<MyMessage message={makeMessage()} />);

    expect(getByText('안녕하세요')).toBeTruthy();
  });

  it('포맷된 시간을 렌더링한다', async () => {
    const { getByText } = await render(<MyMessage message={makeMessage()} />);

    expect(getByText('오후 3:00')).toBeTruthy();
  });

  it('status가 PENDING이어도 낙관적으로 전송됨을 표시한다', async () => {
    const { getByText } = await render(
      <MyMessage message={makeMessage({ status: MESSAGE_STATUS.PENDING, checked: false })} isLast />
    );

    expect(getByText('전송됨')).toBeTruthy();
  });

  it('status가 SENDING이어도 낙관적으로 전송됨을 표시한다', async () => {
    const { getByText } = await render(
      <MyMessage message={makeMessage({ status: MESSAGE_STATUS.SENDING, checked: false })} isLast />
    );

    expect(getByText('전송됨')).toBeTruthy();
  });

  it('status가 FAILED이면 에러 아이콘과 재전송 버튼을 표시한다', async () => {
    const { getByTestId, getByText } = await render(
      <MyMessage message={makeMessage({ status: MESSAGE_STATUS.FAILED })} />
    );

    expect(getByTestId('icon-alert-circle-outline')).toBeTruthy();
    expect(getByText('재전송')).toBeTruthy();
  });

  it('status가 SENT이고 읽지 않았으면 전송됨을 표시하고 재전송 버튼이 없다', async () => {
    const { getByText, queryByText } = await render(
      <MyMessage message={makeMessage({ status: MESSAGE_STATUS.SENT, checked: false })} isLast />
    );

    expect(getByText('전송됨')).toBeTruthy();
    expect(queryByText('재전송')).toBeNull();
  });

  it('status가 SENT이고 읽었으면 읽음을 표시한다', async () => {
    const { getByText } = await render(
      <MyMessage message={makeMessage({ status: MESSAGE_STATUS.SENT, checked: true })} isLast />
    );

    expect(getByText('읽음')).toBeTruthy();
  });

  it('마지막 메시지가 아니면 전송됨/읽음을 표시하지 않는다', async () => {
    const { queryByText } = await render(
      <MyMessage
        message={makeMessage({ status: MESSAGE_STATUS.SENT, checked: true })}
        isLast={false}
      />
    );

    expect(queryByText('읽음')).toBeNull();
    expect(queryByText('전송됨')).toBeNull();
  });

  it('재전송 버튼을 누르면 tempId로 retry가 호출된다', async () => {
    const { getByText } = await render(
      <MyMessage
        message={makeMessage({ status: MESSAGE_STATUS.FAILED, tempId: 'temp-1' } as any)}
      />
    );

    await fireEvent.press(getByText('재전송'));

    expect(mockRetry).toHaveBeenCalledWith('temp-1');
  });

  it('tempId가 없으면 재전송 버튼을 눌러도 retry가 호출되지 않는다', async () => {
    const { getByText } = await render(
      <MyMessage message={makeMessage({ status: MESSAGE_STATUS.FAILED })} />
    );

    await fireEvent.press(getByText('재전송'));

    expect(mockRetry).not.toHaveBeenCalled();
  });

  describe('수정/삭제', () => {
    it('길게 누르면 메뉴에서 같은 자리에 띄울 수 있도록 말풍선의 화면상 위치와 함께 호출한다', async () => {
      const onLongPress = jest.fn();
      const message = makeMessage();
      mockMeasureAnchor.mockImplementation(
        (_node: unknown, onMeasured: (anchor: unknown) => void) =>
          onMeasured({ x: 120, y: 400, width: 200, height: 48 })
      );
      const { getByTestId } = await render(
        <MyMessage message={message} onLongPress={onLongPress} />
      );

      await fireEvent(getByTestId('my-message-bubble-1'), 'longPress');

      expect(onLongPress).toHaveBeenCalledWith(message, { x: 120, y: 400, width: 200, height: 48 });
    });

    it('onLongPress가 없으면 말풍선을 길게 눌러도 반응하지 않는다', async () => {
      const { getByTestId } = await render(<MyMessage message={makeMessage()} />);

      expect(getByTestId('my-message-bubble-1').props.accessibilityHint).toBeUndefined();
    });

    it('수정된 메시지에는 (수정됨)을 표시한다', async () => {
      const { getByText } = await render(
        <MyMessage message={makeMessage({ editedAt: '2026-07-08T07:00:00.000Z' })} />
      );

      expect(getByText('(수정됨)')).toBeTruthy();
    });

    it('수정하지 않은 메시지에는 (수정됨)을 표시하지 않는다', async () => {
      const { queryByText } = await render(<MyMessage message={makeMessage()} />);

      expect(queryByText('(수정됨)')).toBeNull();
    });
  });
});
