import { Text, View } from 'react-native';

interface ReservedBadgeProps {
  readonly testID?: string;
}

// 목록에서 예약 중인 글이 한눈에 보이도록 배경이 있는 배지로 그린다.
// 배경·글자색을 고정해 라이트·다크 모두 같은 대비를 유지한다
export function ReservedBadge({ testID }: ReservedBadgeProps) {
  return (
    <View testID={testID} className="shrink-0 rounded-md bg-sub2-100 px-1.5 py-0.5">
      <Text className="caption font-semibold text-sub2-800">예약중</Text>
    </View>
  );
}
