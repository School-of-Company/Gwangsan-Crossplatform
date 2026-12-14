import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ImageViewerModal } from '../index';

jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  const { View } = require('react-native');
  return function MockIcon(props: any) {
    return React.createElement(View, { testID: `icon-${props.name}` });
  };
});

jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  return { GestureHandlerRootView: View };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../ZoomableImage', () => {
  const { View } = require('react-native');
  return { ZoomableImage: () => <View testID="zoomable-image" /> };
});

const images = ['https://example.com/1.png', 'https://example.com/2.png'];

describe('ImageViewerModal', () => {
  it('이미지가 없으면 아무것도 렌더링하지 않는다', () => {
    const { toJSON } = render(<ImageViewerModal visible images={[]} onClose={jest.fn()} />);

    expect(toJSON()).toBeNull();
  });

  it('여러 장이면 현재 위치를 표시한다', () => {
    const { getByText } = render(<ImageViewerModal visible images={images} onClose={jest.fn()} />);

    expect(getByText('1 / 2')).toBeTruthy();
  });

  it('한 장이면 위치 표시를 비운다', () => {
    const { queryByText } = render(
      <ImageViewerModal visible images={[images[0]]} onClose={jest.fn()} />
    );

    expect(queryByText(/\//)).toBeNull();
  });

  it('닫기 버튼을 누르면 onClose를 호출한다', () => {
    const onClose = jest.fn();
    const { getByLabelText } = render(
      <ImageViewerModal visible images={images} onClose={onClose} />
    );

    fireEvent.press(getByLabelText('닫기'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
