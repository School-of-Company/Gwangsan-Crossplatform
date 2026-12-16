import { memo, useCallback, useEffect, useState } from 'react';
import { Keyboard, Text, TouchableOpacity, View } from 'react-native';
import Icon from '@expo/vector-icons/Ionicons';
import { useThemeColors } from '~/shared/lib/theme';
import { KakaoMapMarkerWebView } from '~/view/chat/ui/ReservationLocationPage/KakaoMapMarkerWebView';

export interface ReservationMiniMapProps {
  readonly latitude: number;
  readonly longitude: number;
  readonly placeName?: string | null;
}

const MAP_HEIGHT = 160;

const ReservationMiniMapComponent = ({
  latitude,
  longitude,
  placeName,
}: ReservationMiniMapProps) => {
  const colors = useThemeColors();
  const [expanded, setExpanded] = useState(false);

  // 키보드가 올라오면 메시지 목록이 좁아지므로 지도는 접는다
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => setExpanded(false));
    return () => subscription.remove();
  }, []);

  const toggle = useCallback(() => setExpanded((prev) => !prev), []);

  return (
    <View testID="reservation-mini-map" className="border-b border-gray-200 bg-surface">
      <TouchableOpacity
        testID="reservation-mini-map-toggle"
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={expanded ? '예약 장소 지도 접기' : '예약 장소 지도 펼치기'}
        className="min-h-[44px] flex-row items-center justify-between px-4 py-2">
        <Text className="body5 flex-1 text-gray-900" numberOfLines={1}>
          {placeName ? `예약 장소 · ${placeName}` : '예약 장소'}
        </Text>
        <Icon
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors['gray-500']}
        />
      </TouchableOpacity>
      {expanded && (
        <View testID="reservation-mini-map-body" style={{ height: MAP_HEIGHT }}>
          <KakaoMapMarkerWebView center={{ latitude, longitude }} title={placeName ?? undefined} />
        </View>
      )}
    </View>
  );
};

export const ReservationMiniMap = memo(ReservationMiniMapComponent);
ReservationMiniMap.displayName = 'ReservationMiniMap';
