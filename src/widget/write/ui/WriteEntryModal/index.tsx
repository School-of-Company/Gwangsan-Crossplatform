import { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSingleFlight } from '~/shared/lib/useSingleFlight';
import { BottomSheetModalWrapper, SelectionCard } from '~/shared/ui';
import { MODE_OPTIONS, TYPE_OPTIONS } from '~/widget/write/model/options';
import { ProductType, TYPE } from '~/shared/types/type';
import { ModeType, MODE } from '~/shared/types/mode';
import { useThemeColors } from '~/shared/lib/theme';

interface WriteEntryModalProps {
  isVisible: boolean;
  onClose: () => void;
}

type Stage = 'category' | 'mode';

const TYPE_ICONS: Record<ProductType, (color: string) => React.ReactNode> = {
  [TYPE.OBJECT]: (color) => <Ionicons name="bag-outline" size={36} color={color} />,
  [TYPE.SERVICE]: (color) => <MaterialCommunityIcons name="headset" size={36} color={color} />,
};

const MODE_ICONS: Record<ProductType, Record<ModeType, keyof typeof Ionicons.glyphMap>> = {
  [TYPE.OBJECT]: {
    [MODE.GIVER]: 'pricetag-outline',
    [MODE.RECEIVER]: 'search-outline',
  },
  [TYPE.SERVICE]: {
    [MODE.GIVER]: 'hand-left-outline',
    [MODE.RECEIVER]: 'help-circle-outline',
  },
};

export function WriteEntryModal({ isVisible, onClose }: WriteEntryModalProps) {
  const colors = useThemeColors();
  const [stage, setStage] = useState<Stage>('category');
  const [selectedType, setSelectedType] = useState<ProductType | null>(null);

  useEffect(() => {
    if (isVisible) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setStage('category');
      setSelectedType(null);
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [isVisible]);

  const handleSelectType = (type: ProductType) => {
    setSelectedType(type);
    setStage('mode');
  };

  const handleSelectMode = useSingleFlight((mode: ModeType) => {
    if (!selectedType) return;
    onClose();
    router.push({ pathname: '/write', params: { type: selectedType, mode } });
  });

  return (
    <BottomSheetModalWrapper
      isVisible={isVisible}
      onClose={onClose}
      title={stage === 'category' ? '무엇을 등록할까요?' : '어떤 유형인가요?'}
      height={320}>
      {/* 단계가 바뀌어도 카드 위치가 움직이지 않도록 뒤로 줄 높이는 항상 확보한다 */}
      <View className="mb-4 min-h-6 justify-center">
        {stage === 'mode' && (
          <TouchableOpacity
            className="flex-row items-center self-start"
            onPress={() => setStage('category')}>
            <Ionicons name="chevron-back" size={18} color={colors['gray-700']} />
            <Text className="body5 ml-1 text-gray-500">뒤로</Text>
          </TouchableOpacity>
        )}
      </View>
      <View className="flex-row justify-center gap-4">
        {stage === 'category'
          ? TYPE_OPTIONS.map((option) => (
              <SelectionCard
                key={option.value}
                testID={`WriteEntryModal-type-${option.value}`}
                icon={TYPE_ICONS[option.value](colors.foreground)}
                label={option.label}
                onPress={() => handleSelectType(option.value)}
              />
            ))
          : selectedType &&
            MODE_OPTIONS[selectedType].map((option) => (
              <SelectionCard
                key={option.value}
                testID={`WriteEntryModal-mode-${option.value}`}
                icon={
                  <Ionicons
                    name={MODE_ICONS[selectedType][option.value]}
                    size={36}
                    color={colors.foreground}
                  />
                }
                label={option.label}
                onPress={() => handleSelectMode(option.value)}
              />
            ))}
      </View>
    </BottomSheetModalWrapper>
  );
}
