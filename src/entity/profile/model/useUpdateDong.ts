import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateDong, UpdateDongRequest } from '../api/updateDong';
import Toast from 'react-native-toast-message';
import { profileQueryKeys } from '~/shared/model/profileQueryKeys';

export const useUpdateDong = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateDongRequest) => updateDong(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileQueryKeys.myProfile() });
      queryClient.invalidateQueries({ queryKey: profileQueryKeys.myInformation() });
      Toast.show({
        type: 'success',
        text1: '성공',
        text2: '동이 변경되었습니다.',
      });
    },
    onError: (error) => {
      Toast.show({
        type: 'error',
        text1: '오류',
        text2: error.message,
      });
    },
  });
};
