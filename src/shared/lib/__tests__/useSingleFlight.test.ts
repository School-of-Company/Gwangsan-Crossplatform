import { renderHook, act } from '@testing-library/react-native';
import { useSingleFlight } from '../useSingleFlight';
import { NAVIGATION_GUARD_MS } from '../navigationGuard';

describe('useSingleFlight', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('비동기 함수가 끝나기 전의 재호출은 무시한다', async () => {
    let resolve!: () => void;
    const fn = jest.fn(() => new Promise<void>((r) => (resolve = r)));
    const { result } = renderHook(() => useSingleFlight(fn));

    act(() => {
      result.current();
      result.current();
    });
    expect(fn).toHaveBeenCalledTimes(1);

    await act(async () => resolve());
    act(() => {
      result.current();
    });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('비동기 함수가 실패해도 잠금이 풀린다', async () => {
    const fn = jest.fn(() => Promise.reject(new Error('fail')));
    const { result } = renderHook(() => useSingleFlight(fn));

    await act(async () => {
      await result.current()?.catch(() => {});
    });
    act(() => {
      result.current()?.catch(() => {});
    });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('동기 함수는 NAVIGATION_GUARD_MS 동안 재호출을 무시한다', () => {
    const fn = jest.fn();
    const { result } = renderHook(() => useSingleFlight(fn));

    act(() => {
      result.current();
      result.current();
    });
    expect(fn).toHaveBeenCalledTimes(1);

    act(() => {
      jest.advanceTimersByTime(NAVIGATION_GUARD_MS);
    });
    act(() => {
      result.current();
    });
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('동기 함수가 throw하면 잠금이 풀린다', () => {
    const fn = jest.fn(() => {
      throw new Error('x');
    });
    const { result } = renderHook(() => useSingleFlight(fn));

    expect(() => result.current()).toThrow('x');
    expect(() => result.current()).toThrow('x');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('최신 fn을 호출한다', () => {
    const first = jest.fn();
    const second = jest.fn();
    const { result, rerender } = renderHook(({ f }: { f: () => void }) => useSingleFlight(f), {
      initialProps: { f: first },
    });
    rerender({ f: second });
    act(() => {
      result.current();
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
