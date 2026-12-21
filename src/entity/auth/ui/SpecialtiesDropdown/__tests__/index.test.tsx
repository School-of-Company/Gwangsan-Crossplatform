import React from 'react';
import { Animated, TouchableOpacity } from 'react-native';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import SpecialtiesDropdown from '../index';
import { getClosestByType } from '~/test-utils';
import { BottomSheetPortalOutlet } from '~/shared/ui/BottomSheetPortalOutlet';
import { useBottomSheetPortalStore } from '~/shared/store/useBottomSheetPortalStore';

jest.mock('@expo/vector-icons/Ionicons', () => {
  const React = require('react');
  return { __esModule: true, default: () => React.createElement('View', null) };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 })),
}));

// CustomInputCard가 사용하는 Input/Button을 단순한 형태로 대체해 접근성 상태 등
// 부가 로직 없이 텍스트/값/disabled 검증에만 집중할 수 있게 한다.
jest.mock('~/shared/ui', () => {
  const React = require('react');
  const { TextInput, TouchableOpacity, Text } = require('react-native');
  return {
    Input: React.forwardRef(({ label, ...props }: any, ref: any) =>
      React.createElement(TextInput, { ref, ...props })
    ),
    Button: ({ children, onPress, disabled }: any) =>
      React.createElement(
        TouchableOpacity,
        { onPress, disabled },
        React.createElement(Text, null, children)
      ),
  };
});

const defaultItems = ['수영', '요가', '필라테스'];

beforeEach(() => {
  useBottomSheetPortalStore.getState().reset();
});

// CustomInputCard는 포털 스토어에 등록만 하고 직접 렌더링하지 않으므로,
// 실제 출력을 확인하려면 Outlet을 같은 트리에 함께 렌더링해야 한다.
async function renderDropdown(ui: React.ReactElement) {
  return await render(
    <>
      {ui}
      <BottomSheetPortalOutlet />
    </>
  );
}

describe('SpecialtiesDropdown', () => {
  it('label이 있으면 label을 렌더링한다', async () => {
    const { getByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} label="특기 선택" />
    );

    expect(getByText('특기 선택')).toBeTruthy();
  });

  it('별도 클릭 없이 항목들이 바로(칩 형태로) 표시된다', async () => {
    const { getByText } = await renderDropdown(<SpecialtiesDropdown items={defaultItems} />);

    expect(getByText('수영')).toBeTruthy();
    expect(getByText('요가')).toBeTruthy();
    expect(getByText('필라테스')).toBeTruthy();
  });

  it('아무것도 선택하지 않았으면 placeholder 안내 문구를 표시한다', async () => {
    const { getByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} placeholder="특기를 선택해주세요" />
    );

    expect(getByText('특기를 선택해주세요')).toBeTruthy();
  });

  it('하나라도 선택하면 placeholder 안내 문구가 사라진다', async () => {
    const { getByText, queryByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} placeholder="특기를 선택해주세요" />
    );

    await fireEvent.press(getByText('수영'));

    expect(queryByText('특기를 선택해주세요')).toBeNull();
  });

  it('칩을 누르면 onSelect가 선택된 항목 배열과 함께 호출된다', async () => {
    const mockOnSelect = jest.fn();
    const { getByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} onSelect={mockOnSelect} />
    );

    await fireEvent.press(getByText('수영'));

    expect(mockOnSelect).toHaveBeenCalledWith(['수영']);
  });

  it('선택된 칩을 다시 누르면 선택이 해제된다', async () => {
    const mockOnSelect = jest.fn();
    const { getByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} onSelect={mockOnSelect} />
    );

    await fireEvent.press(getByText('수영'));
    await fireEvent.press(getByText('수영'));

    expect(mockOnSelect).toHaveBeenLastCalledWith([]);
  });

  it('selectedItems prop으로 초기 선택 항목을 표시하고, 선택된 칩만 selected 상태로 표시된다', async () => {
    const { getByText, getByTestId } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} selectedItems={['요가']} onSelect={jest.fn()} />
    );

    expect(getByText('요가')).toBeTruthy();
    expect(getByTestId('specialty-chip-요가').props.accessibilityState.selected).toBe(true);
    expect(getByTestId('specialty-chip-수영').props.accessibilityState.selected).toBe(false);
  });

  it('allowCustomInput이 true이면 "직접 입력" 칩이 표시된다', async () => {
    const { getByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} allowCustomInput />
    );

    expect(getByText('직접 입력')).toBeTruthy();
  });

  it('allowCustomInput이 false이면 "직접 입력" 칩이 표시되지 않는다', async () => {
    const { queryByText } = await renderDropdown(<SpecialtiesDropdown items={defaultItems} />);

    expect(queryByText('직접 입력')).toBeNull();
  });

  it('"직접 입력" 클릭 전에는 커스텀 입력 카드가 보이지 않는다', async () => {
    const { queryByPlaceholderText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} allowCustomInput />
    );

    expect(queryByPlaceholderText('예: 목공, 사진 촬영')).toBeNull();
  });

  it('"직접 입력" 클릭 시 커스텀 입력 카드(입력창)가 열린다', async () => {
    const { getByPlaceholderText, getByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} allowCustomInput />
    );

    await fireEvent.press(getByText('직접 입력'));

    expect(getByPlaceholderText('예: 목공, 사진 촬영')).toBeTruthy();
  });

  it('입력값이 없으면 추가하기 버튼이 비활성화된다', async () => {
    const { getByText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} allowCustomInput />
    );

    await fireEvent.press(getByText('직접 입력'));

    expect(getClosestByType(getByText('추가하기'), TouchableOpacity).props.disabled).toBe(true);
  });

  it('추가하기 버튼을 누르면 새 칩으로 추가되고 onSelect가 호출되며 카드가 닫힌다', async () => {
    // CustomInputCard의 닫힘 애니메이션은 실제 300ms 타이머로 진행된다. 전체 스위트가
    // 병렬로 도는 coverage CI에서는 CPU 경합 때문에 애니메이션이 끝나는 시점이
    // 들쭉날쭉해져 실타이머에 의존하면 간헐적으로 실패한다. Animated.timing이 즉시
    // 끝나도록 대체해 타이밍이 아니라 로직(언마운트 여부)만 검증한다.
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(((
      value: Animated.Value,
      config: Animated.TimingAnimationConfig
    ) => ({
      start: (callback?: Animated.EndCallback) => {
        value.setValue(config.toValue as number);
        callback?.({ finished: true });
      },
      stop: () => {},
      reset: () => {},
    })) as typeof Animated.timing);

    try {
      const mockOnSelect = jest.fn();
      const { getByText, getByPlaceholderText, queryByPlaceholderText } = await renderDropdown(
        <SpecialtiesDropdown items={defaultItems} allowCustomInput onSelect={mockOnSelect} />
      );

      await fireEvent.press(getByText('직접 입력'));
      await fireEvent.changeText(getByPlaceholderText('예: 목공, 사진 촬영'), '독서');
      await fireEvent.press(getByText('추가하기'));

      expect(mockOnSelect).toHaveBeenCalledWith(['독서']);
      expect(getByText('독서')).toBeTruthy();
      await waitFor(() => expect(queryByPlaceholderText('예: 목공, 사진 촬영')).toBeNull());
    } finally {
      timingSpy.mockRestore();
    }
  });

  it('입력창에서 제출(엔터)해도 새 칩으로 추가된다', async () => {
    const mockOnSelect = jest.fn();
    const { getByText, getByPlaceholderText } = await renderDropdown(
      <SpecialtiesDropdown items={defaultItems} allowCustomInput onSelect={mockOnSelect} />
    );

    await fireEvent.press(getByText('직접 입력'));
    await fireEvent.changeText(getByPlaceholderText('예: 목공, 사진 촬영'), '독서');
    await fireEvent(getByPlaceholderText('예: 목공, 사진 촬영'), 'onSubmitEditing');

    expect(mockOnSelect).toHaveBeenCalledWith(['독서']);
    expect(getByText('독서')).toBeTruthy();
  });
});
