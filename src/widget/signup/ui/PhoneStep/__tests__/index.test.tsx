import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import Toast from 'react-native-toast-message';
import { router, useLocalSearchParams } from 'expo-router';
import { sendSms } from '~/entity/auth/api/sendSms';
import { verifySms } from '~/entity/auth/api/verifySms';
import { useSignupFormField } from '~/entity/auth/model/useAuthSelectors';
import PhoneStep from '../index';

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));

jest.mock('~/entity/auth/api/sendSms', () => ({ sendSms: jest.fn() }));
jest.mock('~/entity/auth/api/verifySms', () => ({ verifySms: jest.fn() }));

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
const mockRouterReplace = jest.mocked(router.replace);
const mockUseLocalSearchParams = jest.mocked(useLocalSearchParams);
const mockSendSms = jest.mocked(sendSms);
const mockVerifySms = jest.mocked(verifySms);

const mockUpdatePhoneNumber = jest.fn();
const mockUpdateVerificationCode = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockUseSignupFormField.mockImplementation((field: string) => {
    if (field === 'phoneNumber') return { value: '', updateField: mockUpdatePhoneNumber };
    return { value: '', updateField: mockUpdateVerificationCode };
  });
});

describe('PhoneStep — 렌더링', () => {
  it('타이틀, 설명, 전화번호 입력 필드를 렌더링한다', async () => {
    const { getByText, getByPlaceholderText } = await render(<PhoneStep />);

    expect(getByText('회원가입')).toBeTruthy();
    expect(getByText('전화번호를 입력해주세요')).toBeTruthy();
    expect(getByPlaceholderText('전화번호를 입력해주세요')).toBeTruthy();
  });

  it('인증번호 입력 필드는 인증 요청 전에는 보이지 않는다', async () => {
    const { queryByPlaceholderText } = await render(<PhoneStep />);

    expect(queryByPlaceholderText('인증번호를 입력해주세요')).toBeNull();
  });
});

describe('PhoneStep — 인증 요청', () => {
  it('유효한 전화번호로 인증 요청 시 인증번호 입력 필드가 표시된다', async () => {
    mockSendSms.mockResolvedValue(undefined);

    const { getByPlaceholderText, getByText } = await render(<PhoneStep />);

    await fireEvent.changeText(getByPlaceholderText('전화번호를 입력해주세요'), '01012345678');
    await fireEvent.press(getByText('인증'));

    await waitFor(() => {
      expect(mockSendSms).toHaveBeenCalledWith('01012345678');
    });
    await waitFor(() => {
      expect(getByPlaceholderText('인증번호를 입력해주세요')).toBeTruthy();
    });
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', text1: '인증번호 전송 완료' })
    );
  });

  it('SMS 전송 실패 시 에러 메시지를 표시한다', async () => {
    mockSendSms.mockRejectedValue(new Error('이미 가입된 번호'));

    const { getByPlaceholderText, getByText } = await render(<PhoneStep />);

    await fireEvent.changeText(getByPlaceholderText('전화번호를 입력해주세요'), '01012345678');
    await fireEvent.press(getByText('인증'));

    await waitFor(() => {
      expect(getByText('이미 가입된 번호')).toBeTruthy();
    });
  });
});

describe('PhoneStep — 인증번호 확인 및 다음 단계', () => {
  it('인증 완료 후 다음 클릭 시 값이 저장되고 nextStep이 호출된다', async () => {
    mockSendSms.mockResolvedValue(undefined);
    mockVerifySms.mockResolvedValue(undefined);

    const { getByPlaceholderText, getByText, getByTestId } = await render(<PhoneStep />);

    await fireEvent.changeText(getByPlaceholderText('전화번호를 입력해주세요'), '01012345678');
    await fireEvent.press(getByText('인증'));
    await waitFor(() => expect(getByPlaceholderText('인증번호를 입력해주세요')).toBeTruthy());

    await fireEvent.changeText(getByPlaceholderText('인증번호를 입력해주세요'), '123456');
    await fireEvent.press(getByText('인증'));

    await waitFor(() => {
      expect(mockVerifySms).toHaveBeenCalledWith('01012345678', '123456');
    });

    await waitFor(() => expect(getByText('인증완료')).toBeTruthy());

    await fireEvent.press(getByTestId('next-button'));

    expect(mockUpdatePhoneNumber).toHaveBeenCalledWith('01012345678');
    expect(mockUpdateVerificationCode).toHaveBeenCalledWith('123456');
    expect(mockRouterPush).toHaveBeenCalledWith('/signup/dongName');
  });
});

describe('PhoneStep — 인증 만료 후 재인증(#784)', () => {
  beforeEach(() => {
    mockUseLocalSearchParams.mockReturnValue({ reverify: 'true' });
  });

  afterEach(() => {
    mockUseLocalSearchParams.mockReturnValue({});
  });

  it('재인증 안내 문구를 보여준다', async () => {
    const { getByText } = await render(<PhoneStep />);

    expect(getByText('인증 시간이 지나 전화번호를 다시 인증해주세요')).toBeTruthy();
  });

  it('재인증 완료 후 다음 클릭 시 남은 단계를 건너뛰고 추천인 입력 단계로 돌아간다', async () => {
    mockSendSms.mockResolvedValue(undefined);
    mockVerifySms.mockResolvedValue(undefined);

    const { getByPlaceholderText, getByText, getByTestId } = await render(<PhoneStep />);

    await fireEvent.changeText(getByPlaceholderText('전화번호를 입력해주세요'), '01012345678');
    await fireEvent.press(getByText('인증'));
    await waitFor(() => expect(getByPlaceholderText('인증번호를 입력해주세요')).toBeTruthy());

    await fireEvent.changeText(getByPlaceholderText('인증번호를 입력해주세요'), '123456');
    await fireEvent.press(getByText('인증'));
    await waitFor(() => expect(getByText('인증완료')).toBeTruthy());

    await fireEvent.press(getByTestId('next-button'));

    expect(mockRouterReplace).toHaveBeenCalledWith('/signup/recommender');
    expect(mockRouterPush).not.toHaveBeenCalled();
  });
});
