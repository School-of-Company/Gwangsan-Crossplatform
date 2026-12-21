import { act, renderHook } from '@testing-library/react-native';
import { useMultiSelect } from '../useMultiSelect';

const ITEMS = ['운동', '독서', '요리', '여행'];

describe('useMultiSelect', () => {
  it('초기 상태가 올바르다', async () => {
    const { result } = await renderHook(() => useMultiSelect({ items: ITEMS }));

    expect(result.current.selectedItems).toEqual([]);
    expect(result.current.allItems).toEqual(ITEMS);
    expect(result.current.displayText).toBeUndefined();
  });

  it('selectedItems로 초기화된다', async () => {
    const { result } = await renderHook(() =>
      useMultiSelect({ items: ITEMS, selectedItems: ['운동', '독서'] })
    );

    expect(result.current.selectedItems).toEqual(['운동', '독서']);
  });

  it('selectedItems 중 기본 목록에 없는 항목도 allItems에 포함되어 계속 보인다', async () => {
    const { result } = await renderHook(() =>
      useMultiSelect({ items: ITEMS, selectedItems: ['댄스'] })
    );

    expect(result.current.allItems).toContain('댄스');
    expect(result.current.selectedItems).toContain('댄스');
    expect(result.current.isSelected('댄스')).toBe(true);
  });

  describe('handleSelect', () => {
    it('선택하지 않은 항목을 선택하면 selectedItems에 추가된다', async () => {
      const { result } = await renderHook(() => useMultiSelect({ items: ITEMS }));

      await act(() => {
        result.current.handleSelect('운동');
      });

      expect(result.current.selectedItems).toContain('운동');
    });

    it('이미 선택된 항목을 선택하면 selectedItems에서 제거된다', async () => {
      const { result } = await renderHook(() =>
        useMultiSelect({ items: ITEMS, selectedItems: ['운동'] })
      );

      await act(() => {
        result.current.handleSelect('운동');
      });

      expect(result.current.selectedItems).not.toContain('운동');
    });

    it('onSelect 콜백이 호출된다', async () => {
      const onSelect = jest.fn();
      const { result } = await renderHook(() => useMultiSelect({ items: ITEMS, onSelect }));

      await act(() => {
        result.current.handleSelect('요리');
      });

      expect(onSelect).toHaveBeenCalledWith(['요리']);
    });

    it('onSelect가 없어도 에러 없이 동작한다', async () => {
      const { result } = await renderHook(() => useMultiSelect({ items: ITEMS }));

      await act(() => {
        result.current.handleSelect('독서');
      });
    });

    it('여러 항목을 선택할 수 있다', async () => {
      const { result } = await renderHook(() => useMultiSelect({ items: ITEMS }));

      await act(() => {
        result.current.handleSelect('운동');
      });
      await act(() => {
        result.current.handleSelect('독서');
      });

      expect(result.current.selectedItems).toContain('운동');
      expect(result.current.selectedItems).toContain('독서');
    });
  });

  describe('addCustomItem', () => {
    it('새 항목을 allItems와 selectedItems에 추가한다', async () => {
      const { result } = await renderHook(() => useMultiSelect({ items: ITEMS }));

      await act(() => {
        result.current.addCustomItem('댄스');
      });

      expect(result.current.allItems).toContain('댄스');
      expect(result.current.selectedItems).toContain('댄스');
    });

    it('onSelect 콜백에 새 항목이 포함된 배열을 전달한다', async () => {
      const onSelect = jest.fn();
      const { result } = await renderHook(() =>
        useMultiSelect({ items: ITEMS, selectedItems: ['운동'], onSelect })
      );

      await act(() => {
        result.current.addCustomItem('댄스');
      });

      expect(onSelect).toHaveBeenCalledWith(['운동', '댄스']);
    });
  });

  describe('displayText', () => {
    it('선택된 항목이 없으면 undefined이다', async () => {
      const { result } = await renderHook(() => useMultiSelect({ items: ITEMS }));

      expect(result.current.displayText).toBeUndefined();
    });

    it('선택된 항목을 쉼표로 연결한 문자열을 반환한다', async () => {
      const { result } = await renderHook(() =>
        useMultiSelect({ items: ITEMS, selectedItems: ['운동', '독서'] })
      );

      expect(result.current.displayText).toBe('운동, 독서');
    });
  });

  describe('isSelected', () => {
    it('선택된 항목에 대해 true를 반환한다', async () => {
      const { result } = await renderHook(() =>
        useMultiSelect({ items: ITEMS, selectedItems: ['운동'] })
      );

      expect(result.current.isSelected('운동')).toBe(true);
    });

    it('선택되지 않은 항목에 대해 false를 반환한다', async () => {
      const { result } = await renderHook(() => useMultiSelect({ items: ITEMS }));

      expect(result.current.isSelected('운동')).toBe(false);
    });
  });

  describe('외부 selectedItems 동기화', () => {
    it('마운트 뒤 selectedItems가 채워지면 선택 상태와 allItems에 반영한다', async () => {
      const { result, rerender } = await renderHook(
        ({ selected }: { selected: string[] }) =>
          useMultiSelect({ items: ITEMS, selectedItems: selected }),
        { initialProps: { selected: [] as string[] } }
      );

      await rerender({ selected: ['운동', '댄스'] });

      expect(result.current.selectedItems).toEqual(['운동', '댄스']);
      expect(result.current.isSelected('댄스')).toBe(true);
      expect(result.current.allItems).toContain('댄스');
    });

    it('onSelect로 부모에 전달한 값이 다시 prop으로 돌아와도 선택 상태가 그대로다', async () => {
      const { result, rerender } = await renderHook(
        ({ selected }: { selected: string[] }) =>
          useMultiSelect({ items: ITEMS, selectedItems: selected }),
        { initialProps: { selected: ['운동'] } }
      );

      await act(() => result.current.handleSelect('독서'));
      await rerender({ selected: ['운동', '독서'] });

      expect(result.current.selectedItems).toEqual(['운동', '독서']);
    });

    it('같은 내용의 새 배열이 전달되면 사용자가 바꾼 선택을 덮어쓰지 않는다', async () => {
      const { result, rerender } = await renderHook(
        ({ selected }: { selected: string[] }) =>
          useMultiSelect({ items: ITEMS, selectedItems: selected }),
        { initialProps: { selected: ['운동'] } }
      );

      await act(() => result.current.handleSelect('독서'));
      await rerender({ selected: ['운동'] });

      expect(result.current.selectedItems).toEqual(['운동', '독서']);
    });

    it('선택값에서 빠진 직접 입력 항목도 칩 목록에는 남아 있다', async () => {
      const { result, rerender } = await renderHook(
        ({ selected }: { selected: string[] }) =>
          useMultiSelect({ items: ITEMS, selectedItems: selected }),
        { initialProps: { selected: ['댄스'] } }
      );

      await rerender({ selected: [] });

      expect(result.current.selectedItems).toEqual([]);
      expect(result.current.allItems).toContain('댄스');
    });
  });
});
