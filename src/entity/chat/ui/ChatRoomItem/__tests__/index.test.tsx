import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ChatRoomItem } from '../index';
import type { ChatRoomListItem } from '../../../model/chatTypes';
import { getAllByType } from '~/test-utils';

jest.mock('~/shared/lib/formatDate', () => ({
  formatDate: jest.fn(() => '방금 전'),
}));

const baseRoom: ChatRoomListItem = {
  roomId: 1,
  member: { memberId: 5, nickname: '판매자' },
  messageId: 100,
  lastMessage: '안녕하세요',
  lastMessageType: 'TEXT',
  lastMessageTime: '2026-05-28T01:00:00.000Z',
  unreadMessageCount: 0,
  product: {
    productId: 10,
    title: '상품 제목',
    images: [{ imageId: 1, imageUrl: 'https://example.com/product.png' }],
  },
};

describe('ChatRoomItem', () => {
  it('상품 제목, 상대방 닉네임, 마지막 메시지, 시간을 표시한다', async () => {
    const { getByText } = await render(<ChatRoomItem room={baseRoom} onPress={jest.fn()} />);

    expect(getByText('상품 제목')).toBeTruthy();
    expect(getByText('판매자')).toBeTruthy();
    expect(getByText('안녕하세요')).toBeTruthy();
    expect(getByText('방금 전')).toBeTruthy();
  });

  it('lastMessageType이 IMAGE면 사진 안내 문구를 표시한다', async () => {
    const room = { ...baseRoom, lastMessageType: 'IMAGE' as const };
    const { getByText, queryByText } = await render(
      <ChatRoomItem room={room} onPress={jest.fn()} />
    );

    expect(getByText('📷 사진을 보냈습니다.')).toBeTruthy();
    expect(queryByText('안녕하세요')).toBeNull();
  });

  it('unreadMessageCount가 0이면 뱃지를 표시하지 않는다', async () => {
    const { queryByText } = await render(<ChatRoomItem room={baseRoom} onPress={jest.fn()} />);

    expect(queryByText('0')).toBeNull();
  });

  it('unreadMessageCount가 있으면 뱃지에 숫자를 표시한다', async () => {
    const room = { ...baseRoom, unreadMessageCount: 3 };
    const { getByText } = await render(<ChatRoomItem room={room} onPress={jest.fn()} />);

    expect(getByText('3')).toBeTruthy();
  });

  it('상품 이미지가 있으면 해당 이미지를 사용한다', async () => {
    await render(<ChatRoomItem room={baseRoom} onPress={jest.fn()} />);
    const { Image } = require('expo-image');

    const images = getAllByType(Image);
    expect(images[0].props.source).toEqual({ uri: 'https://example.com/product.png' });
  });

  it('상품 이미지가 없으면 기본 프로필 이미지를 사용한다', async () => {
    const room = { ...baseRoom, product: { ...baseRoom.product, images: [] } };
    await render(<ChatRoomItem room={room} onPress={jest.fn()} />);
    const { Image } = require('expo-image');

    const images = getAllByType(Image);
    expect(images[0].props.source).not.toEqual({ uri: undefined });
    expect(typeof images[0].props.source).not.toBe('string');
  });

  it('isCompleted면 거래완료 태그를 표시한다', async () => {
    const room = { ...baseRoom, product: { ...baseRoom.product, isCompleted: true } };
    const { getByTestId, getByText } = await render(
      <ChatRoomItem room={room} onPress={jest.fn()} />
    );

    expect(getByTestId('trade-status-tag')).toBeTruthy();
    expect(getByText('거래완료')).toBeTruthy();
  });

  it('isReserved면 예약중 태그를 표시한다', async () => {
    const room = { ...baseRoom, product: { ...baseRoom.product, isReserved: true } };
    const { getByText } = await render(<ChatRoomItem room={room} onPress={jest.fn()} />);

    expect(getByText('예약중')).toBeTruthy();
  });

  it('isCompleted도 isReserved도 아니면 거래중 태그를 표시한다', async () => {
    const { getByText, queryByText } = await render(
      <ChatRoomItem room={baseRoom} onPress={jest.fn()} />
    );

    expect(getByText('거래중')).toBeTruthy();
    expect(queryByText('예약중')).toBeNull();
    expect(queryByText('거래완료')).toBeNull();
  });

  it('isCompleted가 isReserved보다 우선한다', async () => {
    const room = {
      ...baseRoom,
      product: { ...baseRoom.product, isCompleted: true, isReserved: true },
    };
    const { getByText, queryByText } = await render(
      <ChatRoomItem room={room} onPress={jest.fn()} />
    );

    expect(getByText('거래완료')).toBeTruthy();
    expect(queryByText('예약중')).toBeNull();
  });

  it('누르면 onPress에 roomId를 전달한다', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<ChatRoomItem room={baseRoom} onPress={onPress} />);

    await fireEvent.press(getByText('상품 제목'));

    expect(onPress).toHaveBeenCalledWith(1);
  });

  it('길게 누르면 onLongPress에 roomId를 전달한다', async () => {
    const onLongPress = jest.fn();
    const { getByText } = await render(
      <ChatRoomItem room={baseRoom} onPress={jest.fn()} onLongPress={onLongPress} />
    );

    await fireEvent(getByText('상품 제목'), 'longPress');

    expect(onLongPress).toHaveBeenCalledWith(1);
  });

  it('onLongPress가 없어도 길게 눌렀을 때 에러가 발생하지 않는다', async () => {
    const { getByText } = await render(<ChatRoomItem room={baseRoom} onPress={jest.fn()} />);

    await fireEvent(getByText('상품 제목'), 'longPress');
  });

  it('메뉴 버튼을 누르면 onMenuPress에 roomId를 전달한다', async () => {
    const onMenuPress = jest.fn();
    await render(<ChatRoomItem room={baseRoom} onPress={jest.fn()} onMenuPress={onMenuPress} />);
    const { TouchableOpacity } = require('react-native');

    const buttons = getAllByType(TouchableOpacity);
    await fireEvent.press(buttons[1]);

    expect(onMenuPress).toHaveBeenCalledWith(1);
  });

  it('메뉴 버튼에 스크린리더용 라벨을 지정한다', async () => {
    const onMenuPress = jest.fn();
    const { getByRole } = await render(
      <ChatRoomItem room={baseRoom} onPress={jest.fn()} onMenuPress={onMenuPress} />
    );

    await fireEvent.press(getByRole('button', { name: '채팅방 메뉴' }));
    expect(onMenuPress).toHaveBeenCalledWith(1);
  });

  it('onMenuPress가 없어도 메뉴 버튼을 눌렀을 때 에러가 발생하지 않는다', async () => {
    await render(<ChatRoomItem room={baseRoom} onPress={jest.fn()} />);
    const { TouchableOpacity } = require('react-native');

    const buttons = getAllByType(TouchableOpacity);

    await fireEvent.press(buttons[1]);
  });

  describe('슬라이드 아웃 애니메이션', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('isExiting이 true가 되면 애니메이션 시간이 지난 뒤 onExited를 roomId와 함께 호출한다', async () => {
      const onExited = jest.fn();
      await render(
        <ChatRoomItem room={baseRoom} onPress={jest.fn()} isExiting onExited={onExited} />
      );

      expect(onExited).not.toHaveBeenCalled();

      jest.advanceTimersByTime(220);

      expect(onExited).toHaveBeenCalledWith(1);
    });

    it('isExiting이 아니면 시간이 지나도 onExited를 호출하지 않는다', async () => {
      const onExited = jest.fn();
      await render(<ChatRoomItem room={baseRoom} onPress={jest.fn()} onExited={onExited} />);

      jest.advanceTimersByTime(1000);

      expect(onExited).not.toHaveBeenCalled();
    });

    it('isExiting이면 눌러도 onPress가 호출되지 않는다', async () => {
      const onPress = jest.fn();
      const { getByText } = await render(
        <ChatRoomItem room={baseRoom} onPress={onPress} isExiting onExited={jest.fn()} />
      );

      await fireEvent.press(getByText('상품 제목'));

      expect(onPress).not.toHaveBeenCalled();
    });
  });
});
