import { useCallback, useState } from 'react';
import { FlatList, Modal, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@expo/vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { saveImageToLibrary } from '~/shared/lib/saveImageToLibrary';
import { useSingleFlight } from '~/shared/lib/useSingleFlight';
import { ZoomableImage } from './ZoomableImage';

interface ImageViewerModalProps {
  visible: boolean;
  images: string[];
  initialIndex?: number;
  onClose: () => void;
}

export function ImageViewerModal({
  visible,
  images,
  initialIndex = 0,
  onClose,
}: ImageViewerModalProps) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);
  const [showChrome, setShowChrome] = useState(true);

  const toggleChrome = useCallback(() => setShowChrome((prev) => !prev), []);

  const handleSave = useSingleFlight(async () => {
    const uri = images[currentIndex];
    if (!uri) return;

    const result = await saveImageToLibrary(uri);
    if (result === 'saved') {
      Toast.show({ type: 'success', text1: '사진을 저장했어요' });
    } else if (result === 'denied') {
      Toast.show({
        type: 'error',
        text1: '권한 필요',
        text2: '설정에서 사진 접근 권한을 허용해 주세요.',
      });
    } else {
      Toast.show({
        type: 'error',
        text1: '사진을 저장하지 못했어요',
        text2: '잠시 후 다시 시도해 주세요.',
      });
    }
  });

  const handleShow = () => {
    setCurrentIndex(initialIndex);
    setZoomed(false);
    setShowChrome(true);
  };

  if (images.length === 0) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onShow={handleShow}
      onRequestClose={onClose}>
      {/* Modal은 별도 네이티브 뷰 계층이라 루트의 제스처 핸들러가 닿지 않는다 */}
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: 'black' }}>
        <FlatList
          data={images}
          keyExtractor={(uri, index) => `${index}-${uri}`}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.min(initialIndex, images.length - 1)}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          onMomentumScrollEnd={(e) => {
            setCurrentIndex(Math.round(e.nativeEvent.contentOffset.x / width));
            setZoomed(false);
          }}
          renderItem={({ item }) => (
            <ZoomableImage uri={item} onZoomChange={setZoomed} onTap={toggleChrome} />
          )}
        />
        {showChrome && (
          <View
            pointerEvents="box-none"
            className="absolute left-0 right-0 top-0 flex-row items-center justify-between px-4"
            style={{ paddingTop: insets.top + 8 }}>
            <Text className="bodyMedium text-white">
              {images.length > 1 ? `${currentIndex + 1} / ${images.length}` : ''}
            </Text>
            <View className="flex-row items-center gap-5">
              <Pressable
                onPress={() => handleSave()}
                accessibilityRole="button"
                accessibilityLabel="사진 저장"
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Icon name="download-outline" size={26} color="white" />
              </Pressable>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="닫기"
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Icon name="close" size={28} color="white" />
              </Pressable>
            </View>
          </View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}
