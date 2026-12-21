import React from 'react';
import { Dimensions, FlatList, Modal } from 'react-native';
import { render, fireEvent, act } from '@testing-library/react-native';
import Toast from 'react-native-toast-message';
import { ImageViewerModal } from '../index';
import { saveImageToLibrary } from '~/shared/lib/saveImageToLibrary';
import { getByType, getPressHandler } from '~/test-utils';

jest.mock('~/shared/lib/saveImageToLibrary', () => ({ saveImageToLibrary: jest.fn() }));
jest.mock('react-native-toast-message', () => ({ __esModule: true, default: { show: jest.fn() } }));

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
  const { Pressable } = require('react-native');
  return {
    ZoomableImage: ({ onTap }: any) => <Pressable testID="zoomable-image" onPress={onTap} />,
  };
});

const images = ['https://example.com/1.png', 'https://example.com/2.png'];

describe('ImageViewerModal', () => {
  it('이미지가 없으면 아무것도 렌더링하지 않는다', async () => {
    const { toJSON } = await render(<ImageViewerModal visible images={[]} onClose={jest.fn()} />);

    expect(toJSON()).toBeNull();
  });

  it('여러 장이면 현재 위치를 표시한다', async () => {
    const { getByText } = await render(
      <ImageViewerModal visible images={images} onClose={jest.fn()} />
    );

    expect(getByText('1 / 2')).toBeTruthy();
  });

  it('한 장이면 위치 표시를 비운다', async () => {
    const { queryByText } = await render(
      <ImageViewerModal visible images={[images[0]]} onClose={jest.fn()} />
    );

    expect(queryByText(/\//)).toBeNull();
  });

  it('닫기 버튼을 누르면 onClose를 호출한다', async () => {
    const onClose = jest.fn();
    const { getByLabelText } = await render(
      <ImageViewerModal visible images={images} onClose={onClose} />
    );

    await fireEvent.press(getByLabelText('닫기'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('이미지를 한 번 탭하면 위치 표시가 숨겨지고, 다시 탭하면 나타난다', async () => {
    const { getAllByTestId, queryByText } = await render(
      <ImageViewerModal visible images={images} onClose={jest.fn()} />
    );

    await fireEvent.press(getAllByTestId('zoomable-image')[0]);
    expect(queryByText('1 / 2')).toBeNull();

    await fireEvent.press(getAllByTestId('zoomable-image')[0]);
    expect(queryByText('1 / 2')).toBeTruthy();
  });

  it('옆으로 넘기면 현재 위치가 바뀐다', async () => {
    const { getByText } = await render(
      <ImageViewerModal visible images={images} onClose={jest.fn()} />
    );
    const { width } = Dimensions.get('window');

    await fireEvent(getByType(FlatList), 'momentumScrollEnd', {
      nativeEvent: { contentOffset: { x: width } },
    });

    expect(getByText('2 / 2')).toBeTruthy();
  });

  it('모달이 열리면 시작 위치로 초기화한다', async () => {
    const { getByText } = await render(
      <ImageViewerModal visible images={images} initialIndex={1} onClose={jest.fn()} />
    );

    await fireEvent(getByType(Modal), 'show');

    expect(getByText('2 / 2')).toBeTruthy();
  });

  describe('사진 저장', () => {
    const mockSave = saveImageToLibrary as jest.Mock;

    beforeEach(() => {
      jest.clearAllMocks();
    });

    const pressSave = async (getByLabelText: (label: string) => any) => {
      await act(async () => {
        await fireEvent.press(getByLabelText('사진 저장'));
      });
    };

    it('저장 버튼을 누르면 현재 사진을 저장하고 성공 토스트를 띄운다', async () => {
      mockSave.mockResolvedValue('saved');
      const { getByLabelText } = await render(
        <ImageViewerModal visible images={images} initialIndex={1} onClose={jest.fn()} />
      );

      await pressSave(getByLabelText);

      expect(mockSave).toHaveBeenCalledWith(images[1]);
      expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }));
    });

    it('권한이 거부되면 권한 안내 토스트를 띄운다', async () => {
      mockSave.mockResolvedValue('denied');
      const { getByLabelText } = await render(
        <ImageViewerModal visible images={images} onClose={jest.fn()} />
      );

      await pressSave(getByLabelText);

      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error', text1: '권한 필요' })
      );
    });

    it('저장에 실패하면 실패 토스트를 띄운다', async () => {
      mockSave.mockResolvedValue('failed');
      const { getByLabelText } = await render(
        <ImageViewerModal visible images={images} onClose={jest.fn()} />
      );

      await pressSave(getByLabelText);

      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error', text1: '사진을 저장하지 못했어요' })
      );
    });

    it('저장 중에 다시 눌러도 한 번만 저장한다', async () => {
      let resolve: (v: string) => void = () => {};
      mockSave.mockReturnValue(new Promise<string>((r) => (resolve = r)));
      const { getByLabelText } = await render(
        <ImageViewerModal visible images={images} onClose={jest.fn()} />
      );

      const press = getPressHandler(getByLabelText('사진 저장'));
      await act(() => {
        press();
        press();
      });
      await act(async () => {
        resolve('saved');
      });

      expect(mockSave).toHaveBeenCalledTimes(1);
    });
  });
});
