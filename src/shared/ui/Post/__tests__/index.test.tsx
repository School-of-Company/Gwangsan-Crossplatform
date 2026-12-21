import React from 'react';
import { TouchableOpacity } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import Post from '../index';
import { resetNavigationLock } from '~/shared/lib/navigationGuard';
import { getByType } from '~/test-utils';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
}));

jest.mock('expo-image', () => {
  const MockImage = ({ testID, cachePolicy }: any) => {
    const { View } = require('react-native');
    return <View testID={testID ?? 'post-thumbnail'} accessibilityHint={cachePolicy} />;
  };
  MockImage.prefetch = jest.fn();
  return { Image: MockImage };
});

const makePost = (overrides = {}) => ({
  id: 1,
  title: '테스트 게시글',
  gwangsan: 3,
  type: 'OBJECT' as const,
  mode: 'GIVER' as const,
  content: '내용',
  isCompletable: true,
  isCompleted: false,
  isReserved: false,
  imageUrls: [],
  images: [],
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  resetNavigationLock();
});

describe('Post', () => {
  it('썸네일을 메모리와 디스크에 캐시해 앱을 다시 켜도 다시 내려받지 않는다(#732)', async () => {
    const { getByTestId } = await render(<Post {...makePost()} />);

    expect(getByTestId('post-thumbnail').props.accessibilityHint).toBe('memory-disk');
  });

  it('제목과 광산 번호를 렌더링한다', async () => {
    const { getByText } = await render(<Post {...makePost()} />);

    expect(getByText('테스트 게시글')).toBeTruthy();
    expect(getByText('3 광산')).toBeTruthy();
  });

  it('긴 제목과 판매자·구매자 정보는 한 줄로 잘라 카드 높이를 고정한다', async () => {
    const title = '아주 긴 제목'.repeat(20);
    const { getByText, getByTestId } = await render(
      <Post
        {...makePost({
          title,
          seller: { memberId: 1, nickname: '판매자' },
          buyer: { memberId: 2, nickname: '구매자' },
        })}
      />
    );

    expect(getByText(title).props.numberOfLines).toBe(1);
    expect(getByTestId('post-seller').props.numberOfLines).toBe(1);
    expect(getByTestId('post-buyer').props.numberOfLines).toBe(1);
  });

  it('누르면 /post/:id 경로로 이동한다', async () => {
    const { getByText } = await render(<Post {...makePost({ id: 5 })} />);

    await fireEvent.press(getByText('테스트 게시글'));

    expect(mockPush).toHaveBeenCalledWith('/post/5');
  });

  it('빠르게 두 번 누르면 상세 화면으로 한 번만 이동한다', async () => {
    const { getByText } = await render(<Post {...makePost({ id: 5 })} />);

    await fireEvent.press(getByText('테스트 게시글'));
    await fireEvent.press(getByText('테스트 게시글'));

    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('id가 0 미만이면 누를 때 이동하지 않는다', async () => {
    const { getByText } = await render(<Post {...makePost({ id: -1 })} />);

    await fireEvent.press(getByText('테스트 게시글'));

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('임시 게시글은 TouchableOpacity가 비활성화되어 있다', async () => {
    await render(<Post {...makePost({ id: -1 })} />);

    expect(getByType(TouchableOpacity).props.disabled).toBe(true);
  });

  it('id가 0 미만이면 핸들러를 직접 호출해도 이동하지 않는다 (early return 분기)', async () => {
    await render(<Post {...makePost({ id: -1 })} />);

    // disabled 상태에서는 실제 press가 onPress를 트리거하지 않으므로,
    // handlePress 내부의 id < 0 조기 반환 분기를 직접 검증한다.
    getByType(TouchableOpacity).props.onPress();

    expect(mockPush).not.toHaveBeenCalled();
  });

  it('임시 게시글(id < 0)에는 "업로드 중..." 텍스트를 표시한다', async () => {
    const { getByText } = await render(<Post {...makePost({ id: -1 })} />);

    expect(getByText('업로드 중...')).toBeTruthy();
  });

  it('일반 게시글에는 "업로드 중..." 텍스트가 없다', async () => {
    const { queryByText } = await render(<Post {...makePost()} />);

    expect(queryByText('업로드 중...')).toBeNull();
  });

  it('이미지가 여러 개이면 +N 뱃지를 표시한다', async () => {
    const imageUrls = [
      { imageId: 1, imageUrl: 'https://example.com/1.jpg' },
      { imageId: 2, imageUrl: 'https://example.com/2.jpg' },
      { imageId: 3, imageUrl: 'https://example.com/3.jpg' },
    ];
    const { getByText } = await render(<Post {...makePost({ imageUrls })} />);

    expect(getByText('+2')).toBeTruthy();
  });

  it('isReserved가 true이면 예약중 태그를 표시한다', async () => {
    const { getByTestId } = await render(<Post {...makePost({ isReserved: true })} />);

    expect(getByTestId('post-reserved-tag')).toBeTruthy();
  });

  it('isReserved가 false이면 예약중 태그를 표시하지 않는다', async () => {
    const { queryByTestId } = await render(<Post {...makePost({ isReserved: false })} />);

    expect(queryByTestId('post-reserved-tag')).toBeNull();
  });

  it('이미지가 한 개이면 +N 뱃지를 표시하지 않는다', async () => {
    const imageUrls = [{ imageId: 1, imageUrl: 'https://example.com/1.jpg' }];
    const { queryByText } = await render(<Post {...makePost({ imageUrls })} />);

    expect(queryByText(/^\+\d+/)).toBeNull();
  });

  it('seller가 있으면 판매자 닉네임을 표시한다', async () => {
    const seller = { memberId: 1, nickname: '홍길동' };
    const { getByTestId } = await render(<Post {...makePost({ seller })} />);

    expect(getByTestId('post-seller')).toHaveTextContent('판매자: 홍길동');
  });

  it('seller가 없으면 판매자 정보를 표시하지 않는다', async () => {
    const { queryByTestId } = await render(<Post {...makePost()} />);

    expect(queryByTestId('post-seller')).toBeNull();
  });

  it('buyer가 있으면 구매자 닉네임을 표시한다', async () => {
    const buyer = { memberId: 2, nickname: '김철수' };
    const { getByTestId } = await render(<Post {...makePost({ buyer })} />);

    expect(getByTestId('post-buyer')).toHaveTextContent('구매자: 김철수');
  });

  it('buyer가 없으면 구매자 정보를 표시하지 않는다', async () => {
    const { queryByTestId } = await render(<Post {...makePost()} />);

    expect(queryByTestId('post-buyer')).toBeNull();
  });

  it('imageUrls, images를 전달하지 않으면 기본값 []으로 처리한다', async () => {
    const props = makePost();
    delete (props as any).imageUrls;
    delete (props as any).images;

    await render(<Post {...props} />);
  });

  it('imageUrls가 비어있고 images가 문자열 배열이면 첫 문자열을 이미지로 사용한다', async () => {
    const { getByText } = await render(
      <Post
        {...makePost({
          imageUrls: [],
          images: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
        })}
      />
    );

    expect(getByText('+1')).toBeTruthy();
  });

  it('imageUrls가 비어있고 images가 객체 배열이면 imageUrl 필드를 사용한다', async () => {
    const { queryByText } = await render(
      <Post
        {...makePost({
          imageUrls: [],
          images: [{ imageUrl: 'https://example.com/a.jpg' }],
        })}
      />
    );

    expect(queryByText(/^\+\d+/)).toBeNull();
  });

  it('images가 배열이 아니면 additionalImagesCount 계산에서 0으로 처리한다', async () => {
    const { queryByText } = await render(
      <Post {...makePost({ imageUrls: [], images: null as any })} />
    );

    expect(queryByText(/^\+\d+/)).toBeNull();
  });
});
