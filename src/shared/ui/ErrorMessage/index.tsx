import { Text, View } from 'react-native';

interface ErrorMessageProps {
  error?: string | null;
  className?: string;
}

export function ErrorMessage({ error, className = 'min-h-6' }: ErrorMessageProps) {
  return (
    <View className={className}>
      {error && <Text className="body5 text-red-500">{error}</Text>}
    </View>
  );
}
