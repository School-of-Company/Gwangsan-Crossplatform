import React from 'react';
import { Keyboard } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useSignupFormField } from '~/entity/auth/model/useAuthSelectors';
import DongStep from '../index';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('~/entity/auth/model/useAuthSelectors', () => ({
  useSignupFormField: jest.fn(),
}));

jest.mock('~/entity/auth/ui/SignupForm', () => {
  const React = require('react');
  const { View, TouchableOpacity, Text } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, onNext, onBack, title, description, nextButtonText }: any) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, title),
        React.createElement(Text, null, description),
        children,
        React.createElement(
          TouchableOpacity,
          { testID: 'next-button', onPress: onNext },
          React.createElement(Text, null, nextButtonText || '다음')
        ),
        onBack
          ? React.createElement(
              TouchableOpacity,
              { testID: 'back-button', onPress: onBack },
              React.createElement(Text, null, '뒤로')
            )
          : null
      ),
  };
});

const mockUseSignupFormField = jest.mocked(useSignupFormField);
const mockRouterPush = jest.mocked(router.push);

const mockUpdateField = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockUseSignupFormField.mockReturnValue({ value: '', updateField: mockUpdateField });
});

describe('DongStep — 렌더링', () => {
  it('타이틀, 설명, 검색 입력 필드를 렌더링한다', async () => {
    const { getByText, getByPlaceholderText } = await render(<DongStep />);

    expect(getByText('회원가입')).toBeTruthy();
    expect(getByText('동네를 선택해주세요')).toBeTruthy();
    expect(getByPlaceholderText('동네를 검색해주세요')).toBeTruthy();
  });
});

describe('DongStep — 검색 및 선택', () => {
  it('검색어를 입력하면 일치하는 동네 목록이 표시된다', async () => {
    const { getByPlaceholderText, getByText } = await render(<DongStep />);

    await fireEvent.changeText(getByPlaceholderText('동네를 검색해주세요'), '평');

    expect(getByText('평동')).toBeTruthy();
  });

  it('동네를 선택하면 검색 결과가 닫히고 선택값이 입력창에 표시된다', async () => {
    const { getByPlaceholderText, getByText, queryByText } = await render(<DongStep />);

    await fireEvent.changeText(getByPlaceholderText('동네를 검색해주세요'), '평');
    await fireEvent.press(getByText('평동'));

    expect(getByPlaceholderText('동네를 검색해주세요').props.value).toBe('평동');
    expect(queryByText('첨단1동')).toBeNull();
  });

  it('동네를 선택하면 키보드가 내려간다', async () => {
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss');
    const { getByPlaceholderText, getByText } = await render(<DongStep />);

    await fireEvent.changeText(getByPlaceholderText('동네를 검색해주세요'), '평');
    await fireEvent.press(getByText('평동'));

    expect(dismissSpy).toHaveBeenCalled();
  });
});

describe('DongStep — 유효성 검사', () => {
  it('동네를 선택하지 않고 다음 클릭 시 에러 메시지를 표시한다', async () => {
    const { getByTestId, getByText } = await render(<DongStep />);

    await fireEvent.press(getByTestId('next-button'));

    await waitFor(() => {
      expect(getByText('동네를 입력해주세요')).toBeTruthy();
    });
    expect(mockRouterPush).not.toHaveBeenCalled();
  });

  it('검색어 변경 시 기존 에러가 초기화된다', async () => {
    const { getByTestId, getByText, queryByText, getByPlaceholderText } = await render(
      <DongStep />
    );

    await fireEvent.press(getByTestId('next-button'));
    await waitFor(() => {
      expect(getByText('동네를 입력해주세요')).toBeTruthy();
    });

    await fireEvent.changeText(getByPlaceholderText('동네를 검색해주세요'), '평');

    expect(queryByText('동네를 입력해주세요')).toBeNull();
  });
});

describe('DongStep — 키보드 제출 및 포커스', () => {
  it('검색 결과가 1개일 때 제출하면 해당 동네가 자동 선택된다', async () => {
    const { getByPlaceholderText } = await render(<DongStep />);

    const input = getByPlaceholderText('동네를 검색해주세요');
    await fireEvent.changeText(input, '평');
    await fireEvent(input, 'onSubmitEditing');

    expect(input.props.value).toBe('평동');
  });

  it('검색 결과가 여러 개일 때 제출하면 결과 목록이 계속 표시된다', async () => {
    const { getByPlaceholderText, getByText } = await render(<DongStep />);

    const input = getByPlaceholderText('동네를 검색해주세요');
    await fireEvent.changeText(input, '첨단');
    await fireEvent(input, 'onSubmitEditing');

    expect(getByText('첨단1동')).toBeTruthy();
    expect(getByText('첨단2동')).toBeTruthy();
  });

  it('검색 결과가 없을 때 제출해도 아무 항목도 선택되지 않는다', async () => {
    const { getByPlaceholderText } = await render(<DongStep />);

    const input = getByPlaceholderText('동네를 검색해주세요');
    await fireEvent.changeText(input, '존재하지않는동');
    await fireEvent(input, 'onSubmitEditing');

    expect(input.props.value).toBe('존재하지않는동');
  });

  it('에러가 표시된 상태에서 목록에서 동네를 선택하면 에러가 초기화된다', async () => {
    const { getByPlaceholderText, getByText, getByTestId, queryByText } = await render(
      <DongStep />
    );

    // 검색어만 입력한 상태(dongName은 아직 비어있음)에서 다음 버튼을 눌러 에러를 표시시킨다.
    // 이때 검색 결과 목록은 여전히 표시되어 있다.
    await fireEvent.changeText(getByPlaceholderText('동네를 검색해주세요'), '평');
    await fireEvent.press(getByTestId('next-button'));
    await waitFor(() => {
      expect(getByText('동네를 입력해주세요')).toBeTruthy();
    });

    await fireEvent.press(getByText('평동'));

    expect(queryByText('동네를 입력해주세요')).toBeNull();
  });

  it('선택된 동네와 동일한 텍스트를 다시 입력하면 선택값이 초기화되지 않는다', async () => {
    const { getByPlaceholderText, getByText, getByTestId } = await render(<DongStep />);

    const input = getByPlaceholderText('동네를 검색해주세요');
    await fireEvent.changeText(input, '평');
    await fireEvent.press(getByText('평동'));

    // 선택된 값과 동일한 텍스트를 다시 입력 — dongName이 초기화되지 않아야 한다.
    await fireEvent.changeText(input, '평동');
    await fireEvent.press(getByTestId('next-button'));

    expect(mockUpdateField).toHaveBeenCalledWith('평동');
    expect(mockRouterPush).toHaveBeenCalledWith('/signup/placeName');
  });

  it('입력창에 포커스하면 검색 결과 목록이 다시 표시된다', async () => {
    const { getByPlaceholderText, getByText, queryAllByText } = await render(<DongStep />);

    const input = getByPlaceholderText('동네를 검색해주세요');
    await fireEvent.changeText(input, '평');
    await fireEvent.press(getByText('평동'));

    // 선택 직후에는 결과 목록이 닫혀 텍스트 항목이 존재하지 않는다 (입력값은 TextInput의 value prop일 뿐).
    expect(queryAllByText('평동')).toHaveLength(0);

    await fireEvent(input, 'onFocus');

    expect(queryAllByText('평동')).toHaveLength(1);
  });
});

describe('DongStep — 다음 단계로 이동', () => {
  it('동네를 선택한 뒤 다음 클릭 시 updateField와 nextStep이 호출된다', async () => {
    const { getByPlaceholderText, getByText, getByTestId } = await render(<DongStep />);

    await fireEvent.changeText(getByPlaceholderText('동네를 검색해주세요'), '평');
    await fireEvent.press(getByText('평동'));
    await fireEvent.press(getByTestId('next-button'));

    expect(mockUpdateField).toHaveBeenCalledWith('평동');
    expect(mockRouterPush).toHaveBeenCalledWith('/signup/placeName');
  });
});
