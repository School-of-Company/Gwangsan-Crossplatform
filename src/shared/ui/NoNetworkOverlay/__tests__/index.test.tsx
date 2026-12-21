import React from 'react';
import { Modal } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import NetInfo from '@react-native-community/netinfo';
import { NoNetworkOverlay } from '../index';
import { getByType } from '~/test-utils';

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(),
}));

describe('NoNetworkOverlay', () => {
  beforeEach(() => jest.clearAllMocks());

  it('재시도 버튼을 누르면 NetInfo.fetch를 호출한다', async () => {
    const { getByText } = await render(<NoNetworkOverlay visible />);

    await fireEvent.press(getByText('재시도'));

    expect(NetInfo.fetch).toHaveBeenCalledTimes(1);
  });

  it('visible이 true이면 안내 텍스트와 재시도 버튼을 렌더링한다', async () => {
    const { getByText } = await render(<NoNetworkOverlay visible />);
    expect(getByText('인터넷에 연결되어 있지 않아요.')).toBeTruthy();
    expect(getByText(/Wi-Fi나 셀룰러 데이터 연결 상태를/)).toBeTruthy();
    expect(getByText('재시도')).toBeTruthy();
  });

  it('visible prop이 Modal에 그대로 전달된다 (true)', async () => {
    await render(<NoNetworkOverlay visible />);
    expect(getByType(Modal).props.visible).toBe(true);
  });

  it('visible이 false이면 안내를 렌더링하지 않는다', async () => {
    const { queryByText } = await render(<NoNetworkOverlay visible={false} />);
    expect(queryByText('인터넷에 연결되어 있지 않아요.')).toBeNull();
  });

  it('스냅샷 - visible true', async () => {
    const { toJSON } = await render(<NoNetworkOverlay visible />);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - visible false', async () => {
    const { toJSON } = await render(<NoNetworkOverlay visible={false} />);
    expect(toJSON()).toMatchSnapshot();
  });
});
