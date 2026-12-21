import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import PostView from '../index';

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: any) => children,
}));

jest.mock('~/shared/ui', () => ({
  Header: ({ headerTitle }: any) => {
    const { Text } = require('react-native');
    return <Text testID="header-title">{headerTitle}</Text>;
  },
  PillTabs: ({ tabs, onChange, testIDPrefix }: any) => {
    const { Text, TouchableOpacity, View } = require('react-native');
    return (
      <View>
        {tabs.map((tab: any) => (
          <TouchableOpacity
            key={tab.value}
            testID={`${testIDPrefix}-${tab.value}`}
            onPress={() => onChange(tab.value)}>
            <Text>{tab.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  },
}));

jest.mock('~/widget/post/ui/PostList', () => {
  const { View, Text } = require('react-native');
  return ({ category }: any) => (
    <View testID="post-list">
      <Text testID="post-list-category">{category}</Text>
    </View>
  );
});

const mockUseLocalSearchParams = useLocalSearchParams as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('PostView', () => {
  describe('OBJECT 타입', () => {
    beforeEach(() => {
      mockUseLocalSearchParams.mockReturnValue({ type: 'OBJECT' });
    });

    it('헤더에 "물건"을 표시한다', async () => {
      const { getByTestId } = await render(<PostView />);

      expect(getByTestId('header-title').props.children).toBe('물건');
    });

    it('"팔아요"와 "필요해요" 탭을 표시한다', async () => {
      const { getAllByText } = await render(<PostView />);

      expect(getAllByText('팔아요').length).toBeGreaterThan(0);
      expect(getAllByText('필요해요').length).toBeGreaterThan(0);
    });

    it('초기 카테고리는 "팔아요"이다', async () => {
      const { getByTestId } = await render(<PostView />);

      expect(getByTestId('post-list-category').props.children).toBe('팔아요');
    });

    it('"필요해요" 탭을 누르면 카테고리가 변경된다', async () => {
      const { getByText, getByTestId } = await render(<PostView />);

      await fireEvent.press(getByText('필요해요'));

      expect(getByTestId('post-list-category').props.children).toBe('필요해요');
    });
  });

  describe('SERVICE 타입', () => {
    beforeEach(() => {
      mockUseLocalSearchParams.mockReturnValue({ type: 'SERVICE' });
    });

    it('헤더에 "서비스"를 표시한다', async () => {
      const { getByTestId } = await render(<PostView />);

      expect(getByTestId('header-title').props.children).toBe('서비스');
    });

    it('"할 수 있어요"와 "해주세요" 탭을 표시한다', async () => {
      const { getAllByText } = await render(<PostView />);

      expect(getAllByText('할 수 있어요').length).toBeGreaterThan(0);
      expect(getAllByText('해주세요').length).toBeGreaterThan(0);
    });

    it('초기 카테고리는 "할 수 있어요"이다', async () => {
      const { getByTestId } = await render(<PostView />);

      expect(getByTestId('post-list-category').props.children).toBe('할 수 있어요');
    });

    it('"해주세요" 탭을 누르면 카테고리가 변경된다', async () => {
      const { getByText, getByTestId } = await render(<PostView />);

      await fireEvent.press(getByText('해주세요'));

      expect(getByTestId('post-list-category').props.children).toBe('해주세요');
    });
  });

  describe('mode 파라미터로 초기 카테고리 설정', () => {
    it('OBJECT + RECEIVER이면 초기 카테고리가 "필요해요"이다', async () => {
      mockUseLocalSearchParams.mockReturnValue({ type: 'OBJECT', mode: 'RECEIVER' });

      const { getByTestId } = await render(<PostView />);

      expect(getByTestId('post-list-category').props.children).toBe('필요해요');
    });

    it('SERVICE + RECEIVER이면 초기 카테고리가 "해주세요"이다', async () => {
      mockUseLocalSearchParams.mockReturnValue({ type: 'SERVICE', mode: 'RECEIVER' });

      const { getByTestId } = await render(<PostView />);

      expect(getByTestId('post-list-category').props.children).toBe('해주세요');
    });

    it('SERVICE + GIVER이면 초기 카테고리가 "할 수 있어요"이다', async () => {
      mockUseLocalSearchParams.mockReturnValue({ type: 'SERVICE', mode: 'GIVER' });

      const { getByTestId } = await render(<PostView />);

      expect(getByTestId('post-list-category').props.children).toBe('할 수 있어요');
    });
  });

  describe('같은 화면에서 파라미터가 바뀔 때', () => {
    it('type이 바뀌면 새 type의 첫 탭으로 맞춘다', async () => {
      mockUseLocalSearchParams.mockReturnValue({ type: 'OBJECT', mode: 'GIVER' });
      const { getByTestId, rerender } = await render(<PostView />);
      expect(getByTestId('post-list-category').props.children).toBe('팔아요');

      mockUseLocalSearchParams.mockReturnValue({ type: 'SERVICE', mode: 'GIVER' });
      await rerender(<PostView />);

      expect(getByTestId('header-title').props.children).toBe('서비스');
      expect(getByTestId('post-list-category').props.children).toBe('할 수 있어요');
    });

    it('mode가 바뀌면 해당 탭으로 맞춘다', async () => {
      mockUseLocalSearchParams.mockReturnValue({ type: 'SERVICE', mode: 'GIVER' });
      const { getByTestId, rerender } = await render(<PostView />);

      mockUseLocalSearchParams.mockReturnValue({ type: 'SERVICE', mode: 'RECEIVER' });
      await rerender(<PostView />);

      expect(getByTestId('post-list-category').props.children).toBe('해주세요');
    });
  });
});
