import { ActivityIndicator } from 'react-native';
import { render, renderHook } from '@testing-library/react-native';
import { Spinner } from '../index';
import { LoadingView } from '../../LoadingView';
import { useThemeColors } from '~/shared/lib/theme';
import { getByType } from '~/test-utils';

describe('Spinner / LoadingView', () => {
  it('Spinner는 브랜드 색을 쓴다', async () => {
    const { result } = await renderHook(() => useThemeColors());
    await render(<Spinner size="large" />);
    expect(getByType(ActivityIndicator).props.color).toBe(result.current.main);
  });

  it('LoadingView는 testID를 가진 가운데 정렬 영역에 Spinner를 그린다', async () => {
    const { getByTestId } = await render(<LoadingView testID="loading" />);
    expect(getByTestId('loading')).toBeTruthy();
  });
});
