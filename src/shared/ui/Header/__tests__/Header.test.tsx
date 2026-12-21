import { render, fireEvent } from '@testing-library/react-native';
import { Header } from '../index';

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
}));

jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function MockIcon(props: any) {
    return React.createElement(View, { testID: `icon-${props.name}` });
  };
});

const mockRouterBack = jest.requireMock('expo-router').router.back as jest.Mock;

describe('Header', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('headerTitle을 렌더링한다', async () => {
    const { getByText } = await render(<Header headerTitle="채팅방" />);
    expect(getByText('채팅방')).toBeTruthy();
  });

  it('onBack이 없으면 뒤로가기 버튼 클릭 시 router.back()을 호출한다', async () => {
    const { getByTestId } = await render(<Header headerTitle="채팅방" />);
    await fireEvent.press(getByTestId('icon-chevron-back'));
    expect(mockRouterBack).toHaveBeenCalledTimes(1);
  });

  it('onBack이 있으면 뒤로가기 버튼 클릭 시 onBack을 호출한다', async () => {
    const onBack = jest.fn();
    const { getByTestId } = await render(<Header headerTitle="채팅방" onBack={onBack} />);
    await fireEvent.press(getByTestId('icon-chevron-back'));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(mockRouterBack).not.toHaveBeenCalled();
  });

  it('showMenuButton이 true이면 메뉴 버튼을 렌더링한다', async () => {
    const { getByTestId } = await render(<Header headerTitle="채팅방" showMenuButton />);
    expect(getByTestId('icon-ellipsis-vertical')).toBeTruthy();
  });

  it('showMenuButton이 false이면 메뉴 버튼을 렌더링하지 않는다', async () => {
    const { queryByTestId } = await render(<Header headerTitle="채팅방" />);
    expect(queryByTestId('icon-ellipsis-vertical')).toBeNull();
  });

  it('메뉴 버튼 클릭 시 onMenuPress를 호출한다', async () => {
    const onMenuPress = jest.fn();
    const { getByTestId } = await render(
      <Header headerTitle="채팅방" showMenuButton onMenuPress={onMenuPress} />
    );
    await fireEvent.press(getByTestId('icon-ellipsis-vertical'));
    expect(onMenuPress).toHaveBeenCalledTimes(1);
  });

  it('onTitlePress가 있으면 타이틀 클릭 시 onTitlePress를 호출한다', async () => {
    const onTitlePress = jest.fn();
    const { getByText } = await render(<Header headerTitle="채팅방" onTitlePress={onTitlePress} />);
    await fireEvent.press(getByText('채팅방'));
    expect(onTitlePress).toHaveBeenCalledTimes(1);
  });

  it('연결되지 않은 동안에는 색 점과 함께 상태 문구를 보여준다', async () => {
    const { getByText, rerender, queryByText } = await render(
      <Header headerTitle="채팅방" connectionState="disconnected" />
    );
    expect(getByText('연결 끊김')).toBeTruthy();

    await rerender(<Header headerTitle="채팅방" connectionState="connecting" />);
    expect(getByText('연결 중')).toBeTruthy();

    await rerender(<Header headerTitle="채팅방" connectionState="connected" />);
    expect(queryByText('연결 중')).toBeNull();
    expect(queryByText('연결 끊김')).toBeNull();
  });

  it('연결 상태를 스크린리더용 라벨로도 제공한다', async () => {
    const { getByTestId } = await render(
      <Header headerTitle="채팅방" connectionState="connected" />
    );

    expect(getByTestId('header-connection-indicator').props.accessibilityLabel).toBe('연결됨');
  });

  it('뒤로가기·메뉴 버튼에 스크린리더용 라벨과 버튼 역할을 지정한다', async () => {
    const { getByRole } = await render(
      <Header headerTitle="제목" showMenuButton onMenuPress={jest.fn()} />
    );
    expect(getByRole('button', { name: '뒤로 가기' })).toBeTruthy();
    expect(getByRole('button', { name: '메뉴 더보기' })).toBeTruthy();
  });

  it('뒤로가기 버튼을 숨기면 스크린리더에서도 숨긴다', async () => {
    const { getByLabelText } = await render(<Header headerTitle="제목" showBackButton={false} />);
    const back = getByLabelText('뒤로 가기', { includeHiddenElements: true });
    expect(back.props.accessibilityElementsHidden).toBe(true);
    expect(back.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('스냅샷 - 기본 상태', async () => {
    const { toJSON } = await render(<Header headerTitle="광산구" />);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - connectionState connected', async () => {
    const { toJSON } = await render(<Header headerTitle="채팅방" connectionState="connected" />);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - connectionState connecting', async () => {
    const { toJSON } = await render(<Header headerTitle="채팅방" connectionState="connecting" />);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - connectionState disconnected', async () => {
    const { toJSON } = await render(<Header headerTitle="채팅방" connectionState="disconnected" />);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - 메뉴 버튼 있음', async () => {
    const { toJSON } = await render(<Header headerTitle="채팅방" showMenuButton />);
    expect(toJSON()).toMatchSnapshot();
  });
});
