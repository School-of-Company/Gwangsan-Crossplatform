import React, { useState } from 'react';
import { fireEvent, waitFor, act } from '@testing-library/react-native';
import { ActionSheetIOS, Alert, Platform, TouchableOpacity } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { renderWithProviders } from '~/test-utils';
import ImageUploader from '../index';
import { useUploadImage } from '~/shared/model/useUploadImage';
import { logger } from '~/shared/lib/logger';
import type { ImageType } from '~/shared/types/imageType';

jest.mock('~/shared/model/useUploadImage', () => ({
  useUploadImage: jest.fn(),
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
}));

jest.mock('react-native-toast-message', () => ({
  show: jest.fn(),
}));

jest.mock('~/shared/lib/logger', () => ({
  logger: { error: jest.fn(), warn: jest.fn() },
}));

const mockUseUploadImage = useUploadImage as jest.Mock;
const mockRequestGalleryPermission = ImagePicker.requestMediaLibraryPermissionsAsync as jest.Mock;
const mockRequestCameraPermission = ImagePicker.requestCameraPermissionsAsync as jest.Mock;
const mockLaunchGallery = ImagePicker.launchImageLibraryAsync as jest.Mock;
const mockLaunchCamera = ImagePicker.launchCameraAsync as jest.Mock;

const setupUploadMock = (mutateAsync = jest.fn()) => {
  mockUseUploadImage.mockReturnValue({ mutateAsync });
  return mutateAsync;
};

// ActionSheet를 갤러리(1) 선택으로 고정
const mockActionSheetGallery = () =>
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation((_opts: any, cb: any) => cb(1));

// ActionSheet를 카메라(2) 선택으로 고정
const mockActionSheetCamera = () =>
  jest
    .spyOn(ActionSheetIOS, 'showActionSheetWithOptions')
    .mockImplementation((_opts: any, cb: any) => cb(2));

beforeEach(() => {
  jest.clearAllMocks();
  setupUploadMock();
  mockActionSheetGallery();
  // 기본값: 권한 거부 (ActionSheet 콜백 후 비동기 흐름이 조용히 종료되도록)
  mockRequestGalleryPermission.mockResolvedValue({ granted: false });
  mockRequestCameraPermission.mockResolvedValue({ granted: false });
});

// images 상태를 직접 관리하는 래퍼 (removeImageByUri가 images prop에 의존하므로 필요)
const StatefulImageUploader = ({
  onImagesChange,
  onImageIdsChange,
  onUploadStateChange,
  initialImages,
}: {
  onImagesChange?: jest.Mock;
  onImageIdsChange?: jest.Mock;
  onUploadStateChange?: jest.Mock;
  initialImages?: ImageType[];
}) => {
  const [images, setImages] = useState<string[]>(
    () => initialImages?.map((img) => img.imageUrl) ?? []
  );
  return (
    <ImageUploader
      images={images}
      initialImages={initialImages}
      onImagesChange={(newImages) => {
        setImages(newImages);
        onImagesChange?.(newImages);
      }}
      onImageIdsChange={onImageIdsChange}
      onUploadStateChange={onUploadStateChange}
    />
  );
};

// 버튼 쿼리 헬퍼 (TouchableOpacity accessibilityRole 미설정 환경 대응)
const getButtons = (container: ReturnType<typeof renderWithProviders>) =>
  container.UNSAFE_getAllByType(TouchableOpacity);

describe('ImageUploader', () => {
  describe('렌더링', () => {
    it('title을 렌더링한다', () => {
      const { getByText } = renderWithProviders(<ImageUploader title="사진 업로드" />);
      expect(getByText('사진 업로드')).toBeTruthy();
    });

    it('기본 title은 "사진첨부"이다', () => {
      const { getByText } = renderWithProviders(<ImageUploader />);
      expect(getByText('사진첨부')).toBeTruthy();
    });

    it('images prop으로 이미지 2개와 첨부 버튼을 렌더링한다', () => {
      const container = renderWithProviders(
        <ImageUploader images={['file://a.jpg', 'file://b.jpg']} />
      );
      // 이미지 버튼 2개 + 첨부 버튼 1개
      expect(getButtons(container)).toHaveLength(3);
    });

    it('readonly=true이면 첨부 버튼이 렌더링되지 않는다', () => {
      const container = renderWithProviders(<ImageUploader images={['file://a.jpg']} readonly />);
      // 첨부 버튼도 삭제 배지도 없다
      expect(container.UNSAFE_queryAllByType(TouchableOpacity)).toHaveLength(0);
    });

    it('maxImages 도달 시 첨부 버튼이 렌더링되지 않는다', () => {
      const container = renderWithProviders(
        <ImageUploader images={['file://a.jpg', 'file://b.jpg']} maxImages={2} />
      );
      expect(getButtons(container)).toHaveLength(2);
    });

    it('현재 이미지 개수와 최대 개수를 "n/max" 형태로 표시한다', () => {
      const { getByText } = renderWithProviders(
        <ImageUploader images={['file://a.jpg', 'file://b.jpg']} maxImages={5} />
      );
      expect(getByText('2/5')).toBeTruthy();
    });

    it('이미지가 없으면 "0/max"로 표시한다', () => {
      const { getByText } = renderWithProviders(<ImageUploader maxImages={5} />);
      expect(getByText('0/5')).toBeTruthy();
    });
  });

  describe('썸네일 삭제', () => {
    it('사진을 한 번 누르면 휴지통만 나타나고 삭제되지 않는다', () => {
      const onImagesChange = jest.fn();
      const { getByLabelText, getByTestId, queryByTestId } = renderWithProviders(
        <ImageUploader images={['file://a.jpg']} onImagesChange={onImagesChange} />
      );

      expect(queryByTestId('image-uploader-trash-0')).toBeNull();
      fireEvent.press(getByLabelText('사진 1, 누르면 삭제 버튼 표시'));

      expect(getByTestId('image-uploader-trash-0')).toBeTruthy();
      expect(onImagesChange).not.toHaveBeenCalled();
    });

    it('휴지통이 나타난 상태에서 한 번 더 누르면 삭제된다', () => {
      const onImagesChange = jest.fn();
      const { getByLabelText } = renderWithProviders(
        <ImageUploader images={['file://a.jpg']} onImagesChange={onImagesChange} />
      );

      fireEvent.press(getByLabelText('사진 1, 누르면 삭제 버튼 표시'));
      fireEvent.press(getByLabelText('사진 1 삭제'));

      expect(onImagesChange).toHaveBeenCalledWith([]);
    });

    it('다른 사진을 누르면 휴지통이 그 사진으로 옮겨가고 아무것도 삭제되지 않는다', () => {
      const onImagesChange = jest.fn();
      const { getByLabelText, getByTestId, queryByTestId } = renderWithProviders(
        <ImageUploader images={['file://a.jpg', 'file://b.jpg']} onImagesChange={onImagesChange} />
      );

      fireEvent.press(getByLabelText('사진 1, 누르면 삭제 버튼 표시'));
      fireEvent.press(getByLabelText('사진 2, 누르면 삭제 버튼 표시'));

      expect(queryByTestId('image-uploader-trash-0')).toBeNull();
      expect(getByTestId('image-uploader-trash-1')).toBeTruthy();
      expect(onImagesChange).not.toHaveBeenCalled();
    });

    it('사진 추가 버튼을 누르면 표시된 휴지통이 사라진다', () => {
      const { getByLabelText, queryByTestId } = renderWithProviders(
        <ImageUploader images={['file://a.jpg']} />
      );

      fireEvent.press(getByLabelText('사진 1, 누르면 삭제 버튼 표시'));
      fireEvent.press(getByLabelText('사진 추가'));

      expect(queryByTestId('image-uploader-trash-0')).toBeNull();
    });

    it('readonly이면 삭제 배지가 없다', () => {
      const { queryByLabelText } = renderWithProviders(
        <ImageUploader images={['file://a.jpg']} readonly />
      );
      expect(queryByLabelText('사진 1 삭제')).toBeNull();
    });
  });

  describe('pickImage', () => {
    it('첨부 버튼 탭 시 ActionSheetIOS가 열린다', () => {
      const container = renderWithProviders(<ImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      expect(ActionSheetIOS.showActionSheetWithOptions).toHaveBeenCalledWith(
        expect.objectContaining({ options: ['취소', '갤러리에서 선택', '카메라로 촬영'] }),
        expect.any(Function)
      );
    });
  });

  describe('갤러리 선택', () => {
    it('권한 거부 시 Toast 에러를 표시한다', async () => {
      const Toast = require('react-native-toast-message');
      mockRequestGalleryPermission.mockResolvedValue({ granted: false });

      const container = renderWithProviders(<ImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => {
        expect(Toast.show).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error', text2: '사진 접근 권한이 필요합니다.' })
        );
      });
    });

    it('선택 취소 시 onImagesChange가 호출되지 않는다', async () => {
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({ canceled: true, assets: [] });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(<ImageUploader onImagesChange={onImagesChange} />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(mockLaunchGallery).toHaveBeenCalled());
      expect(onImagesChange).not.toHaveBeenCalled();
    });

    it('선택 성공 시 업로드 후 onImagesChange와 onImageIdsChange가 호출된다', async () => {
      setupUploadMock(
        jest.fn().mockResolvedValue({ imageId: 10, imageUrl: 'https://example.com/img.jpg' })
      );
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://photo.jpg' }],
      });

      const onImagesChange = jest.fn();
      const onImageIdsChange = jest.fn();
      const container = renderWithProviders(
        <ImageUploader onImagesChange={onImagesChange} onImageIdsChange={onImageIdsChange} />
      );

      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(onImageIdsChange).toHaveBeenCalledWith([10]));
      expect(onImagesChange).toHaveBeenCalledWith(['file://photo.jpg']);
    });

    it('같은 사진(assetId 동일)을 다시 선택하면 uri가 달라도 중복 안내를 표시하고 추가하지 않는다', async () => {
      const mutateAsync = setupUploadMock(
        jest.fn().mockResolvedValue({ imageId: 10, imageUrl: 'https://example.com/img.jpg' })
      );
      const Toast = require('react-native-toast-message');
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery
        .mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file://tmp-1.jpg', assetId: 'asset-1' }],
        })
        .mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file://tmp-2.jpg', assetId: 'asset-1' }],
        });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader onImagesChange={onImagesChange} />
      );

      fireEvent.press(getButtons(container)[0]);
      await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));

      onImagesChange.mockClear();
      fireEvent.press(getButtons(container)[getButtons(container).length - 1]);

      await waitFor(() =>
        expect(Toast.show).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error', text1: '중복된 사진' })
        )
      );
      expect(mutateAsync).toHaveBeenCalledTimes(1);
      expect(onImagesChange).not.toHaveBeenCalled();
    });

    it('assetId가 없으면 동일한 uri를 다시 선택했을 때 중복 안내를 표시한다', async () => {
      const Toast = require('react-native-toast-message');
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://same.jpg' }],
      });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader onImagesChange={onImagesChange} />
      );

      fireEvent.press(getButtons(container)[0]);
      await waitFor(() => expect(onImagesChange).toHaveBeenCalledWith(['file://same.jpg']));

      onImagesChange.mockClear();
      fireEvent.press(getButtons(container)[getButtons(container).length - 1]);

      await waitFor(() =>
        expect(Toast.show).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error', text1: '중복된 사진' })
        )
      );
      expect(onImagesChange).not.toHaveBeenCalled();
    });
  });

  describe('업로드 결과 토스트', () => {
    it('장마다 토스트를 띄우지 않도록 업로드 훅의 토스트를 끈다', () => {
      renderWithProviders(<ImageUploader />);

      expect(mockUseUploadImage).toHaveBeenCalledWith({ showToast: false });
    });

    it('사진 5장이 모두 업로드되면 성공 토스트를 한 번만 띄운다', async () => {
      const Toast = require('react-native-toast-message');
      const mutateAsync = setupUploadMock(
        jest
          .fn()
          .mockImplementation(async (uri: string) => ({ imageId: uri.length, imageUrl: uri }))
      );
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [1, 2, 3, 4, 5].map((n) => ({ uri: `file://${n}.jpg`, assetId: `a${n}` })),
      });

      const container = renderWithProviders(<StatefulImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(5));
      await waitFor(() => expect(Toast.show).toHaveBeenCalledTimes(1));
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'success',
          text1: '이미지 업로드 성공',
          text2: '이미지 5장이 업로드되었습니다.',
        })
      );
    });

    it('일부만 실패하면 실패 개수를 담은 토스트를 한 번만 띄운다', async () => {
      const Toast = require('react-native-toast-message');
      setupUploadMock(
        jest.fn().mockImplementation(async (uri: string) => {
          if (uri === 'file://2.jpg') throw new Error('upload error');
          return { imageId: 1, imageUrl: uri };
        })
      );
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [1, 2, 3].map((n) => ({ uri: `file://${n}.jpg`, assetId: `a${n}` })),
      });

      const container = renderWithProviders(<StatefulImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(Toast.show).toHaveBeenCalledTimes(1));
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'error',
          text1: '이미지 업로드 실패',
          text2: '3장 중 1장을 업로드하지 못했습니다.',
        })
      );
    });

    it('한 장만 올리면 기존 문구 그대로 한 번 띄운다', async () => {
      const Toast = require('react-native-toast-message');
      setupUploadMock(jest.fn().mockResolvedValue({ imageId: 1, imageUrl: 'https://x/a.jpg' }));
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({ canceled: false, assets: [{ uri: 'file://one.jpg' }] });

      const container = renderWithProviders(<StatefulImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(Toast.show).toHaveBeenCalledTimes(1));
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ text2: '이미지가 성공적으로 업로드되었습니다.' })
      );
    });
  });

  describe('갤러리 다중 선택', () => {
    it('남은 개수만큼 다중 선택이 가능하도록 피커를 연다', async () => {
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({ canceled: true, assets: [] });

      const container = renderWithProviders(
        <ImageUploader images={['file://a.jpg', 'file://b.jpg']} maxImages={5} />
      );
      const buttons = getButtons(container);
      fireEvent.press(buttons[buttons.length - 1]);

      await waitFor(() =>
        expect(mockLaunchGallery).toHaveBeenCalledWith(
          expect.objectContaining({
            allowsMultipleSelection: true,
            selectionLimit: 3,
            orderedSelection: true,
          })
        )
      );
    });

    it('여러 장을 고르면 선택한 순서대로 한 번에 첨부하고 모두 업로드한다', async () => {
      const mutateAsync = setupUploadMock(
        jest.fn().mockImplementation(async (uri: string) => ({
          imageId: uri === 'file://1.jpg' ? 1 : uri === 'file://2.jpg' ? 2 : 3,
          imageUrl: uri,
        }))
      );
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [
          { uri: 'file://1.jpg', assetId: 'a1' },
          { uri: 'file://2.jpg', assetId: 'a2' },
          { uri: 'file://3.jpg', assetId: 'a3' },
        ],
      });

      const onImagesChange = jest.fn();
      const onImageIdsChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader
          onImagesChange={onImagesChange}
          onImageIdsChange={onImageIdsChange}
        />
      );
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(onImageIdsChange).toHaveBeenLastCalledWith([1, 2, 3]));
      expect(onImagesChange).toHaveBeenCalledTimes(1);
      expect(onImagesChange).toHaveBeenCalledWith(['file://1.jpg', 'file://2.jpg', 'file://3.jpg']);
      expect(mutateAsync).toHaveBeenCalledTimes(3);
    });

    it('이미 추가된 사진은 제외하고 새 사진만 첨부한다', async () => {
      const Toast = require('react-native-toast-message');
      setupUploadMock(
        jest.fn().mockResolvedValue({ imageId: 1, imageUrl: 'https://example.com/img.jpg' })
      );
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery
        .mockResolvedValueOnce({
          canceled: false,
          assets: [{ uri: 'file://tmp-1.jpg', assetId: 'asset-1' }],
        })
        .mockResolvedValueOnce({
          canceled: false,
          assets: [
            { uri: 'file://tmp-2.jpg', assetId: 'asset-1' },
            { uri: 'file://tmp-3.jpg', assetId: 'asset-2' },
          ],
        });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader onImagesChange={onImagesChange} />
      );
      fireEvent.press(getButtons(container)[0]);
      await waitFor(() => expect(onImagesChange).toHaveBeenCalledWith(['file://tmp-1.jpg']));
      await waitFor(() => expect(getButtons(container)).toHaveLength(2));

      fireEvent.press(getButtons(container)[1]);

      await waitFor(() =>
        expect(onImagesChange).toHaveBeenLastCalledWith(['file://tmp-1.jpg', 'file://tmp-3.jpg'])
      );
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error', text1: '중복된 사진' })
      );
    });

    it('피커가 남은 개수보다 많이 돌려주면 남은 개수만큼만 첨부하고 안내한다', async () => {
      const Toast = require('react-native-toast-message');
      setupUploadMock(
        jest.fn().mockResolvedValue({ imageId: 1, imageUrl: 'https://example.com/img.jpg' })
      );
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://x.jpg' }, { uri: 'file://y.jpg' }, { uri: 'file://z.jpg' }],
      });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <ImageUploader images={['file://a.jpg']} maxImages={3} onImagesChange={onImagesChange} />
      );
      const buttons = getButtons(container);
      fireEvent.press(buttons[buttons.length - 1]);

      await waitFor(() =>
        expect(onImagesChange).toHaveBeenCalledWith([
          'file://a.jpg',
          'file://x.jpg',
          'file://y.jpg',
        ])
      );
      expect(Toast.show).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'error', text1: '사진 개수 초과' })
      );
    });

    it('카메라 촬영은 기존처럼 한 장씩 첨부한다', async () => {
      mockActionSheetCamera();
      setupUploadMock(
        jest.fn().mockResolvedValue({ imageId: 7, imageUrl: 'https://example.com/cam.jpg' })
      );
      mockRequestCameraPermission.mockResolvedValue({ granted: true });
      mockLaunchCamera.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://camera.jpg' }],
      });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(<ImageUploader onImagesChange={onImagesChange} />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(onImagesChange).toHaveBeenCalledWith(['file://camera.jpg']));
      expect(mockLaunchCamera).toHaveBeenCalledWith(
        expect.not.objectContaining({ allowsMultipleSelection: true })
      );
    });
  });

  describe('카메라 촬영', () => {
    beforeEach(() => {
      mockActionSheetCamera();
    });

    it('권한 거부 시 Toast 에러를 표시한다', async () => {
      const Toast = require('react-native-toast-message');
      mockRequestCameraPermission.mockResolvedValue({ granted: false });

      const container = renderWithProviders(<ImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => {
        expect(Toast.show).toHaveBeenCalledWith(
          expect.objectContaining({ type: 'error', text2: '카메라 접근 권한이 필요합니다.' })
        );
      });
    });

    it('촬영 성공 시 업로드 후 onImageIdsChange가 호출된다', async () => {
      setupUploadMock(
        jest.fn().mockResolvedValue({ imageId: 20, imageUrl: 'https://example.com/cam.jpg' })
      );
      mockRequestCameraPermission.mockResolvedValue({ granted: true });
      mockLaunchCamera.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://camera.jpg' }],
      });

      const onImageIdsChange = jest.fn();
      const container = renderWithProviders(<ImageUploader onImageIdsChange={onImageIdsChange} />);

      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(onImageIdsChange).toHaveBeenCalledWith([20]));
    });

    it('선택 취소 시 onImagesChange가 호출되지 않는다', async () => {
      mockRequestCameraPermission.mockResolvedValue({ granted: true });
      mockLaunchCamera.mockResolvedValue({ canceled: true, assets: [] });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(<ImageUploader onImagesChange={onImagesChange} />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(mockLaunchCamera).toHaveBeenCalled());
      expect(onImagesChange).not.toHaveBeenCalled();
    });
  });

  describe('업로드 실패', () => {
    it('업로드 실패 시 hasFailedImages=true로 onUploadStateChange가 호출된다', async () => {
      setupUploadMock(jest.fn().mockRejectedValue(new Error('upload error')));
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://photo.jpg' }],
      });

      const onUploadStateChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader onUploadStateChange={onUploadStateChange} />
      );

      fireEvent.press(getButtons(container)[0]);

      await waitFor(() =>
        expect(onUploadStateChange).toHaveBeenCalledWith(
          expect.objectContaining({ hasFailedImages: true, hasUploadingImages: false })
        )
      );
    });

    it('업로드 실패 시 1.5초 뒤 실패한 이미지를 자동으로 제거한다', async () => {
      jest.useFakeTimers();
      setupUploadMock(jest.fn().mockRejectedValue(new Error('upload error')));
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://photo.jpg' }],
      });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader onImagesChange={onImagesChange} />
      );

      fireEvent.press(getButtons(container)[0]);

      await waitFor(() => expect(onImagesChange).toHaveBeenCalledWith(['file://photo.jpg']));
      onImagesChange.mockClear();

      // 업로드 실패(마이크로태스크)가 처리되어 'failed' 상태가 될 때까지 대기
      await waitFor(() => expect(getButtons(container)).toHaveLength(2));

      act(() => {
        jest.advanceTimersByTime(1500);
      });

      await waitFor(() => expect(onImagesChange).toHaveBeenCalledWith([]));
      jest.useRealTimers();
    });

    it('자동 제거 전에 실패한 이미지를 수동으로 이미 제거했다면 다시 제거를 시도하지 않는다', async () => {
      jest.useFakeTimers();
      setupUploadMock(jest.fn().mockRejectedValue(new Error('upload error')));
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://photo.jpg' }],
      });

      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader onImagesChange={onImagesChange} />
      );

      fireEvent.press(getButtons(container)[0]);
      await waitFor(() => expect(onImagesChange).toHaveBeenCalledWith(['file://photo.jpg']));

      // 업로드 실패로 상태가 'failed'가 될 때까지 대기한 뒤, 자동 제거 타이머(1.5초)가
      // 실행되기 전에 사용자가 직접 이미지를 두 번 탭(휴지통 표시 → 삭제)해 제거한다.
      await waitFor(() => expect(getButtons(container)).toHaveLength(2));
      onImagesChange.mockClear();
      fireEvent.press(getButtons(container)[0]);
      fireEvent.press(getButtons(container)[0]);
      expect(onImagesChange).toHaveBeenCalledWith([]);
      onImagesChange.mockClear();

      // 자동 제거 타이머가 실행되어도(imagesRef에 이미 uri가 없으므로) 더 이상
      // onImagesChange가 호출되지 않는다.
      act(() => {
        jest.advanceTimersByTime(1700);
      });
      expect(onImagesChange).not.toHaveBeenCalled();
      jest.useRealTimers();
    });

    it('Error 인스턴스가 아닌 값으로 거부되면 기본 에러 메시지로 상태를 기록한다', async () => {
      setupUploadMock(jest.fn().mockRejectedValue('문자열 거부 사유'));
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://photo.jpg' }],
      });

      const onUploadStateChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader onUploadStateChange={onUploadStateChange} />
      );

      fireEvent.press(getButtons(container)[0]);

      await waitFor(() =>
        expect(onUploadStateChange).toHaveBeenCalledWith(
          expect.objectContaining({ hasFailedImages: true })
        )
      );
      expect(logger.error).toHaveBeenCalledWith('Image upload failed', '문자열 거부 사유');
    });

    it('이미 다른 이미지가 존재할 때 새 이미지 업로드가 실패해도 기존 이미지 상태는 그대로 유지된다', async () => {
      setupUploadMock(jest.fn().mockRejectedValue(new Error('upload error')));
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://c.jpg' }],
      });

      const initialImages: ImageType[] = [
        { imageId: 1, imageUrl: 'file://a.jpg' },
        { imageId: 2, imageUrl: 'file://b.jpg' },
      ];
      const onUploadStateChange = jest.fn();
      const container = renderWithProviders(
        <StatefulImageUploader
          initialImages={initialImages}
          onUploadStateChange={onUploadStateChange}
        />
      );

      const buttons = getButtons(container);
      fireEvent.press(buttons[buttons.length - 1]);

      await waitFor(() =>
        expect(onUploadStateChange).toHaveBeenCalledWith(
          expect.objectContaining({ uploadedCount: 2, hasFailedImages: true })
        )
      );
    });
  });

  describe('이미지 제거', () => {
    it('이미지를 두 번 탭하면 onImagesChange가 빈 배열로 호출된다', () => {
      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <ImageUploader images={['file://a.jpg']} onImagesChange={onImagesChange} />
      );

      // 첫 번째 버튼은 이미지 버튼
      fireEvent.press(getButtons(container)[0]);
      fireEvent.press(getButtons(container)[0]);

      expect(onImagesChange).toHaveBeenCalledWith([]);
    });

    it('readonly=true이면 삭제 배지가 없어 onImagesChange가 호출되지 않는다', () => {
      const onImagesChange = jest.fn();
      const container = renderWithProviders(
        <ImageUploader images={['file://a.jpg']} readonly onImagesChange={onImagesChange} />
      );

      expect(container.UNSAFE_queryAllByType(TouchableOpacity)).toHaveLength(0);

      expect(onImagesChange).not.toHaveBeenCalled();
    });
  });

  describe('onUploadStateChange', () => {
    it('업로드 완료 후 uploadedCount=1로 onUploadStateChange가 호출된다', async () => {
      setupUploadMock(
        jest.fn().mockResolvedValue({ imageId: 1, imageUrl: 'https://example.com/img.jpg' })
      );
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      mockLaunchGallery.mockResolvedValue({
        canceled: false,
        assets: [{ uri: 'file://photo.jpg' }],
      });

      const onUploadStateChange = jest.fn();
      const container = renderWithProviders(
        <ImageUploader onUploadStateChange={onUploadStateChange} />
      );

      fireEvent.press(getButtons(container)[0]);

      await waitFor(() =>
        expect(onUploadStateChange).toHaveBeenCalledWith(
          expect.objectContaining({ uploadedCount: 1, hasUploadingImages: false })
        )
      );
    });
  });

  describe('initialImages 지연 업데이트', () => {
    it('마운트 이후 initialImages가 비동기로 채워지면 imageStatuses를 초기화한다', () => {
      const onUploadStateChange = jest.fn();
      const { rerender } = renderWithProviders(
        <ImageUploader initialImages={[]} onUploadStateChange={onUploadStateChange} />
      );

      const laterImages: ImageType[] = [{ imageId: 1, imageUrl: 'https://example.com/x.jpg' }];
      rerender(
        <ImageUploader initialImages={laterImages} onUploadStateChange={onUploadStateChange} />
      );

      expect(onUploadStateChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ uploadedCount: 1 })
      );
    });

    it('imageStatuses가 이미 채워져 있으면 initialImages 갱신을 다시 반영하지 않는다', () => {
      const onUploadStateChange = jest.fn();
      const initial: ImageType[] = [{ imageId: 1, imageUrl: 'https://example.com/a.jpg' }];
      const { rerender } = renderWithProviders(
        <ImageUploader initialImages={initial} onUploadStateChange={onUploadStateChange} />
      );

      const changed: ImageType[] = [
        { imageId: 1, imageUrl: 'https://example.com/a.jpg' },
        { imageId: 2, imageUrl: 'https://example.com/b.jpg' },
      ];
      rerender(<ImageUploader initialImages={changed} onUploadStateChange={onUploadStateChange} />);

      // 최초 마운트에서 이미 imageStatuses.length > 0이었으므로 effect의 재초기화 조건이 성립하지 않는다.
      expect(onUploadStateChange).toHaveBeenLastCalledWith(
        expect.objectContaining({ uploadedCount: 1 })
      );
    });
  });

  describe('선택/촬영 중 예외 처리', () => {
    it('갤러리 실행 중 오류가 발생하면 logger.error로 기록한다', async () => {
      mockRequestGalleryPermission.mockResolvedValue({ granted: true });
      const galleryError = new Error('gallery boom');
      mockLaunchGallery.mockRejectedValue(galleryError);

      const container = renderWithProviders(<ImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() =>
        expect(logger.error).toHaveBeenCalledWith('이미지 선택 중 오류', galleryError)
      );
    });

    it('카메라 실행 중 오류가 발생하면 logger.error로 기록한다', async () => {
      mockActionSheetCamera();
      mockRequestCameraPermission.mockResolvedValue({ granted: true });
      const cameraError = new Error('camera boom');
      mockLaunchCamera.mockRejectedValue(cameraError);

      const container = renderWithProviders(<ImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      await waitFor(() =>
        expect(logger.error).toHaveBeenCalledWith('카메라 촬영 중 오류', cameraError)
      );
    });
  });

  describe('안드로이드 사진 선택', () => {
    const originalOS = Platform.OS;

    afterEach(() => {
      Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    });

    it('안드로이드에서는 Alert.alert로 선택지를 표시한다', () => {
      Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
      const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

      const container = renderWithProviders(<ImageUploader />);
      fireEvent.press(getButtons(container)[0]);

      expect(alertSpy).toHaveBeenCalledWith(
        '사진 선택',
        undefined,
        expect.arrayContaining([
          expect.objectContaining({ text: '취소' }),
          expect.objectContaining({ text: '갤러리에서 선택' }),
          expect.objectContaining({ text: '카메라로 촬영' }),
        ])
      );
    });
  });
});
