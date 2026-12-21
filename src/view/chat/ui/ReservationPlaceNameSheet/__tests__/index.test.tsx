import React from 'react';
import { act, render, fireEvent } from '@testing-library/react-native';
import { TextInput, TouchableOpacity } from 'react-native';
import { ReservationPlaceNameSheet } from '../index';
import { getByType } from '~/test-utils';

let lastSheetProps: any = null;
jest.mock('~/shared/ui/BottomSheetModalWrapper', () => ({
  BottomSheetModalWrapper: (props: any) => {
    const { isVisible, children, title } = props;
    lastSheetProps = props;
    if (!isVisible) return null;
    const { View, Text } = require('react-native');
    return (
      <View>
        <Text>{title}</Text>
        {children}
      </View>
    );
  },
}));

// The real `~/shared/ui` barrel also re-exports `Footer`, which pulls in
// `expo-router` - a package this project's Jest/Babel setup cannot transform
// outside of app code (`import ... from 'expo-router'` fails with "Cannot use
// import statement outside a module" because expo-router's internals aren't
// covered by transformIgnorePatterns for this test target). We only need
// Button/Input here, so re-export the real (untouched) implementations
// directly from their own modules to sidestep the barrel entirely.
jest.mock('~/shared/ui', () => ({
  Button: require('~/shared/ui/Button').Button,
  Input: require('~/shared/ui/Input').Input,
}));

const defaultProps = {
  isVisible: true,
  onClose: jest.fn(),
  address: '광주 광산구 상무대로 100',
  placeName: '',
  onChangePlaceName: jest.fn(),
  onConfirm: jest.fn(),
};

beforeEach(() => {
  jest.clearAllMocks();
  lastSheetProps = null;
});

describe('ReservationPlaceNameSheet', () => {
  it('isVisible=false이면 렌더링하지 않는다', async () => {
    const { queryByText } = await render(
      <ReservationPlaceNameSheet {...defaultProps} isVisible={false} />
    );
    expect(queryByText('장소명 입력')).toBeNull();
  });

  it('address 텍스트를 렌더링한다', async () => {
    const { getByText } = await render(<ReservationPlaceNameSheet {...defaultProps} />);
    expect(getByText('광주 광산구 상무대로 100')).toBeTruthy();
  });

  it('입력 시 onChangePlaceName이 호출된다', async () => {
    const onChangePlaceName = jest.fn();
    const { getByPlaceholderText } = await render(
      <ReservationPlaceNameSheet {...defaultProps} onChangePlaceName={onChangePlaceName} />
    );

    await fireEvent.changeText(getByPlaceholderText('예: 상무역 2번 출구'), '상무역 2번 출구');

    expect(onChangePlaceName).toHaveBeenCalledWith('상무역 2번 출구');
  });

  it('placeName이 비어있으면 확인 버튼이 비활성화된다', async () => {
    await render(<ReservationPlaceNameSheet {...defaultProps} placeName="" />);

    expect(getByType(TouchableOpacity).props.disabled).toBe(true);
  });

  it('placeName이 공백뿐이면 확인 버튼이 비활성화된다', async () => {
    await render(<ReservationPlaceNameSheet {...defaultProps} placeName="   " />);

    expect(getByType(TouchableOpacity).props.disabled).toBe(true);
  });

  it('placeName이 있으면 확인 버튼이 활성화되고 눌렀을 때 onConfirm이 호출된다', async () => {
    const onConfirm = jest.fn();
    await render(
      <ReservationPlaceNameSheet
        {...defaultProps}
        placeName="상무역 2번 출구"
        onConfirm={onConfirm}
      />
    );

    const confirmButton = getByType(TouchableOpacity);
    expect(confirmButton.props.disabled).toBe(false);

    await fireEvent.press(confirmButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('시트 열림 애니메이션이 끝난 뒤에야 장소명 입력칸에 포커스한다', async () => {
    const focusSpy = jest.spyOn(TextInput.prototype, 'focus').mockImplementation(() => {});
    await render(<ReservationPlaceNameSheet {...defaultProps} />);

    expect(focusSpy).not.toHaveBeenCalled();

    await act(() => lastSheetProps.onOpenAnimationComplete());

    expect(focusSpy).toHaveBeenCalledTimes(1);
    focusSpy.mockRestore();
  });

  it('시트 닫기 요청을 onClose로 전달하고 기존 장소명을 초기값으로 보여준다', async () => {
    const onClose = jest.fn();
    const { getByDisplayValue } = await render(
      <ReservationPlaceNameSheet {...defaultProps} placeName="광산구청" onClose={onClose} />
    );

    expect(getByDisplayValue('광산구청')).toBeTruthy();
    lastSheetProps.onClose();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
