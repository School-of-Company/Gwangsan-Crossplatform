import { View, Text, TouchableOpacity } from 'react-native';
import { memo, useState } from 'react';
import {
  useImageLoader,
  formatMessageTime,
  renderMessageContent,
  type MessageRenderConfig,
  type ChatMessageResponse,
} from '~/entity/chat';
import Icon from '@expo/vector-icons/Ionicons';
import { ImageViewerModal } from '~/shared/ui/ImageViewerModal';
import { useThemeColors } from '~/shared/lib/theme';

interface OtherMessageProps {
  message: ChatMessageResponse;
  onProfilePress?: (userId: number) => void;
  showProfile?: boolean;
  isFollowedByGrouped?: boolean;
  showTime?: boolean;
}

const OtherMessageComponent: React.FC<OtherMessageProps> = ({
  message,
  onProfilePress,
  showProfile = true,
  isFollowedByGrouped = false,
  showTime = true,
}) => {
  const imageLoader = useImageLoader();
  const [viewer, setViewer] = useState<{ images: string[]; index: number } | null>(null);
  const colors = useThemeColors();

  const messageConfig: MessageRenderConfig = {
    variant: 'received',
    bgColor: 'bg-gray-100',
    textColor: 'text-gray-900',
    errorIconColor: colors['gray-400'],
    errorBgColor: 'bg-gray-100',
    errorTextColor: 'text-gray-600',
    loadingBgColor: 'bg-gray-500',
  };

  const content = renderMessageContent(message, imageLoader, messageConfig, (images, index) =>
    setViewer({ images, index })
  );
  const isImageMessage = message.messageType === 'IMAGE' && (message.images?.length ?? 0) > 0;

  if (!content) return null;

  const handleProfilePress = () => {
    if (onProfilePress) {
      onProfilePress(message.senderId);
    }
  };

  return (
    <View className={`items-start ${isFollowedByGrouped ? 'mb-1' : 'mb-4'}`}>
      <View className="flex-row items-start">
        {showProfile ? (
          <TouchableOpacity
            className="mr-2 h-8 w-8 items-center justify-center rounded-full bg-gray-300"
            onPress={handleProfilePress}
            disabled={!onProfilePress}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="person" size={16} color={colors['gray-400']} />
          </TouchableOpacity>
        ) : (
          <View className="mr-2 h-8 w-8" />
        )}
        <View className="flex-1">
          {showProfile && (
            <TouchableOpacity onPress={handleProfilePress} disabled={!onProfilePress}>
              <Text className="mb-1 text-xs text-gray-600">{message.senderNickname}</Text>
            </TouchableOpacity>
          )}
          <View className="flex-row items-end">
            <View
              className={
                isImageMessage ? 'max-w-[280px]' : 'max-w-[280px] rounded-3xl bg-gray-100 px-4 py-3'
              }>
              {content}
            </View>
            {(showTime || message.editedAt) && (
              <View className="ml-2">
                {message.editedAt ? <Text className="text-xs text-gray-400">(수정됨)</Text> : null}
                {showTime && (
                  <Text className="text-xs text-gray-500">
                    {formatMessageTime(message.createdAt)}
                  </Text>
                )}
              </View>
            )}
          </View>
        </View>
      </View>
      <ImageViewerModal
        visible={viewer !== null}
        images={viewer?.images ?? []}
        initialIndex={viewer?.index ?? 0}
        onClose={() => setViewer(null)}
      />
    </View>
  );
};

export const OtherMessage = memo(OtherMessageComponent);
