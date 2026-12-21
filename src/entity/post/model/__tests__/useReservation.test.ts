import { act } from '@testing-library/react-native';
import { renderHookWithProviders } from '~/test-utils';
import { postChangedQueryKeys } from '~/shared/model/postChangedQueryKeys';
import { useReservation } from '../useReservation';
import { makeReservation } from '../../api/makeReservation';
import { cancelReservation } from '../../api/cancelReservation';

jest.mock('../../api/makeReservation', () => ({ makeReservation: jest.fn() }));
jest.mock('../../api/cancelReservation', () => ({ cancelReservation: jest.fn() }));

const mockMakeReservation = makeReservation as jest.Mock;
const mockCancelReservation = cancelReservation as jest.Mock;

const reservation = {
  productId: 1,
  roomId: 2,
  scheduledAt: '2026-12-24T14:00:00',
  placeName: '광산구청',
  address: '광주 광산구',
  latitude: 35.1,
  longitude: 126.7,
};

const invalidatedKeys = (spy: jest.SpyInstance) =>
  spy.mock.calls.map(([filters]) => (filters as { queryKey: unknown }).queryKey);

describe('useReservation', () => {
  beforeEach(() => jest.clearAllMocks());

  it('예약에 성공하면 게시글·판매중 목록을 무효화해 "예약중"을 바로 반영한다', async () => {
    mockMakeReservation.mockResolvedValue(undefined);
    const { result, queryClient } = await renderHookWithProviders(() => useReservation());
    const spy = jest.spyOn(queryClient, 'invalidateQueries');

    await act(async () => {
      await result.current.reserve(reservation);
    });

    expect(invalidatedKeys(spy)).toEqual(expect.arrayContaining([...postChangedQueryKeys]));
  });

  it('예약 취소에 성공해도 목록을 무효화한다', async () => {
    mockCancelReservation.mockResolvedValue({});
    const { result, queryClient } = await renderHookWithProviders(() => useReservation());
    const spy = jest.spyOn(queryClient, 'invalidateQueries');

    await act(async () => {
      await result.current.cancel({ productId: 1 });
    });

    expect(invalidatedKeys(spy)).toEqual(expect.arrayContaining([...postChangedQueryKeys]));
  });

  it('예약에 실패하면 목록을 무효화하지 않는다', async () => {
    mockMakeReservation.mockRejectedValue(new Error('실패'));
    const { result, queryClient } = await renderHookWithProviders(() => useReservation());
    const spy = jest.spyOn(queryClient, 'invalidateQueries');

    await act(async () => {
      await result.current.reserve(reservation).catch(() => undefined);
    });

    expect(spy).not.toHaveBeenCalled();
  });
});
