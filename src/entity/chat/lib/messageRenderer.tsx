import { View, Text, ActivityIndicator, Pressable } from 'react-native';
import Icon from '@expo/vector-icons/Ionicons';
import type { ChatMessageResponse } from '../model/chatTypes';
import type { UseImageLoaderReturn } from '../model/useImageLoader';
import { CachedImage } from '~/shared/ui/CachedImage';

export interface MessageRenderConfig {
  variant: 'sent' | 'received';
  bgColor: string;
  textColor: string;
  errorIconColor: string;
  errorBgColor: string;
  errorTextColor: string;
  loadingBgColor: string;
}

export const formatMessageTime = (createdAt: string): string => {
  const date = new Date(createdAt);
  return date.toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export const getMessageDateKey = (createdAt: string): string => {
  const date = new Date(createdAt);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

export const formatDateDividerLabel = (createdAt: string): string => {
  const date = new Date(createdAt);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfDay(new Date()) - startOfDay(date)) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return '오늘';
  if (diffDays === 1) return '어제';

  return date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
};

export const renderMessageImages = (
  message: ChatMessageResponse,
  imageLoader: UseImageLoaderReturn,
  config: MessageRenderConfig,
  onImagePress?: (images: string[], index: number) => void
) => {
  if (message.messageType !== 'IMAGE' || !message.images || message.images.length === 0) {
    return null;
  }

  return (
    <View className="max-w-[250px]">
      {message.images.map((image, index) => (
        <View key={image.imageId} className="relative mb-1">
          {imageLoader.hasImageError(image.imageId) ? (
            <View
              className={`h-48 w-48 items-center justify-center rounded-lg ${config.errorBgColor}`}>
              <Icon name="image-outline" size={32} color={config.errorIconColor} />
              <Text className={`mt-1 text-xs ${config.errorTextColor}`}>이미지 로드 실패</Text>
            </View>
          ) : (
            <Pressable
              disabled={!onImagePress}
              onPress={() =>
                onImagePress?.(
                  (message.images ?? []).map((img) => img.imageUrl),
                  index
                )
              }
              accessibilityRole="imagebutton"
              accessibilityLabel={`사진 ${index + 1} 크게 보기`}>
              <CachedImage
                source={{ uri: image.imageUrl }}
                className="h-48 w-48 rounded-2xl"
                onLoadStart={() => imageLoader.handleImageLoadStart(image.imageId)}
                onLoadEnd={() => imageLoader.handleImageLoadEnd(image.imageId)}
                onError={() => imageLoader.handleImageError(image.imageId)}
              />
            </Pressable>
          )}
          {imageLoader.isImageLoading(image.imageId) && (
            <View
              className={`absolute inset-0 items-center justify-center rounded-2xl ${config.loadingBgColor} bg-opacity-50`}>
              <ActivityIndicator size="small" color="white" />
            </View>
          )}
        </View>
      ))}
      {message.content && (
        // 사진 자체는 카드 없이 노출하되, 함께 보낸 문구는 배경이 없으면 흰 바탕에 묻히므로
        // 말풍선과 동일한 배경의 작은 캡션으로 표시한다
        <View className={`mt-1 self-start rounded-2xl px-3 py-2 ${config.bgColor}`}>
          <Text className={`text-sm ${config.textColor}`}>{message.content}</Text>
        </View>
      )}
    </View>
  );
};

export const renderMessageText = (message: ChatMessageResponse, config: MessageRenderConfig) => {
  if (message.messageType !== 'TEXT' || !message.content) {
    return null;
  }

  return <Text className={`text-base ${config.textColor}`}>{message.content}</Text>;
};

export const renderMessageContent = (
  message: ChatMessageResponse,
  imageLoader: UseImageLoaderReturn,
  config: MessageRenderConfig,
  onImagePress?: (images: string[], index: number) => void
) => {
  if (message.messageType === 'IMAGE' && message.images && message.images.length > 0) {
    return renderMessageImages(message, imageLoader, config, onImagePress);
  }

  if (message.messageType === 'TEXT' && message.content) {
    return renderMessageText(message, config);
  }

  return null;
};
