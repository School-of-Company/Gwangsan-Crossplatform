import {
  LayoutChangeEvent,
  RefreshControl,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import Post from '~/shared/ui/Post';
import { ProductType } from '~/shared/types/type';
import { ModeType } from '~/shared/types/mode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { useGetPosts, returnValue, Category } from '~/entity/post';
import { useGetBlockList } from '~/entity/profile';
import { VirtualList } from 'scrolloop/native';
import { ErrorFallback } from '~/shared/ui/ErrorFallback';
import { usePullToRefresh } from '~/shared/model/usePullToRefresh';
import { Spinner } from '~/shared/ui/Spinner';

// VirtualList는 이 값으로 각 카드를 absolute 배치하므로 카드가 이보다 커지면 안 된다. 높이는
// 위아래 패딩(py-4) + max(썸네일, 글자 영역)이다. NativeWind의 rem이 14px이라 py-4는 14씩,
// 썸네일(size-20)은 70이다. 글자 영역은 제목·가격 두 줄이 기본이고 판매자·구매자·업로드 중 줄은
// 목록에 실제로 있을 때만 더하며, 글자 크기 설정에 따라 커진다.
const POST_ITEM_PADDING = 28;
const POST_THUMBNAIL_SIZE = 70;
const POST_TEXT_BASE_HEIGHT = 48;
const POST_TEXT_EXTRA_LINE_HEIGHT = 20;
const POST_TEXT_TEMPORARY_LINE_HEIGHT = 24;
// 화면 높이를 재기 전 첫 렌더에 쓰는 높이(scrolloop 기본값과 같다)
const INITIAL_LIST_HEIGHT = 400;

export default function PostList({ category, type }: { category: Category; type: ProductType }) {
  // VirtualList는 height로 화면에 그릴 범위를 계산하고 높이도 그 값으로 고정한다. 넘기지 않으면
  // 화면 크기와 상관없이 400으로 고정돼 큰 화면에서 목록 아래가 비었다. 실제 영역을 재서 넘긴다.
  const [listHeight, setListHeight] = useState(0);
  const { fontScale } = useWindowDimensions();
  const currentMode = category ? returnValue(category) : undefined;
  const isFocused = useIsFocused();

  const {
    data: postsData = [],
    refetch,
    isLoading: isPostsLoading,
    isError: isPostsError,
    data: rawPosts,
  } = useGetPosts(currentMode as ModeType | undefined, type as ProductType | undefined, {
    autoRefresh: isFocused,
  });

  // 상세·글쓰기 등에서 돌아오면 그사이 다른 사용자가 올리거나 내린 글이 보이도록 다시 불러온다.
  // 처음 마운트할 때는 useQuery가 불러오므로 포커스를 되찾았을 때만 부른다
  const wasFocusedRef = useRef(isFocused);
  useEffect(() => {
    if (isFocused && !wasFocusedRef.current) {
      refetch();
    }
    wasFocusedRef.current = isFocused;
  }, [isFocused, refetch]);

  const {
    data: blockList,
    isLoading: isBlockListLoading,
    isError: isBlockListError,
    refetch: refetchBlockList,
  } = useGetBlockList();

  // 차단 목록을 Set으로 만들어 두고 조회하면, 게시글마다 차단 목록 전체를 훑는 O(n*m)을 O(n+m)으로 줄일 수 있다.
  const blockedIds = useMemo(
    () => new Set<number | undefined>(blockList?.map((b) => b.memberId)),
    [blockList]
  );

  const data = useMemo(
    () => postsData.filter((post) => !blockedIds.has(post?.member?.memberId)),
    [postsData, blockedIds]
  );

  const { refreshing, onRefresh } = usePullToRefresh(refetch);

  const itemSize = useMemo(() => {
    const hasSeller = data.some((post) => post?.seller);
    const hasBuyer = data.some((post) => post?.buyer);
    const hasTemporary = data.some((post) => post?.id < 0);
    const textBlockHeight =
      POST_TEXT_BASE_HEIGHT +
      (hasSeller ? POST_TEXT_EXTRA_LINE_HEIGHT : 0) +
      (hasBuyer ? POST_TEXT_EXTRA_LINE_HEIGHT : 0) +
      (hasTemporary ? POST_TEXT_TEMPORARY_LINE_HEIGHT : 0);
    return Math.ceil(
      POST_ITEM_PADDING + Math.max(POST_THUMBNAIL_SIZE, textBlockHeight * Math.max(fontScale, 1))
    );
  }, [data, fontScale]);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    setListHeight((prev) => (prev === height ? prev : height));
  }, []);

  const renderItem = useCallback(
    (index: number, style: ViewStyle) => {
      const item = data[index];
      if (!item) return null;
      return (
        <View testID={`post-list-item-${index}`} style={style} className="overflow-hidden">
          <Post {...item} />
        </View>
      );
    },
    [data]
  );

  // 조회에 실패했는데 "게시물이 없습니다."로 보이면 사용자가 실패를 알 수 없다
  if (isPostsError && !rawPosts) {
    return <ErrorFallback onRetry={() => refetch()} />;
  }

  // 차단 목록을 불러오지 못하면 차단한 사용자의 글을 걸러낼 수 없다. 차단한 사람의 글이 보이는 대신
  // 목록을 보여주지 않고 다시 시도하게 한다
  if (isBlockListError && !blockList) {
    return <ErrorFallback onRetry={() => refetchBlockList()} />;
  }

  if ((isPostsLoading && !rawPosts) || (isBlockListLoading && !blockList)) {
    return (
      <View testID="post-list-loading" className="flex-1 items-center justify-center py-20">
        <Spinner />
      </View>
    );
  }

  if (data.length === 0) {
    return (
      <View className="flex-1 items-center justify-center py-20">
        <Text className="text-center text-gray-500">게시물이 없습니다.</Text>
      </View>
    );
  }

  return (
    <View testID="post-list" className="flex-1" onLayout={handleLayout}>
      <VirtualList
        height={listHeight > 0 ? listHeight : INITIAL_LIST_HEIGHT}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        itemSize={itemSize}
        overscan={12}
        count={data.length}
        renderItem={renderItem}
      />
    </View>
  );
}
