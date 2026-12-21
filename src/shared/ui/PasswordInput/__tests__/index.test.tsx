import React from 'react';
import { TextInput, TouchableOpacity } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { PasswordInput } from '../index';
import { getByType } from '~/test-utils';

describe('PasswordInput', () => {
  it('label을 렌더링한다', async () => {
    const { getByText } = await render(<PasswordInput label="비밀번호" />);
    expect(getByText('비밀번호')).toBeTruthy();
  });

  it('기본적으로 secureTextEntry가 true이다', async () => {
    await render(<PasswordInput label="비밀번호" />);
    expect(getByType(TextInput).props.secureTextEntry).toBe(true);
  });

  it('토글 버튼 클릭 시 secureTextEntry가 false로 바뀐다', async () => {
    await render(<PasswordInput label="비밀번호" />);
    await fireEvent.press(getByType(TouchableOpacity));
    expect(getByType(TextInput).props.secureTextEntry).toBe(false);
  });

  it('토글 버튼 라벨이 비밀번호 표시 상태에 맞게 바뀐다', async () => {
    const { getByRole } = await render(<PasswordInput label="비밀번호" />);
    await fireEvent.press(getByRole('button', { name: '비밀번호 보기' }));
    expect(getByRole('button', { name: '비밀번호 숨기기' })).toBeTruthy();
  });

  it('토글 버튼을 두 번 클릭하면 다시 secureTextEntry가 true로 바뀐다', async () => {
    await render(<PasswordInput label="비밀번호" />);
    await fireEvent.press(getByType(TouchableOpacity));
    await fireEvent.press(getByType(TouchableOpacity));
    expect(getByType(TextInput).props.secureTextEntry).toBe(true);
  });

  it('onChangeText 콜백을 호출한다', async () => {
    const onChangeText = jest.fn();
    await render(<PasswordInput label="비밀번호" onChangeText={onChangeText} />);
    await fireEvent.changeText(getByType(TextInput), '1234');
    expect(onChangeText).toHaveBeenCalledWith('1234');
  });

  it('스냅샷 - 기본 (숨김 상태)', async () => {
    const { toJSON } = await render(<PasswordInput label="비밀번호" />);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - 토글 후 (보임 상태)', async () => {
    const { toJSON } = await render(<PasswordInput label="비밀번호" />);
    await fireEvent.press(getByType(TouchableOpacity));
    expect(toJSON()).toMatchSnapshot();
  });
});
