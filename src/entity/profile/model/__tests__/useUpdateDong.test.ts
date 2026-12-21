import { act, waitFor } from '@testing-library/react-native';
import Toast from 'react-native-toast-message';
import { renderHookWithProviders } from '~/test-utils';
import { useUpdateDong } from '../useUpdateDong';
import { updateDong } from '../../api/updateDong';

jest.mock('../../api/updateDong', () => ({ updateDong: jest.fn() }));
jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

const mockUpdateDong = updateDong as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('useUpdateDong', () => {
  it('성공 시 내 프로필·내 정보 쿼리를 invalidate하고 성공 Toast를 표시한다', async () => {
    mockUpdateDong.mockResolvedValue(undefined);

    const { result, queryClient } = await renderHookWithProviders(() => useUpdateDong());
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

    await act(async () => {
      result.current.mutate({ dongName: '수완동' });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockUpdateDong).toHaveBeenCalledWith({ dongName: '수완동' });
    expect(invalidateSpy).toHaveBeenCalledTimes(2);
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', text2: '동이 변경되었습니다.' })
    );
  });

  it('실패 시 에러 메시지를 담은 에러 Toast를 표시한다', async () => {
    mockUpdateDong.mockRejectedValue(new Error('존재하지 않는 동입니다.'));

    const { result } = await renderHookWithProviders(() => useUpdateDong());

    await act(async () => {
      result.current.mutate({ dongName: '없는동' as never });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text1: '오류', text2: '존재하지 않는 동입니다.' })
    );
  });
});
