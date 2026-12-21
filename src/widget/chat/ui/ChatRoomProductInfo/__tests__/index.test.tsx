import React from 'react';
import { render } from '@testing-library/react-native';
import { Image } from 'expo-image';
import defaultImage from '~/shared/assets/png/icon.png';
import { getByType } from '~/test-utils';
import { ChatRoomProductInfo } from '../index';

describe('ChatRoomProductInfo', () => {
  const defaultProps = {
    title: '아이패드 프로 팝니다',
    gwangsan: 3000,
    imageUrl: 'https://example.com/product.png',
  };

  it('물품명을 렌더링한다', async () => {
    const { getByText } = await render(<ChatRoomProductInfo {...defaultProps} />);

    expect(getByText('아이패드 프로 팝니다')).toBeTruthy();
  });

  it('가격(광산)을 렌더링한다', async () => {
    const { getByText } = await render(<ChatRoomProductInfo {...defaultProps} />);

    expect(getByText('3000 광산')).toBeTruthy();
  });

  it('gwangsan이 없으면 가격을 렌더링하지 않는다', async () => {
    const { queryByText } = await render(
      <ChatRoomProductInfo title={defaultProps.title} imageUrl={defaultProps.imageUrl} />
    );

    expect(queryByText(/광산/)).toBeNull();
  });

  it('imageUrl이 있으면 해당 uri로 썸네일을 표시한다', async () => {
    const { getByTestId } = await render(<ChatRoomProductInfo {...defaultProps} />);

    const image = getByType(Image, getByTestId('chat-room-product-info'));
    expect(image.props.source).toEqual({ uri: defaultProps.imageUrl });
  });

  it('imageUrl이 없으면 기본 이미지를 표시한다', async () => {
    const { getByTestId } = await render(
      <ChatRoomProductInfo title={defaultProps.title} gwangsan={defaultProps.gwangsan} />
    );

    const image = getByType(Image, getByTestId('chat-room-product-info'));
    expect(image.props.source).toEqual(defaultImage);
  });
});
