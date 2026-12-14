import { useCallback, useEffect, useRef } from 'react';
import { NAVIGATION_GUARD_MS } from './navigationGuard';

// 연타하면 같은 제출이 두 번 나간다. isLoading 같은 state는 다음 렌더 전까지 반영되지 않아
// 같은 프레임의 두 번째 탭을 못 막으므로 ref로 잠근다.
// 비동기 함수는 완료(성공/실패)까지, 동기 함수는 NAVIGATION_GUARD_MS 동안 추가 호출을 무시한다.
export const useSingleFlight = <A extends unknown[], R>(fn: (...args: A) => R) => {
  const lockedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fnRef = useRef(fn);

  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );

  return useCallback((...args: A): R | undefined => {
    if (lockedRef.current) return undefined;
    lockedRef.current = true;

    const release = () => {
      lockedRef.current = false;
    };

    let result: R;
    try {
      result = fnRef.current(...args);
    } catch (error) {
      release();
      throw error;
    }

    if (result instanceof Promise) {
      result.then(release, release);
    } else {
      timerRef.current = setTimeout(release, NAVIGATION_GUARD_MS);
    }
    return result;
  }, []);
};
