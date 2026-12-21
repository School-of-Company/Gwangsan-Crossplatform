import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { router } from 'expo-router';
import Inform from '../index';
import { resetNavigationLock } from '~/shared/lib/navigationGuard';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
}));

jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'MaterialCommunityIcons');

const mockRouterPush = router.push as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  resetNavigationLock();
});

describe('Inform', () => {
  it('head, dong, place를 렌더링한다', async () => {
    const { getByText } = await render(<Inform dong="송정동" place="광산구청" head="우리 동네" />);

    expect(getByText('우리 동네')).toBeTruthy();
    expect(getByText('송정동 광산구청')).toBeTruthy();
  });

  it('onEditPress가 없으면 수정 버튼을 보여주지 않는다', async () => {
    const { queryByText } = await render(
      <Inform dong="송정동" place="광산구청" head="우리 동네" />
    );

    expect(queryByText('동·지점 수정')).toBeNull();
  });

  it('onEditPress가 있으면 수정 버튼을 눌렀을 때 호출한다', async () => {
    const onEditPress = jest.fn();
    const { getByText } = await render(
      <Inform dong="송정동" place="광산구청" head="우리 동네" onEditPress={onEditPress} />
    );

    await fireEvent.press(getByText('동·지점 수정'));

    expect(onEditPress).toHaveBeenCalledTimes(1);
  });

  it('"물건" 카드 클릭 시 OBJECT 타입으로 이동한다', async () => {
    const { getByText } = await render(<Inform dong="송정동" place="광산구청" head="우리 동네" />);

    await fireEvent.press(getByText('물건'));

    expect(mockRouterPush).toHaveBeenCalledWith('/post?type=OBJECT');
  });

  it('"서비스" 카드 클릭 시 SERVICE 타입으로 이동한다', async () => {
    const { getByText } = await render(<Inform dong="송정동" place="광산구청" head="우리 동네" />);

    await fireEvent.press(getByText('서비스'));

    expect(mockRouterPush).toHaveBeenCalledWith('/post?type=SERVICE');
  });

  it('같은 카드를 연타해도 화면은 한 번만 열린다', async () => {
    const { getByText } = await render(<Inform dong="송정동" place="광산구청" head="우리 동네" />);

    await fireEvent.press(getByText('물건'));
    await fireEvent.press(getByText('물건'));
    await fireEvent.press(getByText('물건'));

    expect(mockRouterPush).toHaveBeenCalledTimes(1);
  });

  it('물건과 서비스를 연달아 눌러도 화면은 한 번만 열린다', async () => {
    const { getByText } = await render(<Inform dong="송정동" place="광산구청" head="우리 동네" />);

    await fireEvent.press(getByText('물건'));
    await fireEvent.press(getByText('서비스'));

    expect(mockRouterPush).toHaveBeenCalledTimes(1);
    expect(mockRouterPush).toHaveBeenCalledWith('/post?type=OBJECT');
  });
});
