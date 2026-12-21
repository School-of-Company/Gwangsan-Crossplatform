import { act } from '@testing-library/react-native';
import { renderHookWithProviders } from '~/test-utils';
import { postChangedQueryKeys } from '~/shared/model/postChangedQueryKeys';
import { profileQueryKeys } from '~/shared/model/profileQueryKeys';
import { useRequestTrade } from '../useRequestTrade';
import { requestTrade } from '../../api/requestTrade';

jest.mock('../../api/requestTrade', () => ({ requestTrade: jest.fn() }));

const mockRequestTrade = requestTrade as jest.Mock;

describe('useRequestTrade', () => {
  beforeEach(() => jest.clearAllMocks());

  it('성공하면 내 프로필과 게시글 목록(거래 완료 글 제외 반영)을 무효화한다', async () => {
    mockRequestTrade.mockResolvedValue(undefined);
    const { result, queryClient } = await renderHookWithProviders(() => useRequestTrade());
    const spy = jest.spyOn(queryClient, 'invalidateQueries');

    await act(async () => {
      await result.current.mutateAsync({ productId: 1, otherMemberId: 2 });
    });

    const keys = spy.mock.calls.map(([filters]) => (filters as { queryKey: unknown }).queryKey);
    expect(keys).toEqual(
      expect.arrayContaining([
        profileQueryKeys.myProfile(),
        profileQueryKeys.myInformation(),
        ...postChangedQueryKeys,
      ])
    );
  });
});
