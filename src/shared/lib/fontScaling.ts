import { Text, TextInput } from 'react-native';

export const MAX_FONT_SIZE_MULTIPLIER = 1.5;

type WithDefaultProps = { defaultProps?: { maxFontSizeMultiplier?: number } };

// OS 글자 배율이 너무 커지면 고정 높이 행(h-[52px] 등)에서 글자가 잘리므로 앱 전체 상한을 둔다
export const applyFontScalingLimit = () => {
  [Text, TextInput].forEach((component) => {
    const target = component as unknown as WithDefaultProps;
    target.defaultProps = {
      ...target.defaultProps,
      maxFontSizeMultiplier: MAX_FONT_SIZE_MULTIPLIER,
    };
  });
};
