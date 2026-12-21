import React from 'react';
import { render } from '@testing-library/react-native';
import { ReservedBadge } from '../index';

describe('ReservedBadge', () => {
  it('"예약중" 문구를 testID와 함께 그린다', async () => {
    const { getByTestId, getByText } = await render(<ReservedBadge testID="badge" />);

    expect(getByTestId('badge')).toBeTruthy();
    expect(getByText('예약중')).toBeTruthy();
  });
});
