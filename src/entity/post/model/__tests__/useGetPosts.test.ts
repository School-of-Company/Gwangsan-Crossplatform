import { act, waitFor } from '@testing-library/react-native';
import * as ReactQuery from '@tanstack/react-query';
import { AxiosError } from 'axios';
import Toast from 'react-native-toast-message';
import { renderHookWithProviders } from '~/test-utils';
import { POSTS_REFRESH_INTERVAL, POSTS_STALE_TIME, useGetPosts } from '../useGetPosts';
import { getPosts } from '../../api/getPosts';

jest.mock('../../api/getPosts', () => ({
  getPosts: jest.fn(),
}));
jest.mock('react-native-toast-message', () => ({ show: jest.fn() }));

// @tanstack/react-query's named exports aren't configurable under this
// project's transform, so `jest.spyOn(ReactQuery, 'useQuery')` throws
// ("Cannot redefine property"). Wrapping useQuery via jest.mock instead lets
// us capture the options it's called with while still delegating to the
// real implementation for actual query behavior.
jest.mock('@tanstack/react-query', () => {
  const actual = jest.requireActual('@tanstack/react-query');
  return { ...actual, useQuery: jest.fn(actual.useQuery) };
});

const mockGetPosts = getPosts as jest.Mock;
const mockToastShow = Toast.show as jest.Mock;
const mockUseQuery = ReactQuery.useQuery as jest.Mock;

const makeAxiosError = (status: number) =>
  new AxiosError('failed', 'ERR_BAD_RESPONSE', { headers: {} } as any, null, {
    status,
    data: {},
    statusText: '',
    headers: {},
    config: { headers: {} } as any,
  });

// useGetPosts는 useQuery에 넘기는 throwOnError를 직접 호출할 방법이 없으므로,
// 목으로 감싼 useQuery가 받은 옵션에서 throwOnError만 꺼내 직접 호출한다.
interface CapturedOptions {
  staleTime: number;
  refetchOnWindowFocus: boolean;
  refetchInterval: number | false;
  throwOnError: (error: unknown, query: { state: { data: unknown } }) => boolean;
}

// 옵션만 꺼내고 바로 unmount해 조회 응답·갱신 타이머가 테스트 밖에서 state를 바꾸지 않게 한다
const getOptions = async (autoRefresh?: boolean) => {
  const { unmount } = await renderHookWithProviders(() =>
    useGetPosts(undefined, undefined, autoRefresh === undefined ? undefined : { autoRefresh })
  );
  const options = mockUseQuery.mock.calls[mockUseQuery.mock.calls.length - 1][0] as CapturedOptions;
  await unmount();
  return options;
};

// 아직 받은 목록이 없는 쿼리(처음 불러오기)로 throwOnError를 부른다
const getThrowOnError = async () => {
  const { throwOnError } = await getOptions();
  return (error: unknown) => throwOnError(error, { state: { data: undefined } });
};

const makePosts = () => [
  { id: 1, title: '게시글', imageUrls: [], isCompletable: false, isCompleted: false },
];

describe('useGetPosts', () => {
  beforeEach(() => jest.clearAllMocks());

  it('getPosts를 호출하고 데이터를 반환한다', async () => {
    mockGetPosts.mockResolvedValue(makePosts());

    const { result } = await renderHookWithProviders(() => useGetPosts());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(makePosts());
  });

  it('queryKey에 mode와 type을 포함한다', async () => {
    mockGetPosts.mockResolvedValue([]);

    const { queryClient } = await renderHookWithProviders(() => useGetPosts('GIVER', 'OBJECT'));

    await waitFor(() =>
      expect(queryClient.getQueryState(['posts', 'GIVER', 'OBJECT'])).toBeDefined()
    );
  });

  it('params 없이 호출하면 queryKey가 [posts, undefined, undefined]이다', async () => {
    mockGetPosts.mockResolvedValue([]);

    const { queryClient } = await renderHookWithProviders(() => useGetPosts());

    await waitFor(() =>
      expect(queryClient.getQueryState(['posts', undefined, undefined])).toBeDefined()
    );
  });

  it('getPosts에 type과 mode 순서대로 전달한다', async () => {
    mockGetPosts.mockResolvedValue([]);

    await renderHookWithProviders(() => useGetPosts('GIVER', 'OBJECT'));

    await waitFor(() => expect(mockGetPosts).toHaveBeenCalledWith('OBJECT', 'GIVER'));
  });

  describe('자동 갱신 옵션', () => {
    it('staleTime을 30초로 두고 앱 복귀 시 다시 불러온다', async () => {
      mockGetPosts.mockResolvedValue([]);
      const options = await getOptions();

      expect(options.staleTime).toBe(POSTS_STALE_TIME);
      expect(POSTS_STALE_TIME).toBe(30 * 1000);
      expect(options.refetchOnWindowFocus).toBe(true);
    });

    it('autoRefresh를 주지 않으면 주기적 갱신을 하지 않는다', async () => {
      mockGetPosts.mockResolvedValue([]);

      expect((await getOptions()).refetchInterval).toBe(false);
      expect((await getOptions(false)).refetchInterval).toBe(false);
    });

    it('autoRefresh면 60초마다 다시 불러온다', async () => {
      mockGetPosts.mockResolvedValue([]);

      expect((await getOptions(true)).refetchInterval).toBe(POSTS_REFRESH_INTERVAL);
      expect(POSTS_REFRESH_INTERVAL).toBe(60 * 1000);
    });

    it('autoRefresh면 시간이 지나면 실제로 다시 조회한다', async () => {
      jest.useFakeTimers();
      try {
        mockGetPosts.mockResolvedValue([]);
        const { result, unmount } = await renderHookWithProviders(() =>
          useGetPosts(undefined, undefined, { autoRefresh: true })
        );
        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(mockGetPosts).toHaveBeenCalledTimes(1);

        await act(async () => {
          jest.advanceTimersByTime(POSTS_REFRESH_INTERVAL);
        });

        await waitFor(() => expect(mockGetPosts).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(result.current.isFetching).toBe(false));
        await unmount();
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('throwOnError', () => {
    it('목록을 이미 받아둔 상태의 갱신 실패는 5xx여도 던지지 않는다', async () => {
      mockGetPosts.mockResolvedValue([]);
      const { throwOnError } = await getOptions();

      expect(throwOnError(makeAxiosError(500), { state: { data: makePosts() } })).toBe(false);
    });

    it('5xx 응답이면 토스트 없이 true를 반환해 ErrorBoundary로 던진다', async () => {
      mockGetPosts.mockResolvedValue([]);
      const throwOnError = await getThrowOnError();

      expect(throwOnError(makeAxiosError(500))).toBe(true);
      expect(mockToastShow).not.toHaveBeenCalled();
    });

    it('4xx 응답이면 토스트 없이 false를 반환한다', async () => {
      mockGetPosts.mockResolvedValue([]);
      const throwOnError = await getThrowOnError();

      expect(throwOnError(makeAxiosError(404))).toBe(false);
      expect(mockToastShow).not.toHaveBeenCalled();
    });

    it('AxiosError가 아니면 토스트 없이 false를 반환한다', async () => {
      mockGetPosts.mockResolvedValue([]);
      const throwOnError = await getThrowOnError();
      const error = new Error('network down');

      expect(throwOnError(error)).toBe(false);
      expect(mockToastShow).not.toHaveBeenCalled();
    });

    it('status가 없는 AxiosError면 토스트 없이 false를 반환한다', async () => {
      mockGetPosts.mockResolvedValue([]);
      const throwOnError = await getThrowOnError();
      const error = new AxiosError('no response', 'ERR_NETWORK');

      expect(throwOnError(error)).toBe(false);
      expect(mockToastShow).not.toHaveBeenCalled();
    });
  });
});
