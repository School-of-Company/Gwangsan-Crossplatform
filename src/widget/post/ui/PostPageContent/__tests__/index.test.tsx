import React from 'react';
import { Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { render, fireEvent } from '@testing-library/react-native';
import { PostPageContent } from '../index';

jest.mock('~/entity/post/ui/miniProfile', () => {
  const { View } = require('react-native');
  return () => <View testID="mini-profile" />;
});

jest.mock('~/shared/ui', () => {
  const { SlideIndicator } = jest.requireActual('~/shared/ui/SlideIndicator');
  return {
    SlideIndicator,
    Button: ({ children, onPress, disabled }: any) => {
      const { TouchableOpacity, Text } = require('react-native');
      return (
        <TouchableOpacity onPress={onPress} disabled={disabled}>
          <Text>{children}</Text>
        </TouchableOpacity>
      );
    },
  };
});

const makeData = (overrides = {}) => ({
  id: 1,
  title: '테스트 제목',
  content: '테스트 내용입니다.',
  gwangsan: 3,
  type: 'OBJECT' as const,
  mode: 'GIVER' as const,
  isCompletable: true,
  isCompleted: false,
  isReserved: false,
  images: [{ imageId: 1, imageUrl: 'https://example.com/img.jpg' }],
  member: { memberId: 42, nickname: '홍길동', placeName: '광산구', light: 3 },
  ...overrides,
});

const makeProps = (overrides = {}) => ({
  data: makeData(),
  isMyPost: false,
  isDeleting: false,
  isChatLoading: false,
  isTradeRequestLoading: false,
  refreshing: false,
  computedValues: {
    canTrade: true,
    isTradeButtonDisabled: false,
    tradeButtonText: '거래하기',
  },
  onDeletePress: jest.fn(),
  onReportPress: jest.fn(),
  onEditPress: jest.fn(),
  onChatPress: jest.fn(),
  onTradeRequest: jest.fn(),
  onReviewButtonPress: jest.fn(),
  onRefresh: jest.fn(),
  ...overrides,
});

const collectRenderOrder = (node: any, acc: string[] = []): string[] => {
  if (node == null) return acc;
  if (typeof node === 'string') {
    acc.push(node);
    return acc;
  }
  if (Array.isArray(node)) {
    node.forEach((child) => collectRenderOrder(child, acc));
    return acc;
  }
  if (node.props?.testID) acc.push(node.props.testID);
  collectRenderOrder(node.children, acc);
  return acc;
};

beforeEach(() => jest.clearAllMocks());

describe('PostPageContent', () => {
  describe('기본 렌더링', () => {
    it('제목, 내용, 광산 번호를 렌더링한다', () => {
      const { getByText } = render(<PostPageContent {...makeProps()} />);

      expect(getByText('테스트 제목')).toBeTruthy();
      expect(getByText('테스트 내용입니다.')).toBeTruthy();
      expect(getByText('3 광산')).toBeTruthy();
    });

    it('MiniProfile을 렌더링한다', () => {
      const { getByTestId } = render(<PostPageContent {...makeProps()} />);

      expect(getByTestId('mini-profile')).toBeTruthy();
    });

    it('판매자 프로필을 커버 이미지 바로 아래, 제목/본문보다 먼저 렌더링한다', () => {
      const { toJSON } = render(<PostPageContent {...makeProps()} />);
      // 트리를 앞에서부터 훑어 텍스트/testID가 나온 순서가 곧 렌더 순서다.
      const order = collectRenderOrder(toJSON());

      expect(order.indexOf('mini-profile')).toBeLessThan(order.indexOf('테스트 제목'));
      expect(order.indexOf('mini-profile')).toBeLessThan(order.indexOf('테스트 내용입니다.'));
    });
  });

  describe('사진 없음', () => {
    it('사진이 없으면 대체 로고 이미지를 렌더링하지 않는다', () => {
      const { UNSAFE_queryAllByType, getByText } = render(
        <PostPageContent {...makeProps({ data: makeData({ images: [] }) })} />
      );

      expect(UNSAFE_queryAllByType(Image)).toHaveLength(0);
      expect(getByText('테스트 제목')).toBeTruthy();
    });
  });

  describe('사진 여러 장', () => {
    const multiImageData = makeData({
      images: [
        { imageId: 1, imageUrl: 'https://example.com/1.jpg' },
        { imageId: 2, imageUrl: 'https://example.com/2.jpg' },
        { imageId: 3, imageUrl: 'https://example.com/3.jpg' },
      ],
    });

    it('images 배열의 모든 사진을 렌더링한다', () => {
      const { UNSAFE_getAllByType } = render(
        <PostPageContent {...makeProps({ data: multiImageData })} />
      );

      const uris = UNSAFE_getAllByType(Image)
        .map((node: any) => node.props.source?.uri)
        .filter(Boolean);

      expect(uris).toEqual([
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
      ]);
    });

    it('사진이 2장 이상이면 슬라이드 인디케이터를 표시한다', () => {
      const { UNSAFE_root } = render(<PostPageContent {...makeProps({ data: multiImageData })} />);

      const dots = UNSAFE_root.findAll(
        (node) =>
          typeof node.props.className === 'string' && node.props.className.includes('rounded-full')
      );
      expect(dots.length).toBeGreaterThanOrEqual(3);
    });

    // View mock이 점마다 노드를 두 번 노출하므로 한 개씩만 취한다
    const dots = (root: any) =>
      root
        .findAll(
          (node: any) =>
            typeof node.props.className === 'string' &&
            node.props.className.includes('rounded-full')
        )
        .filter((_: unknown, i: number) => i % 2 === 0);
    const activeIndex = (root: any) =>
      dots(root).findIndex((node: any) => node.props.className.includes('bg-lime-500'));

    it('인디케이터 점을 누르면 해당 사진이 현재 위치로 표시된다', () => {
      const { UNSAFE_root } = render(<PostPageContent {...makeProps({ data: multiImageData })} />);
      expect(activeIndex(UNSAFE_root)).toBe(0);

      fireEvent.press(dots(UNSAFE_root)[2]);

      expect(activeIndex(UNSAFE_root)).toBe(2);
    });

    it('가로 스크롤이 끝나면 스크롤 위치에 맞는 사진으로 인디케이터가 바뀐다', () => {
      const { UNSAFE_root } = render(<PostPageContent {...makeProps({ data: multiImageData })} />);
      const scroller = UNSAFE_root.findAll((node) => !!node.props.onMomentumScrollEnd)[0];
      const { width } = Dimensions.get('window');

      fireEvent(scroller, 'momentumScrollEnd', {
        nativeEvent: { contentOffset: { x: width * 2 } },
      });

      expect(activeIndex(UNSAFE_root)).toBe(2);
    });

    it('사진이 1장이면 슬라이드 인디케이터를 표시하지 않는다', () => {
      const { UNSAFE_root } = render(<PostPageContent {...makeProps()} />);

      const dots = UNSAFE_root.findAll(
        (node) =>
          typeof node.props.className === 'string' &&
          (node.props.className.includes('bg-lime-500') ||
            node.props.className.includes('bg-gray-300'))
      );
      expect(dots.length).toBe(0);
    });
  });

  describe('내 게시글 (isMyPost=true)', () => {
    it('"이 게시글 삭제하기"를 표시한다', () => {
      const { getByText } = render(<PostPageContent {...makeProps({ isMyPost: true })} />);

      expect(getByText('이 게시글 삭제하기')).toBeTruthy();
    });

    it('isDeleting=true이면 "삭제 처리 중..."을 표시한다', () => {
      const { getByText } = render(
        <PostPageContent {...makeProps({ isMyPost: true, isDeleting: true })} />
      );

      expect(getByText('삭제 처리 중...')).toBeTruthy();
    });

    it('data.isReserved가 true이면 "예약 중에는 삭제할 수 없어요"를 표시한다', () => {
      const { getByText } = render(
        <PostPageContent
          {...makeProps({ isMyPost: true, data: { ...makeProps().data, isReserved: true } })}
        />
      );

      expect(getByText('예약 중에는 삭제할 수 없어요')).toBeTruthy();
    });

    it('"수정하기" 버튼을 표시한다', () => {
      const { getByText } = render(<PostPageContent {...makeProps({ isMyPost: true })} />);

      expect(getByText('수정하기')).toBeTruthy();
    });

    it('"채팅하기" 버튼을 표시하지 않는다', () => {
      const { queryByText } = render(<PostPageContent {...makeProps({ isMyPost: true })} />);

      expect(queryByText('채팅하기')).toBeNull();
    });

    it('"삭제하기" 텍스트를 누르면 onDeletePress가 호출된다', () => {
      const onDeletePress = jest.fn();
      const { getByText } = render(
        <PostPageContent {...makeProps({ isMyPost: true, onDeletePress })} />
      );

      fireEvent.press(getByText('이 게시글 삭제하기'));

      expect(onDeletePress).toHaveBeenCalled();
    });

    it('"수정하기"를 누르면 onEditPress가 호출된다', () => {
      const onEditPress = jest.fn();
      const { getByText } = render(
        <PostPageContent {...makeProps({ isMyPost: true, onEditPress })} />
      );

      fireEvent.press(getByText('수정하기'));

      expect(onEditPress).toHaveBeenCalled();
    });
  });

  describe('남의 게시글 (isMyPost=false)', () => {
    it('"이 게시글 신고하기"를 표시한다', () => {
      const { getByText } = render(<PostPageContent {...makeProps()} />);

      expect(getByText('이 게시글 신고하기')).toBeTruthy();
    });

    it('"채팅하러 가기" 버튼을 표시한다', () => {
      const { getByText } = render(<PostPageContent {...makeProps()} />);

      expect(getByText('채팅하러 가기')).toBeTruthy();
    });

    it('isChatLoading=true이면 "채팅방 생성 중..."을 표시한다', () => {
      const { getByText } = render(<PostPageContent {...makeProps({ isChatLoading: true })} />);

      expect(getByText('채팅방 생성 중...')).toBeTruthy();
    });

    it('"신고하기" 텍스트를 누르면 onReportPress가 호출된다', () => {
      const onReportPress = jest.fn();
      const { getByText } = render(<PostPageContent {...makeProps({ onReportPress })} />);

      fireEvent.press(getByText('이 게시글 신고하기'));

      expect(onReportPress).toHaveBeenCalled();
    });

    it('"채팅하러 가기"를 누르면 onChatPress가 호출된다', () => {
      const onChatPress = jest.fn();
      const { getByText } = render(<PostPageContent {...makeProps({ onChatPress })} />);

      fireEvent.press(getByText('채팅하러 가기'));

      expect(onChatPress).toHaveBeenCalled();
    });
  });

  describe('리뷰 작성 모드 (review="1")', () => {
    it('"리뷰 작성" 버튼을 표시한다', () => {
      const { getByText } = render(<PostPageContent {...makeProps({ review: '1' })} />);

      expect(getByText('리뷰 작성')).toBeTruthy();
    });

    it('"채팅하기" / 거래 버튼을 표시하지 않는다', () => {
      const { queryByText } = render(<PostPageContent {...makeProps({ review: '1' })} />);

      expect(queryByText('채팅하기')).toBeNull();
      expect(queryByText('거래하기')).toBeNull();
    });

    it('내 게시글이면 리뷰 작성 버튼을 노출하지 않는다', () => {
      const { queryByText } = render(
        <PostPageContent {...makeProps({ review: '1', isMyPost: true })} />
      );

      expect(queryByText('리뷰 작성')).toBeNull();
    });

    it('data.isReserved가 true이면 예약중 태그를 표시한다', () => {
      const { getByTestId } = render(
        <PostPageContent {...makeProps({ data: { ...makeProps().data, isReserved: true } })} />
      );

      expect(getByTestId('post-reserved-tag')).toBeTruthy();
    });

    it('data.isReserved가 false이면 예약중 태그를 표시하지 않는다', () => {
      const { queryByTestId } = render(<PostPageContent {...makeProps()} />);

      expect(queryByTestId('post-reserved-tag')).toBeNull();
    });

    it('"리뷰 작성"을 누르면 onReviewButtonPress가 호출된다', () => {
      const onReviewButtonPress = jest.fn();
      const { getByText } = render(
        <PostPageContent {...makeProps({ review: '1', onReviewButtonPress })} />
      );

      fireEvent.press(getByText('리뷰 작성'));

      expect(onReviewButtonPress).toHaveBeenCalled();
    });
  });
});
