import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import Toast from 'react-native-toast-message';
import ProfileEditPageView from '../index';
import { useGetMyProfile } from '~/entity/profile/model/useGetMyProfile';
import { useUpdateProfile } from '~/entity/profile/model/useUpdateProfile';
import { useUpdateBranch } from '~/entity/profile/model/useUpdateBranch';
import { useUpdateDong } from '~/entity/profile/model/useUpdateDong';
import { getByType } from '~/test-utils';

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
  useSafeAreaInsets: jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 })),
}));

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

jest.mock('~/entity/profile/model/useGetMyProfile', () => ({ useGetMyProfile: jest.fn() }));
jest.mock('~/entity/profile/model/useUpdateProfile', () => ({ useUpdateProfile: jest.fn() }));
jest.mock('~/entity/profile/model/useUpdateBranch', () => ({ useUpdateBranch: jest.fn() }));
jest.mock('~/entity/profile/model/useUpdateDong', () => ({ useUpdateDong: jest.fn() }));

jest.mock('~/shared/ui', () => ({
  Header: ({ headerTitle }: any) => {
    const { Text } = require('react-native');
    return <Text testID="header">{headerTitle}</Text>;
  },
  Input: ({ label, value, onChangeText, placeholder }: any) => {
    const { TextInput } = require('react-native');
    return (
      <TextInput
        testID={`input-${label}`}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
      />
    );
  },
  Button: ({ children, onPress, disabled }: any) => {
    const { View, Text } = require('react-native');
    return (
      <View testID="submit-button" disabled={disabled} onPress={disabled ? undefined : onPress}>
        <Text>{children}</Text>
      </View>
    );
  },
}));

jest.mock('~/shared/ui/TextField', () => ({
  TextField: ({ label, value, onChangeText, placeholder }: any) => {
    const { TextInput } = require('react-native');
    return (
      <TextInput
        testID={`textfield-${label}`}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
      />
    );
  },
}));

jest.mock('~/entity/auth/ui/SpecialtiesDropdown', () => ({
  __esModule: true,
  default: ({ selectedItems, onSelect }: any) => {
    const { TouchableOpacity, Text } = require('react-native');
    return (
      <TouchableOpacity testID="specialties-dropdown" onPress={() => onSelect(['요리'])}>
        <Text>{selectedItems?.join(',')}</Text>
      </TouchableOpacity>
    );
  },
}));

const mockUseGetMyProfile = useGetMyProfile as jest.Mock;
const mockUseUpdateProfile = useUpdateProfile as jest.Mock;
const mockUseUpdateBranch = useUpdateBranch as jest.Mock;
const mockUseUpdateDong = useUpdateDong as jest.Mock;

const mockMutate = jest.fn();
const mockMutateBranch = jest.fn();
const mockMutateDong = jest.fn();

const defaultProfileData = {
  memberId: 1,
  nickname: '기존닉네임',
  specialties: ['빨래하기'],
  description: '기존 소개',
  placeName: '신창',
  dongName: '신창동',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUseGetMyProfile.mockReturnValue({ data: defaultProfileData, isLoading: false });
  mockUseUpdateProfile.mockReturnValue({ mutate: mockMutate, isPending: false });
  mockUseUpdateBranch.mockReturnValue({ mutate: mockMutateBranch, isPending: false });
  mockUseUpdateDong.mockReturnValue({ mutate: mockMutateDong, isPending: false });
});

describe('ProfileEditPageView', () => {
  it('로딩 중이면 ActivityIndicator를 표시한다', async () => {
    mockUseGetMyProfile.mockReturnValue({ data: undefined, isLoading: true });

    const { queryByTestId } = await render(<ProfileEditPageView />);

    const { ActivityIndicator } = require('react-native');
    expect(getByType(ActivityIndicator)).toBeTruthy();
    expect(queryByTestId('submit-button')).toBeNull();
  });

  it('프로필 데이터를 입력 필드 초기값으로 채운다', async () => {
    const { getByTestId } = await render(<ProfileEditPageView />);

    expect(getByTestId('input-별칭').props.value).toBe('기존닉네임');
    expect(getByTestId('textfield-자기소개').props.value).toBe('기존 소개');
  });

  it('헤더에 "내 정보 수정" 타이틀을 표시한다', async () => {
    const { getByTestId } = await render(<ProfileEditPageView />);

    expect(getByTestId('header').props.children).toBe('내 정보 수정');
  });

  it('필수 항목이 모두 채워지면 제출 버튼이 활성화된다', async () => {
    const { getByTestId } = await render(<ProfileEditPageView />);

    expect(getByTestId('submit-button').props.disabled).toBe(false);
  });

  it('닉네임이 비어있으면 제출 버튼이 비활성화된다', async () => {
    mockUseGetMyProfile.mockReturnValue({
      data: { ...defaultProfileData, nickname: '' },
      isLoading: false,
    });

    const { getByTestId } = await render(<ProfileEditPageView />);

    expect(getByTestId('submit-button').props.disabled).toBe(true);
  });

  it('특기가 없으면 제출 버튼이 비활성화된다', async () => {
    mockUseGetMyProfile.mockReturnValue({
      data: { ...defaultProfileData, specialties: [] },
      isLoading: false,
    });

    const { getByTestId } = await render(<ProfileEditPageView />);

    expect(getByTestId('submit-button').props.disabled).toBe(true);
  });

  it('자기소개가 비어있으면 제출 버튼이 비활성화된다', async () => {
    mockUseGetMyProfile.mockReturnValue({
      data: { ...defaultProfileData, description: '' },
      isLoading: false,
    });

    const { getByTestId } = await render(<ProfileEditPageView />);

    expect(getByTestId('submit-button').props.disabled).toBe(true);
  });

  it('제출 진행 중이면 버튼 텍스트가 "수정 중..."으로 바뀌고 비활성화된다', async () => {
    mockUseUpdateProfile.mockReturnValue({ mutate: mockMutate, isPending: true });

    const { getByText, getByTestId } = await render(<ProfileEditPageView />);

    expect(getByText('수정 중...')).toBeTruthy();
    expect(getByTestId('submit-button').props.disabled).toBe(true);
  });

  it('제출 버튼 클릭 시 유효한 데이터로 updateProfile mutation을 호출한다', async () => {
    const { getByTestId } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByTestId('submit-button'));

    expect(mockMutate).toHaveBeenCalledWith({
      nickname: '기존닉네임',
      specialties: ['빨래하기'],
      description: '기존 소개',
    });
  });

  it('닉네임을 변경하면 변경된 값으로 mutation을 호출한다', async () => {
    const { getByTestId } = await render(<ProfileEditPageView />);

    await fireEvent.changeText(getByTestId('input-별칭'), '새로운닉네임');
    await fireEvent.press(getByTestId('submit-button'));

    expect(mockMutate).toHaveBeenCalledWith(expect.objectContaining({ nickname: '새로운닉네임' }));
  });

  it('닉네임이 유효성 검사 정규식을 통과하지 못하면 에러 Toast를 표시하고 mutation을 호출하지 않는다', async () => {
    const { getByTestId } = await render(<ProfileEditPageView />);

    await fireEvent.changeText(getByTestId('input-별칭'), '!!!invalid###');
    await fireEvent.press(getByTestId('submit-button'));

    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text1: '입력 오류' })
    );
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('특기 선택 시 SpecialtiesDropdown의 onSelect가 상태를 갱신한다', async () => {
    mockUseGetMyProfile.mockReturnValue({
      data: { ...defaultProfileData, specialties: [] },
      isLoading: false,
    });

    const { getByTestId } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByTestId('specialties-dropdown'));
    await fireEvent.press(getByTestId('submit-button'));

    expect(mockMutate).toHaveBeenCalledWith(expect.objectContaining({ specialties: ['요리'] }));
  });

  it('서버가 예전 지점명(신창)을 줘도 바뀐 지점명으로 현재 지점을 표시한다', async () => {
    const { getByText } = await render(<ProfileEditPageView />);

    expect(getByText('신창지점')).toBeTruthy();
  });

  it.each(['고실마을지점', '고실마을', ' 고실마을 지점 '])(
    '서버 지점명이 "%s"여도 고실마을지점을 현재 지점으로 표시한다',
    async (placeName) => {
      mockUseGetMyProfile.mockReturnValue({
        data: { ...defaultProfileData, placeName },
        isLoading: false,
      });
      const { getByText, queryByText } = await render(<ProfileEditPageView />);

      expect(getByText('고실마을지점')).toBeTruthy();
      expect(queryByText('지점을 선택해주세요')).toBeNull();
    }
  );

  it('placeId가 있으면 지점명보다 placeId로 현재 지점을 고른다', async () => {
    mockUseGetMyProfile.mockReturnValue({
      data: { ...defaultProfileData, placeId: 2, placeName: '신창' },
      isLoading: false,
    });
    const { getByText, queryByText } = await render(<ProfileEditPageView />);

    expect(getByText('고실마을지점')).toBeTruthy();
    expect(queryByText('신창지점')).toBeNull();
  });

  it('지점을 선택하면 즉시 updateBranch mutation을 호출한다(제출 버튼과 무관)', async () => {
    const { getByText } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByText('신창지점'));
    await fireEvent.press(getByText('고실마을지점'));

    expect(mockMutateBranch).toHaveBeenCalledWith({ placeId: 2 }, expect.any(Object));
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('이미 선택된 지점을 다시 고르면 updateBranch를 호출하지 않는다', async () => {
    const { getAllByText, getByText } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByText('신창지점'));
    await fireEvent.press(getAllByText('신창지점')[1]);

    expect(mockMutateBranch).not.toHaveBeenCalled();
  });

  it('지점 변경에 실패하면 드롭다운을 이전 지점으로 되돌린다', async () => {
    mockMutateBranch.mockImplementation((_data, options) => options?.onError?.(new Error('실패')));
    const { getByText, queryByText } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByText('신창지점'));
    await fireEvent.press(getByText('고실마을지점'));

    expect(getByText('신창지점')).toBeTruthy();
    expect(queryByText('고실마을지점')).toBeNull();
  });

  it('서버 동 이름을 현재 동으로 표시한다', async () => {
    const { getByText } = await render(<ProfileEditPageView />);

    expect(getByText('신창동')).toBeTruthy();
  });

  it('동을 선택하면 즉시 updateDong mutation을 호출한다(제출 버튼과 무관)', async () => {
    const { getByText } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByText('신창동'));
    await fireEvent.press(getByText('수완동'));

    expect(mockMutateDong).toHaveBeenCalledWith({ dongName: '수완동' }, expect.any(Object));
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('이미 선택된 동을 다시 고르면 updateDong을 호출하지 않는다', async () => {
    const { getAllByText, getByText } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByText('신창동'));
    await fireEvent.press(getAllByText('신창동')[1]);

    expect(mockMutateDong).not.toHaveBeenCalled();
  });

  it('동 변경에 실패하면 드롭다운을 이전 동으로 되돌린다', async () => {
    mockMutateDong.mockImplementation((_data, options) => options?.onError?.(new Error('실패')));
    const { getByText, queryByText } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByText('신창동'));
    await fireEvent.press(getByText('수완동'));

    expect(getByText('신창동')).toBeTruthy();
    expect(queryByText('수완동')).toBeNull();
  });

  it('별칭을 바꾸지 않으면 서버에 저장된 원본 별칭을 그대로 보낸다(#780)', async () => {
    mockUseGetMyProfile.mockReturnValue({
      data: { ...defaultProfileData, nickname: '기존닉네임 ' },
      isLoading: false,
    });

    const { getByTestId } = await render(<ProfileEditPageView />);

    await fireEvent.changeText(getByTestId('textfield-자기소개'), '새 소개');
    await fireEvent.press(getByTestId('submit-button'));

    expect(mockMutate).toHaveBeenCalledWith({
      nickname: '기존닉네임 ',
      specialties: ['빨래하기'],
      description: '새 소개',
    });
  });

  it('기존 별칭이 현재 정규식에 맞지 않아도 바꾸지 않았으면 수정할 수 있다(#780)', async () => {
    mockUseGetMyProfile.mockReturnValue({
      data: { ...defaultProfileData, nickname: 'old_nick.' },
      isLoading: false,
    });

    const { getByTestId } = await render(<ProfileEditPageView />);

    await fireEvent.press(getByTestId('submit-button'));

    expect(Toast.show).not.toHaveBeenCalled();
    expect(mockMutate).toHaveBeenCalledWith(expect.objectContaining({ nickname: 'old_nick.' }));
  });
});
