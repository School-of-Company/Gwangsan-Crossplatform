import { TextInput, TextInputProps, View, Text } from 'react-native';
import { forwardRef } from 'react';

interface InputProps extends TextInputProps {
  label: string;
  icon?: React.ReactNode;
}

export const Input = forwardRef<TextInput, InputProps>(({ label, icon, ...props }, ref) => {
  return (
    <View className="flex w-full gap-2">
      <Text className="text-label text-foreground">{label}</Text>
      <View className="relative">
        <TextInput
          ref={ref}
          className="min-h-[52px] w-full rounded-xl border border-gray-400 px-4 text-body5 text-gray-900 focus:border-foreground"
          textAlignVertical="center"
          returnKeyType="next"
          enablesReturnKeyAutomatically={true}
          {...props}
        />
        {icon && (
          <View className="absolute bottom-0 right-4 top-0 flex justify-center">{icon}</View>
        )}
      </View>
    </View>
  );
});
