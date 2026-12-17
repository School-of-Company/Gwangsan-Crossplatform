import { router } from 'expo-router';
import { Text, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { SelectionCard } from '~/shared/ui';
import { useThemeColors } from '~/shared/lib/theme';
import { acquireNavigationLock } from '~/shared/lib/navigationGuard';

const handlePress = (where: string) => {
  if (!acquireNavigationLock()) return;
  router.push('/post?type=' + where);
};

interface InformProps {
  dong: string;
  place: string;
  head: string;
  onEditPress?: () => void;
}

export default function Inform({ dong, place, head, onEditPress }: InformProps) {
  const colors = useThemeColors();
  return (
    <View className="flex gap-2 bg-background p-7">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-2">
          <Text className="text-titleSmall text-foreground">{head}</Text>
          <Text className="text-body2 text-foreground">{dong + ' ' + place}</Text>
        </View>
        {onEditPress && (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={onEditPress}
            className="rounded-lg bg-gray-200 px-3 py-2">
            <Text className="text-caption text-gray-900">동·지점 수정</Text>
          </TouchableOpacity>
        )}
      </View>
      <View className="w-full flex-row gap-4 pb-10 pt-2">
        <SelectionCard
          icon={<Ionicons name="bag-outline" size={40} color={colors.foreground} />}
          label="물건"
          onPress={() => handlePress('OBJECT')}
          className="min-h-40"
        />
        <SelectionCard
          icon={<MaterialCommunityIcons name="headset" size={40} color={colors.foreground} />}
          label="서비스"
          onPress={() => handlePress('SERVICE')}
          className="min-h-40"
        />
      </View>
    </View>
  );
}
