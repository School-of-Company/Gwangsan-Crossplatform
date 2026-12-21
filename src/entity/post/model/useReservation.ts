import { useMutation, useQueryClient } from '@tanstack/react-query';
import { makeReservation } from '../api/makeReservation';
import { cancelReservation } from '../api/cancelReservation';
import { invalidatePostChangedQueries } from '~/shared/model/postChangedQueryKeys';

export const useReservation = () => {
  const queryClient = useQueryClient();
  // 예약·취소하면 게시글 목록·판매중 목록의 "예약중" 표시가 바뀐다
  const onSuccess = () => invalidatePostChangedQueries(queryClient);
  const reserve = useMutation({ mutationFn: makeReservation, onSuccess });
  const cancel = useMutation({ mutationFn: cancelReservation, onSuccess });

  return { reserve: reserve.mutateAsync, cancel: cancel.mutateAsync };
};
