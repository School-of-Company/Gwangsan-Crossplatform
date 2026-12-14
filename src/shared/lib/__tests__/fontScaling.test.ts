import { Text, TextInput } from 'react-native';
import { applyFontScalingLimit, MAX_FONT_SIZE_MULTIPLIER } from '../fontScaling';

describe('applyFontScalingLimit', () => {
  it('Text와 TextInput에 maxFontSizeMultiplier 기본값을 설정한다', () => {
    applyFontScalingLimit();
    expect((Text as any).defaultProps.maxFontSizeMultiplier).toBe(MAX_FONT_SIZE_MULTIPLIER);
    expect((TextInput as any).defaultProps.maxFontSizeMultiplier).toBe(MAX_FONT_SIZE_MULTIPLIER);
  });
});
