import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ReservationConfirmModal } from '../index';

jest.mock('~/shared/ui', () => ({
  BottomSheetModalWrapper: ({ isVisible, children, onClose }: any) => {
    if (!isVisible) return null;
    const { View, TouchableOpacity } = require('react-native');
    return (
      <View>
        <TouchableOpacity testID="modal-close-button" onPress={onClose} />
        {children}
      </View>
    );
  },
  Button: ({ children, onPress }: any) => {
    const { TouchableOpacity, Text } = require('react-native');
    return (
      <TouchableOpacity onPress={onPress}>
        <Text>{children}</Text>
      </TouchableOpacity>
    );
  },
}));

const defaultProps = {
  isVisible: true,
  onClose: jest.fn(),
  onConfirm: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('ReservationConfirmModal', () => {
  it('isVisible=false이면 렌더링하지 않는다', async () => {
    const { queryByText } = await render(
      <ReservationConfirmModal {...defaultProps} isVisible={false} />
    );

    expect(queryByText('예약하기')).toBeNull();
  });

  it('isVisible=true이면 예약하기/닫기 버튼을 표시한다', async () => {
    const { getByText } = await render(<ReservationConfirmModal {...defaultProps} />);

    expect(getByText('예약하기')).toBeTruthy();
    expect(getByText('닫기')).toBeTruthy();
  });

  it('예약하기 버튼을 누르면 onConfirm이 호출된다', async () => {
    const onConfirm = jest.fn();
    const { getByText } = await render(
      <ReservationConfirmModal {...defaultProps} onConfirm={onConfirm} />
    );

    await fireEvent.press(getByText('예약하기'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('닫기 버튼을 누르면 onClose가 호출된다', async () => {
    const onClose = jest.fn();
    const { getByText } = await render(
      <ReservationConfirmModal {...defaultProps} onClose={onClose} />
    );

    await fireEvent.press(getByText('닫기'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('모달 닫기(오버레이)로 닫히면 onClose가 호출된다', async () => {
    const onClose = jest.fn();
    const { getByTestId } = await render(
      <ReservationConfirmModal {...defaultProps} onClose={onClose} />
    );

    await fireEvent.press(getByTestId('modal-close-button'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
