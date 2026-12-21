import React from 'react';
import { Text, Platform } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import SignupForm from '../index';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  SafeAreaProvider: ({ children }: any) => children,
  useSafeAreaInsets: jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 })),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
}));
jest.mock('~/shared/assets/svg/BackArrow', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('View', null) };
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('SignupForm', () => {
  it('title과 description을 렌더링한다', async () => {
    const { getByText } = await render(
      <SignupForm title="회원가입" description="이름을 입력해주세요" onNext={jest.fn()}>
        <Text>자식 컴포넌트</Text>
      </SignupForm>
    );

    expect(getByText('회원가입')).toBeTruthy();
    expect(getByText('이름을 입력해주세요')).toBeTruthy();
    expect(getByText('자식 컴포넌트')).toBeTruthy();
  });

  it('nextButtonText 기본값은 "다음"이다', async () => {
    const { getByText } = await render(
      <SignupForm title="T" description="D" onNext={jest.fn()}>
        <Text>child</Text>
      </SignupForm>
    );

    expect(getByText('다음')).toBeTruthy();
  });

  it('nextButtonText prop을 렌더링한다', async () => {
    const { getByText } = await render(
      <SignupForm title="T" description="D" onNext={jest.fn()} nextButtonText="시작">
        <Text>child</Text>
      </SignupForm>
    );

    expect(getByText('시작')).toBeTruthy();
  });

  it('onNext 버튼 클릭 시 onNext 콜백이 호출된다', async () => {
    const mockOnNext = jest.fn();
    const { getByText } = await render(
      <SignupForm title="T" description="D" onNext={mockOnNext} nextButtonText="다음">
        <Text>child</Text>
      </SignupForm>
    );

    await fireEvent.press(getByText('다음'));
    expect(mockOnNext).toHaveBeenCalled();
  });

  it('onBack prop이 있으면 뒤로 버튼 클릭 시 onBack이 호출된다', async () => {
    const mockOnBack = jest.fn();
    const { getByText } = await render(
      <SignupForm title="T" description="D" onNext={jest.fn()} onBack={mockOnBack}>
        <Text>child</Text>
      </SignupForm>
    );

    await fireEvent.press(getByText('뒤로'));
    expect(mockOnBack).toHaveBeenCalled();
  });

  it('onBack prop이 없으면 뒤로 버튼 클릭 시 router.back이 호출된다', async () => {
    const { getByText } = await render(
      <SignupForm title="T" description="D" onNext={jest.fn()}>
        <Text>child</Text>
      </SignupForm>
    );

    await fireEvent.press(getByText('뒤로'));
    expect(router.back).toHaveBeenCalled();
  });

  it('Android 플랫폼에서도 정상 렌더링된다', async () => {
    const original = Platform.OS;
    (Platform as any).OS = 'android';

    const { getByText } = await render(
      <SignupForm title="Android" description="테스트" onNext={jest.fn()}>
        <Text>child</Text>
      </SignupForm>
    );

    expect(getByText('Android')).toBeTruthy();
    (Platform as any).OS = original;
  });
});
