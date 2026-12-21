import { useQuery } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { getPosts } from '../api/getPosts';
import { PostType } from '~/shared/types/postType';
import { ModeType } from '~/shared/types/mode';
import { ProductType } from '~/shared/types/type';
import { postKeys } from '~/shared/model/postQueryKeys';

// 다른 사용자의 등록·삭제·예약은 알려 주는 이벤트가 없어 다시 조회해야만 보인다
export const POSTS_STALE_TIME = 30 * 1000;
export const POSTS_REFRESH_INTERVAL = 60 * 1000;

interface UseGetPostsOptions {
  // 목록 화면을 보고 있는 동안만 주기적으로 다시 불러온다
  readonly autoRefresh?: boolean;
}

export const useGetPosts = (
  mode?: ModeType,
  type?: ProductType,
  { autoRefresh = false }: UseGetPostsOptions = {}
) => {
  return useQuery<PostType[]>({
    queryKey: postKeys.list(mode, type),
    queryFn: () => getPosts(type, mode),
    staleTime: POSTS_STALE_TIME,
    // focusManager가 AppState에 연결돼 있어 앱이 포그라운드로 돌아올 때 다시 불러온다
    refetchOnWindowFocus: true,
    // 앱이 백그라운드면 focusManager가 unfocused라 멈춘다(refetchIntervalInBackground 기본값 false)
    refetchInterval: autoRefresh ? POSTS_REFRESH_INTERVAL : false,
    // 처음 불러올 때의 5xx만 ErrorBoundary로 던진다. 목록이 이미 보이는 상태에서 백그라운드 갱신이
    // 실패해 화면 전체가 에러로 바뀌면 안 된다. 나머지 실패는 화면(PostList)의 ErrorFallback이 보여준다
    throwOnError: (error, query) => {
      if (query.state.data !== undefined) return false;
      const status = error instanceof AxiosError ? error.response?.status : undefined;
      return status !== undefined && status >= 500;
    },
  });
};
