import React from 'react';
import { Keyboard } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { ReservationMiniMap } from '../ReservationMiniMap';

jest.mock('~/view/chat/ui/ReservationLocationPage/KakaoMapMarkerWebView', () => {
  const { View } = require('react-native');
  return {
    KakaoMapMarkerWebView: (props: { center: unknown; title?: string }) => (
      <View testID="kakao-marker-map" {...props} />
    ),
  };
});

const baseProps = { latitude: 35.14, longitude: 126.79, placeName: '광산구청' };

describe('ReservationMiniMap', () => {
  it('처음에는 접힌 상태로 장소명만 보여준다', async () => {
    const { getByText, queryByTestId } = await render(<ReservationMiniMap {...baseProps} />);

    expect(getByText('예약 장소 · 광산구청')).toBeTruthy();
    expect(queryByTestId('kakao-marker-map')).toBeNull();
  });

  it('장소명이 없으면 기본 문구를 보여준다', async () => {
    const { getByText } = await render(<ReservationMiniMap {...baseProps} placeName={null} />);

    expect(getByText('예약 장소')).toBeTruthy();
  });

  it('누르면 지도가 펼쳐지고 다시 누르면 접힌다', async () => {
    const { getByTestId, queryByTestId } = await render(<ReservationMiniMap {...baseProps} />);

    await fireEvent.press(getByTestId('reservation-mini-map-toggle'));
    expect(getByTestId('kakao-marker-map').props.center).toEqual({
      latitude: 35.14,
      longitude: 126.79,
    });
    expect(getByTestId('kakao-marker-map').props.title).toBe('광산구청');

    await fireEvent.press(getByTestId('reservation-mini-map-toggle'));
    expect(queryByTestId('kakao-marker-map')).toBeNull();
  });

  it('키보드가 올라오면 펼쳐진 지도를 접는다', async () => {
    const handlers: (() => void)[] = [];
    const remove = jest.fn();
    const addListener = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      _event: string,
      handler: () => void
    ) => {
      handlers.push(handler);
      return { remove };
    }) as unknown as typeof Keyboard.addListener);

    const { getByTestId, queryByTestId, unmount } = await render(
      <ReservationMiniMap {...baseProps} />
    );

    await fireEvent.press(getByTestId('reservation-mini-map-toggle'));
    expect(getByTestId('kakao-marker-map')).toBeTruthy();

    await act(() => handlers.forEach((handler) => handler()));
    expect(queryByTestId('kakao-marker-map')).toBeNull();

    await unmount();
    expect(remove).toHaveBeenCalled();
    addListener.mockRestore();
  });
});
