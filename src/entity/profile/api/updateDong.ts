import { instance } from '~/shared/lib/axios';
import { toAppError } from '~/shared/lib/errorHandler';
import { Dong } from '~/shared/consts/dong';

export interface UpdateDongRequest {
  dongName: Dong;
}

// 서버 계약 확정 전 선반영 (PATCH /api/member/dong, Gwangsan-Server#486) — 식별자는 앱이 가진 동 이름
export const updateDong = async (data: UpdateDongRequest): Promise<void> => {
  try {
    await instance.patch('/member/dong', data);
  } catch (error) {
    throw toAppError(error);
  }
};
